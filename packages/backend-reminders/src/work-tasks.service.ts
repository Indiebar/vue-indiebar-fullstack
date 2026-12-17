import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DATABASE_CLIENT, Prisma, PrismaClient } from "@indiebar/database";

export type WorkTaskInput = {
  rescheduleReason?: string;
  title: string;
  description: string;
  assignment: "ALL" | "DATE" | "SHIFT" | "MEMBERS";
  shiftCode?: "MORNING" | "DAY" | "EVENING" | "NIGHT";
  memberIds?: string[];
  mode: "EACH" | "ONE";
  dueDate: string;
  dueMinute?: number;
};

type Scope = { companyId: string; venueId: string; userId: string; manager: boolean };
type Tx = Prisma.TransactionClient;
const eligibleRoles = ["BARTENDER", "SENIOR_BARTENDER", "BARBACK", "TRAINEE"] as const;

@Injectable()
export class WorkTasksService {
  constructor(@Inject(DATABASE_CLIENT) private readonly db: PrismaClient) {}

  async availability(scope: Scope, memberId: string, date: string) {
    if (!scope.manager) throw new ForbiddenException();
    const day = new Date(date + "T00:00:00.000Z");
    if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date)
      throw new BadRequestException("Некорректная дата");
    const members = await this.members(
      this.db,
      scope,
      {
        assignment: "MEMBERS",
        dueDate: day,
        shiftCode: null,
      },
      [memberId],
    );
    if (!members.length) throw new NotFoundException("Сотрудник недоступен");
    const shift = await this.db.scheduleDay.findFirst({
      where: {
        venueMembershipId: memberId,
        date: day,
        schedule: { venueId: scope.venueId },
        shiftCode: { not: null },
      },
      select: { venueMembershipId: true },
    });
    return { working: !!shift };
  }

  async candidates(scope: Scope) {
    if (!scope.manager) throw new ForbiddenException();
    return this.members(this.db, scope, {
      assignment: "ALL",
      dueDate: new Date(),
      shiftCode: null,
    });
  }

  async timeZone(scope: Scope, value?: string) {
    const venue = await this.db.venue.findFirstOrThrow({
      where: { id: scope.venueId, companyId: scope.companyId },
    });
    if (value === undefined) return { timeZone: venue.timeZone };
    try {
      new Intl.DateTimeFormat("ru", { timeZone: value });
    } catch {
      throw new BadRequestException("Недопустимый часовой пояс");
    }
    await this.db.$transaction(async (tx) => {
      await tx.venue.update({ where: { id: venue.id }, data: { timeZone: value } });
      await tx.workTask.updateMany({
        where: {
          companyId: scope.companyId,
          venueId: scope.venueId,
          status: "OPEN",
          deletedAt: null,
        },
        data: { timeZone: value },
      });
      await tx.auditEvent.create({
        data: {
          eventType: "venue.time_zone_changed",
          actorType: "USER",
          actorId: scope.userId,
          companyId: scope.companyId,
          venueId: scope.venueId,
          entityType: "venue",
          entityId: scope.venueId,
          metadata: { changes: [venue.timeZone + " → " + value] },
        },
      });
    });
    return { timeZone: value };
  }

  private async members(
    tx: Tx,
    scope: Scope,
    task: {
      assignment: WorkTaskInput["assignment"];
      dueDate: Date;
      shiftCode: WorkTaskInput["shiftCode"] | null;
      id?: string;
    },
    selected?: string[],
  ) {
    const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
    const where: Prisma.VenueMembershipWhereInput = {
      companyId: scope.companyId,
      venueId: scope.venueId,
      startedOn: { lte: today },
      OR: [{ endedOn: null }, { endedOn: { gt: today } }],
      role: { in: [...eligibleRoles] },
    };
    if (task.assignment === "MEMBERS") {
      const ids =
        selected ??
        (task.id
          ? (
              await tx.workTaskRecipient.findMany({
                where: { taskId: task.id },
                select: { memberId: true },
              })
            ).map((r) => r.memberId)
          : []);
      where.id = { in: ids };
    }
    const members = await tx.venueMembership.findMany({
      where,
      select: {
        id: true,
        userId: true,
        user: { select: { profile: { select: { fullName: true } } } },
      },
    });
    if (task.assignment !== "DATE" && task.assignment !== "SHIFT") return members;
    const days = await tx.scheduleDay.findMany({
      where: {
        date: task.dueDate,
        schedule: { venueId: scope.venueId },
        shiftCode: task.assignment === "SHIFT" ? (task.shiftCode ?? undefined) : { not: null },
      },
      select: { venueMembershipId: true },
    });
    const ids = new Set(days.map((d) => d.venueMembershipId));
    return members.filter((m) => ids.has(m.id));
  }

  private async event(
    tx: Tx,
    id: string,
    scope: Scope,
    kind: string,
    data: Prisma.InputJsonObject,
  ) {
    await tx.workTaskEvent.create({ data: { taskId: id, actorId: scope.userId, kind, data } });
    const task = await tx.workTask.findUniqueOrThrow({ where: { id }, select: { title: true } });
    await tx.auditEvent.create({
      data: {
        eventType: "work_task." + kind,
        actorType: "USER",
        actorId: scope.userId,
        companyId: scope.companyId,
        venueId: scope.venueId,
        entityType: "work_task",
        entityId: id,
        metadata: { name: task.title, ...data },
      },
    });
  }

  private async lock(tx: Tx, scope: Scope, id: string) {
    await tx.$queryRaw`SELECT id FROM work_tasks WHERE id = ${id}::uuid AND "companyId" = ${scope.companyId}::uuid AND "venueId" = ${scope.venueId}::uuid FOR UPDATE`;
    const task = await tx.workTask.findFirst({
      where: { id, companyId: scope.companyId, venueId: scope.venueId, deletedAt: null },
    });
    if (!task) throw new NotFoundException("Задача не найдена");
    return task;
  }

  async list(scope: Scope) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM work_tasks WHERE "companyId" = ${scope.companyId}::uuid AND "venueId" = ${scope.venueId}::uuid AND status = 'OPEN' ORDER BY id FOR UPDATE`;
      const tasks = await tx.workTask.findMany({
        where: {
          companyId: scope.companyId,
          venueId: scope.venueId,
          deletedAt: null,
          status: { not: "CLOSED" },
        },
        include: { recipients: true, events: { orderBy: { createdAt: "asc" } } },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      });
      const result = [];
      for (const task of tasks) {
        const members = await this.members(tx, scope, task);
        if (
          task.status === "OPEN" &&
          task.mode === "EACH" &&
          members.length > 0 &&
          members.every((member) =>
            task.recipients.some((result) => result.memberId === member.id && result.completedAt),
          )
        ) {
          const completedAt = new Date();
          await tx.workTask.update({
            where: { id: task.id },
            data: { status: "COMPLETED", completedAt },
          });
          await tx.workTaskEvent.create({
            data: {
              taskId: task.id,
              actorId: scope.userId,
              kind: "composition_completed",
              data: { memberIds: members.map((member) => member.id) },
            },
          });
          await tx.auditEvent.create({
            data: {
              eventType: "work_task.composition_completed",
              actorType: "SYSTEM",
              companyId: scope.companyId,
              venueId: scope.venueId,
              entityType: "work_task",
              entityId: task.id,
              metadata: { name: task.title },
            },
          });
          task.status = "COMPLETED";
          task.completedAt = completedAt;
        }
        const actors = await tx.user.findMany({
          where: { id: { in: [...new Set(task.events.map((e) => e.actorId))] } },
          select: { id: true, profile: { select: { fullName: true } } },
        });
        const mine = members.find((m) => m.userId === scope.userId);
        const recipient = task.recipients.find((r) => r.memberId === mine?.id);
        if (!scope.manager && (!mine || task.status !== "OPEN" || recipient?.completedAt)) continue;
        result.push({
          ...task,
          events: task.events.map((event) => ({
            ...event,
            actorName:
              event.kind === "composition_completed"
                ? "Система"
                : (actors.find((actor) => actor.id === event.actorId)?.profile?.fullName ??
                  "Сотрудник"),
          })),
          deadlineState: deadlineState(task.dueDate, task.dueMinute, task.timeZone),
          recipients: task.recipients,
          members,
          changed:
            !!mine &&
            task.events.some(
              (e) =>
                (e.kind === "updated" ||
                  e.kind === "rescheduled" ||
                  (e.kind === "transfer" &&
                    e.data &&
                    typeof e.data === "object" &&
                    !Array.isArray(e.data) &&
                    e.data.memberId === mine.id)) &&
                (!recipient?.seenVersion || e.createdAt > recipient.seenVersion),
            ),
        });
      }
      return result;
    });
  }

  async save(scope: Scope, input: WorkTaskInput, id?: string) {
    if (!scope.manager) throw new ForbiddenException();
    const title = input.title.trim();
    const dueDate = new Date(input.dueDate + "T00:00:00.000Z");
    if (
      !title ||
      title.length > 200 ||
      Number.isNaN(dueDate.getTime()) ||
      (input.assignment === "SHIFT" && !input.shiftCode) ||
      (input.assignment === "MEMBERS" && !input.memberIds?.length) ||
      (input.dueMinute != null &&
        (!Number.isInteger(input.dueMinute) || input.dueMinute < 0 || input.dueMinute > 1439))
    )
      throw new BadRequestException("Проверьте поля задачи");
    return this.db.$transaction(async (tx) => {
      const venue = await tx.venue.findFirstOrThrow({
        where: { id: scope.venueId, companyId: scope.companyId },
      });
      const prior = id ? await this.lock(tx, scope, id) : null;
      if (prior && prior.status !== "OPEN") throw new ConflictException("Задача уже закрыта");
      const previousMembers = prior ? await this.members(tx, scope, prior) : [];
      const rescheduled =
        !!prior &&
        (prior.dueDate.getTime() !== dueDate.getTime() ||
          prior.dueMinute !== (input.dueMinute ?? null));
      if (rescheduled && !input.rescheduleReason?.trim())
        throw new BadRequestException("Укажите причину переноса");
      const data = {
        title,
        description: input.description.trim(),
        assignment: input.assignment,
        shiftCode: input.assignment === "SHIFT" ? input.shiftCode : null,
        mode: input.mode,
        dueDate,
        dueMinute: input.dueMinute ?? null,
      };
      const members = await this.members(tx, scope, data, input.memberIds);
      if (input.assignment === "MEMBERS" && members.length !== new Set(input.memberIds).size)
        throw new BadRequestException("Недоступный исполнитель");
      const task = prior
        ? await tx.workTask.update({ where: { id: prior.id }, data })
        : await tx.workTask.create({
            data: {
              ...data,
              companyId: scope.companyId,
              venueId: scope.venueId,
              timeZone: venue.timeZone,
              createdBy: scope.userId,
            },
          });
      if (prior?.assignment === "MEMBERS" || input.assignment === "MEMBERS") {
        await tx.workTaskRecipient.deleteMany({ where: { taskId: task.id, completedAt: null } });
        await tx.workTaskRecipient.createMany({
          data: members.map((m) => ({ taskId: task.id, memberId: m.id })),
          skipDuplicates: true,
        });
      }
      await this.event(
        tx,
        task.id,
        scope,
        prior ? (rescheduled ? "rescheduled" : "updated") : "created",
        JSON.parse(
          JSON.stringify({
            before: prior && {
              ...prior,
              memberIds: previousMembers.map((m) => m.id),
              memberNames: previousMembers.map((m) => m.user.profile?.fullName ?? m.id),
            },
            after: {
              ...data,
              memberIds: members.map((m) => m.id),
              memberNames: members.map((m) => m.user.profile?.fullName ?? m.id),
            },
            reason: input.rescheduleReason?.trim() ?? "",
          }),
        ) as Prisma.InputJsonObject,
      );
      return task;
    });
  }

  async action(scope: Scope, id: string, action: string, reason?: string, memberId?: string) {
    return this.db.$transaction(async (tx) => {
      const task = await this.lock(tx, scope, id);
      const members = await this.members(tx, scope, task);
      const mine = members.find((m) => m.userId === scope.userId);
      if (action === "seen") {
        if (!mine) throw new ForbiddenException();
        await tx.workTaskRecipient.upsert({
          where: { taskId_memberId: { taskId: id, memberId: mine.id } },
          create: { taskId: id, memberId: mine.id, seenVersion: new Date() },
          update: { seenVersion: new Date() },
        });
        return { success: true };
      }
      if (action === "complete") {
        if (!mine) throw new ForbiddenException();
        if (task.status !== "OPEN") throw new ConflictException("Задача уже завершена");
        const existing = await tx.workTaskRecipient.findUnique({
          where: { taskId_memberId: { taskId: id, memberId: mine.id } },
        });
        if (existing?.completedAt) throw new ConflictException("Вы уже выполнили задачу");
        await tx.workTaskRecipient.upsert({
          where: { taskId_memberId: { taskId: id, memberId: mine.id } },
          create: { taskId: id, memberId: mine.id, completedAt: new Date() },
          update: { completedAt: new Date() },
        });
        const done = await tx.workTaskRecipient.findMany({
          where: { taskId: id, completedAt: { not: null } },
          select: { memberId: true },
        });
        if (
          task.mode === "ONE" ||
          (members.length > 0 && members.every((m) => done.some((d) => d.memberId === m.id)))
        )
          await tx.workTask.update({
            where: { id },
            data: { status: "COMPLETED", completedAt: new Date() },
          });
      } else if (action === "obstacle" || action === "not_completed") {
        if (!mine || task.status !== "OPEN") throw new ForbiddenException();
        const result = await tx.workTaskRecipient.findUnique({
          where: { taskId_memberId: { taskId: id, memberId: mine.id } },
        });
        if (result?.completedAt) throw new ForbiddenException();
        if (!reason?.trim()) throw new BadRequestException("Укажите причину");
      } else if (action === "undo" || action === "return") {
        if (action === "return" && !scope.manager) throw new ForbiddenException();
        if (action === "undo" && !mine) throw new ForbiddenException();
        const target = action === "return" ? memberId : mine?.id;
        if (!target) throw new BadRequestException("Укажите исполнителя");
        const result = await tx.workTaskRecipient.findUnique({
          where: { taskId_memberId: { taskId: id, memberId: target } },
        });
        if (!result?.completedAt || task.status === "CLOSED")
          throw new ConflictException("Результат уже изменён");
        if (action === "undo") {
          const latest = await tx.workTaskEvent.findFirst({
            where: { taskId: id },
            orderBy: { createdAt: "desc" },
          });
          if (
            Date.now() - result.completedAt.getTime() > 5000 ||
            latest?.kind !== "complete" ||
            latest.actorId !== scope.userId
          )
            throw new ConflictException("Время отмены истекло или задача изменилась");
        }
        await tx.workTaskRecipient.updateMany({
          where: { taskId: id, ...(task.mode === "ONE" ? {} : { memberId: target }) },
          data: { completedAt: null },
        });
        await tx.workTask.update({ where: { id }, data: { status: "OPEN", completedAt: null } });
      } else if (action === "close" || action === "delete") {
        if (!scope.manager) throw new ForbiddenException();
        if (action === "close" && (!reason?.trim() || task.status !== "OPEN"))
          throw new BadRequestException("Укажите причину закрытия");
        if (action === "delete" && task.status !== "COMPLETED") throw new ConflictException();
        await tx.workTask.update({
          where: { id },
          data: action === "close" ? { status: "CLOSED" } : { deletedAt: new Date() },
        });
      } else if (action === "transfer") {
        if (!scope.manager || task.status !== "OPEN" || task.assignment !== "MEMBERS" || !memberId)
          throw new ForbiddenException();
        const valid = await this.members(tx, scope, task, [memberId]);
        if (!valid.length) throw new BadRequestException("Исполнитель недоступен");
        await tx.workTaskRecipient.deleteMany({
          where: { taskId: id, memberId: { not: memberId }, completedAt: null },
        });
        await tx.workTaskRecipient.upsert({
          where: { taskId_memberId: { taskId: id, memberId } },
          create: { taskId: id, memberId },
          update: {},
        });
      } else throw new BadRequestException("Неизвестное действие");
      await this.event(tx, id, scope, action, {
        reason: reason ?? "",
        memberId: memberId ?? mine?.id ?? "",
        title: task.title,
      });
      return { success: true };
    });
  }
}

function deadlineState(
  date: Date,
  minute: number | null,
  timeZone: string,
): "GREEN" | "YELLOW" | "RED" {
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const day = date.toISOString().slice(0, 10);
  if (day < local.slice(0, 10)) return "RED";
  if (day > local.slice(0, 10)) {
    if (minute == null) return "GREEN";
    const tomorrow = new Date(local.slice(0, 10) + "T00:00:00Z");
    const remaining =
      (date.getTime() - tomorrow.getTime()) / 60000 +
      minute -
      Number(local.slice(11, 13)) * 60 -
      Number(local.slice(14, 16));
    return remaining <= 60 ? "YELLOW" : "GREEN";
  }
  if (minute == null) return "YELLOW";
  const currentMinute = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
  if (currentMinute > minute || (currentMinute === minute && Number(local.slice(17, 19)) > 0))
    return "RED";
  return minute - currentMinute <= 60 ? "YELLOW" : "GREEN";
}
