import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DATABASE_CLIENT, Prisma, PrismaClient } from "@indiebar/database";
import {
  addLocalDays,
  dateFromKey,
  localDateToUtc,
  venueLocalDateTime,
  venueLocalTime,
} from "./attendance-time.js";

const minutePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;
type Scope = { companyId: string; venueId: string; userId: string };

@Injectable()
export class AttendanceService {
  constructor(@Inject(DATABASE_CLIENT) private readonly database: PrismaClient) {}

  async current(scope: Scope) {
    const context = await this.memberContext(scope);
    const open = await this.database.attendanceInterval.findFirst({
      where: { venueMembershipId: context.membershipId, endedAt: null },
      orderBy: { startedAt: "desc" },
    });
    return {
      membershipId: context.membershipId,
      timeZone: context.timeZone,
      openInterval: open ? this.view(open, context.timeZone) : null,
    };
  }

  async start(scope: Scope, confirmSameDayRestart: boolean) {
    const context = await this.memberContext(scope);
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "venue_memberships" WHERE "id" = ${context.membershipId}::uuid FOR UPDATE`;
      const open = await tx.attendanceInterval.findFirst({
        where: { venueMembershipId: context.membershipId, endedAt: null },
        orderBy: { startedAt: "desc" },
      });
      if (open) throw new ConflictException("Смена уже открыта");

      const now = new Date();
      const local = venueLocalDateTime(now, context.timeZone);
      const previous = await tx.attendanceInterval.findFirst({
        where: { venueMembershipId: context.membershipId, endedAt: { not: null } },
        orderBy: { endedAt: "desc" },
      });
      if (
        previous?.endedAt &&
        venueLocalDateTime(previous.endedAt, context.timeZone).date === local.date &&
        !confirmSameDayRestart
      ) {
        return {
          requiresConfirmation: true,
          minutesSincePreviousEnd: Math.floor(
            (now.getTime() - previous.endedAt.getTime()) / 60_000,
          ),
          previousEndedAt: previous.endedAt.toISOString(),
        };
      }

      const workDate = await this.scheduledWorkDate(
        tx,
        context.membershipId,
        local.date,
        local.minute,
      );
      const interval = await tx.attendanceInterval.create({
        data: {
          venueMembershipId: context.membershipId,
          workDate: dateFromKey(workDate),
          startedAt: now,
        },
      });
      return { requiresConfirmation: false, interval: this.view(interval, context.timeZone) };
    });
  }

  async finish(scope: Scope) {
    const context = await this.memberContext(scope);
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "venue_memberships" WHERE "id" = ${context.membershipId}::uuid FOR UPDATE`;
      const open = await tx.attendanceInterval.findFirst({
        where: { venueMembershipId: context.membershipId, endedAt: null },
        orderBy: { startedAt: "desc" },
      });
      if (!open) throw new ConflictException("Нет открытой смены");
      const interval = await tx.attendanceInterval.update({
        where: { id: open.id },
        data: { endedAt: new Date() },
      });
      return this.view(interval, context.timeZone);
    });
  }

  async correct(
    scope: Scope,
    intervalId: string,
    arrivalTime: string,
    departureTime: string | null,
  ) {
    if (
      !minutePattern.test(arrivalTime) ||
      (departureTime !== null && !minutePattern.test(departureTime))
    )
      throw new ConflictException("Укажите время в формате ЧЧ:ММ");
    const current = await this.database.attendanceInterval.findFirst({
      where: {
        id: intervalId,
        membership: { venueId: scope.venueId, companyId: scope.companyId },
      },
      include: { membership: { include: { user: { include: { profile: true } } } } },
    });
    if (!current) throw new NotFoundException("Фактическая смена не найдена");
    const venue = await this.database.venue.findFirst({
      where: { id: scope.venueId, companyId: scope.companyId },
      select: { timeZone: true },
    });
    if (!venue) throw new NotFoundException("Рабочее пространство не найдено");

    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "venue_memberships" WHERE "id" = ${current.venueMembershipId}::uuid FOR UPDATE`;
      const interval = await tx.attendanceInterval.findUnique({ where: { id: intervalId } });
      if (!interval) throw new NotFoundException("Фактическая смена не найдена");
      const startMinute = timeToMinute(arrivalTime);
      const startDate = venueLocalDateTime(interval.startedAt, venue.timeZone).date;
      const endedTime = departureTime === null ? null : timeToMinute(departureTime);
      const existingEndDate = interval.endedAt
        ? venueLocalDateTime(interval.endedAt, venue.timeZone).date
        : null;
      const endDate =
        endedTime === null
          ? null
          : (existingEndDate ??
            (endedTime <= startMinute ? addLocalDays(startDate, 1) : startDate));
      const startedAt = localDateToUtc(startDate, startMinute, venue.timeZone);
      const endedAt =
        endedTime === null ? null : localDateToUtc(endDate!, endedTime, venue.timeZone);
      if (endedAt && endedAt < startedAt)
        throw new ConflictException("Уход не может быть раньше прихода");
      const changes: string[] = [];
      if (interval.startedAt.getTime() !== startedAt.getTime()) {
        changes.push(
          `Время прихода: ${venueLocalTime(interval.startedAt, venue.timeZone)} → ${arrivalTime}`,
        );
      }
      if ((interval.endedAt?.getTime() ?? null) !== (endedAt?.getTime() ?? null)) {
        changes.push(
          `Время ухода: ${interval.endedAt ? venueLocalTime(interval.endedAt, venue.timeZone) : "не указано"} → ${departureTime ?? "не указано"}`,
        );
      }
      if (!changes.length) return this.view(interval, venue.timeZone);
      const updated = await tx.attendanceInterval.update({
        where: { id: interval.id },
        data: { startedAt, endedAt },
      });
      await tx.auditEvent.create({
        data: {
          eventType: "attendance.corrected",
          actorType: "USER",
          actorId: scope.userId,
          companyId: scope.companyId,
          venueId: scope.venueId,
          entityType: "attendance_interval",
          entityId: interval.id,
          metadata: {
            subjectName: current.membership.user.profile?.fullName ?? "Сотрудник",
            changes,
          },
        },
      });
      return this.view(updated, venue.timeZone);
    });
  }

  private async memberContext(scope: Scope) {
    const venue = await this.database.venue.findFirst({
      where: { id: scope.venueId, companyId: scope.companyId, status: "ACTIVE" },
      select: { timeZone: true },
    });
    if (!venue) throw new NotFoundException("Рабочее пространство не найдено");
    const today = venueLocalDateTime(new Date(), venue.timeZone).date;
    const chefMembership = await this.database.companyMembership.findFirst({
      where: {
        userId: scope.userId,
        companyId: scope.companyId,
        companyRole: "CHEF_BARTENDER",
        OR: [{ endedOn: null }, { endedOn: { gt: dateFromKey(today) } }],
      },
      select: { id: true },
    });
    if (chefMembership) throw new ForbiddenException("Отметка смены недоступна");
    const membership = await this.database.venueMembership.findFirst({
      where: {
        userId: scope.userId,
        companyId: scope.companyId,
        venueId: scope.venueId,
        startedOn: { lte: dateFromKey(today) },
        OR: [{ endedOn: null }, { endedOn: { gt: dateFromKey(today) } }],
      },
      select: { id: true, role: true },
    });
    if (!membership) throw new NotFoundException("Действующее членство в заведении не найдено");
    if (membership.role === "BAR_MANAGER") throw new ForbiddenException("Отметка смены недоступна");
    return { membershipId: membership.id, timeZone: venue.timeZone };
  }

  private async scheduledWorkDate(
    tx: Prisma.TransactionClient,
    membershipId: string,
    localDate: string,
    localMinute: number,
  ) {
    const previousDate = addLocalDays(localDate, -1);
    const days = await tx.scheduleDay.findMany({
      where: {
        venueMembershipId: membershipId,
        date: { in: [dateFromKey(previousDate), dateFromKey(localDate)] },
        shiftCode: { not: null },
        shiftStartMinute: { not: null },
        shiftDurationHours: { not: null },
      },
      select: { date: true, shiftStartMinute: true, shiftDurationHours: true },
    });
    for (const day of days) {
      const date = dateKey(day.date);
      const minute = localMinute + (date === previousDate ? 1440 : 0);
      const start = day.shiftStartMinute!;
      const end = start + day.shiftDurationHours! * 60;
      if (minute >= start && minute < end) return date;
    }
    return localDate;
  }

  private view(
    interval: { id: string; workDate: Date; startedAt: Date; endedAt: Date | null },
    timeZone: string,
  ) {
    return {
      id: interval.id,
      workDate: dateKey(interval.workDate),
      arrivalTime: venueLocalTime(interval.startedAt, timeZone),
      departureTime: interval.endedAt ? venueLocalTime(interval.endedAt, timeZone) : null,
      startedAt: interval.startedAt.toISOString(),
      endedAt: interval.endedAt?.toISOString() ?? null,
    };
  }
}

function timeToMinute(value: string): number {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

function dateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}
