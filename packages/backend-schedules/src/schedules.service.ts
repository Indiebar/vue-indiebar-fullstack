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

export type ScheduleValue =
  | {
      kind: "SHIFT";
      durationHours: number;
      shiftCode: "MORNING" | "DAY" | "EVENING" | "NIGHT";
      startMinute: number;
      shiftSettingId?: string | null;
    }
  | { kind: "STATUS"; status: "VACATION" | "SICK_LEAVE" | "NO_SHOW" }
  | { kind: "EMPTY" };

export type ScheduleCellInput = {
  membershipId: string;
  date: string;
  value: ScheduleValue;
  taskTransfers?: Array<{ taskId: string; memberId: string | null }>;
};
export type ScheduleTemplateInput = {
  name: string;
  days: Array<string | null>;
};

export type ScheduleShiftSettingInput = {
  id?: string;
  shiftCode: "MORNING" | "DAY" | "EVENING" | "NIGHT";
  startMinute: number;
  defaultDurationHours: number;
};

const DAY_MS = 86_400_000;

@Injectable()
export class SchedulesService {
  constructor(@Inject(DATABASE_CLIENT) private readonly database: PrismaClient) {}

  async getRoster(companyId: string, venueId: string, dateValue: string) {
    const center = parseDate(dateValue);
    const dates = [-1, 0, 1].map((offset) => new Date(center.getTime() + offset * DAY_MS));
    for (const date of dates) {
      assertMonth(date.getUTCFullYear(), date.getUTCMonth() + 1);
      assertAvailableMonth(date.getUTCFullYear(), date.getUTCMonth() + 1);
    }
    const [start, , end] = dates;
    const venue = await this.database.venue.findFirstOrThrow({
      where: { id: venueId, companyId },
      select: { timeZone: true },
    });
    const memberships = await this.database.venueMembership.findMany({
      where: {
        companyId,
        venueId,
        startedOn: { lte: end },
        OR: [{ endedOn: null }, { endedOn: { gt: start } }],
      },
      select: {
        id: true,
        startedOn: true,
        endedOn: true,
        user: { select: { profile: { select: { fullName: true } } } },
        rolePeriods: {
          where: { startedOn: { lte: end }, OR: [{ endedOn: null }, { endedOn: { gt: start } }] },
          select: { startedOn: true, endedOn: true, role: true },
          orderBy: { startedOn: "asc" },
        },
      },
      orderBy: [{ startedOn: "asc" }, { createdAt: "asc" }],
    });
    const days = await this.database.scheduleDay.findMany({
      where: { date: { gte: start, lte: end }, schedule: { venueId } },
      select: {
        date: true,
        venueMembershipId: true,
        shiftCode: true,
        shiftStartMinute: true,
        shiftDurationHours: true,
        schedule: { select: { id: true } },
      },
    });
    const intervals = await this.database.attendanceInterval.findMany({
      where: {
        workDate: { gte: start, lte: end },
        membership: { companyId, venueId },
      },
      orderBy: { startedAt: "asc" },
    });
    const snapshots = await this.database.scheduleMemberSnapshot.findMany({
      where: {
        scheduleId: { in: [...new Set(days.map((day) => day.schedule.id))] },
        venueMembershipId: { in: [...new Set(days.map((day) => day.venueMembershipId))] },
      },
      select: { scheduleId: true, venueMembershipId: true, fullName: true },
    });
    const now = venueLocalDateTime(new Date(), venue.timeZone);
    const rosterDays = dates.map((date) => {
      const key = dateKey(date);
      const shifts = days.flatMap((day) => {
        if (
          dateKey(day.date) !== key ||
          !day.shiftCode ||
          day.shiftStartMinute === null ||
          day.shiftDurationHours === null
        )
          return [];
        const membership = memberships.find((item) => item.id === day.venueMembershipId);
        if (!membership || !membershipCovers(membership, date)) return [];
        const role = membership.rolePeriods.find(
          (period) => date >= period.startedOn && (!period.endedOn || date < period.endedOn),
        );
        if (!role) return [];
        const shiftIntervals = intervals.filter(
          (interval) =>
            interval.venueMembershipId === membership.id && dateKey(interval.workDate) === key,
        );
        return [
          {
            membershipId: membership.id,
            fullName:
              membership.user.profile?.fullName ??
              snapshots.find(
                (snapshot) =>
                  snapshot.scheduleId === day.schedule.id &&
                  snapshot.venueMembershipId === membership.id,
              )?.fullName ??
              "",
            roleLabel: roleLabel(role.role),
            shiftCode: day.shiftCode,
            startMinute: day.shiftStartMinute,
            durationHours: day.shiftDurationHours,
            attendanceState: attendanceState(key, day.shiftStartMinute, shiftIntervals, now),
          },
        ];
      });
      const scheduledMemberIds = new Set(shifts.map((shift) => shift.membershipId));
      const unscheduled = memberships.flatMap((member) => {
        if (scheduledMemberIds.has(member.id)) return [];
        const memberIntervals = intervals.filter(
          (interval) =>
            interval.venueMembershipId === member.id && dateKey(interval.workDate) === key,
        );
        if (!memberIntervals.length) return [];
        const role = member.rolePeriods.find(
          (period) => date >= period.startedOn && (!period.endedOn || date < period.endedOn),
        );
        if (!role) return [];
        return [
          {
            membershipId: member.id,
            fullName: member.user.profile?.fullName ?? "",
            roleLabel: roleLabel(role.role),
            shiftCode: "UNSCHEDULED" as const,
            startMinute: 1440,
            durationHours: 0,
            attendanceState: memberIntervals.some((entry) => entry.endedAt === null)
              ? ("ARRIVED" as const)
              : ("LEFT" as const),
            unscheduled: true,
          },
        ];
      });
      return {
        date: key,
        shifts: [...shifts, ...unscheduled].sort((a, b) => a.startMinute - b.startMinute),
      };
    });
    return {
      timeZone: venue.timeZone,
      days: rosterDays,
    };
  }

  async getMonth(companyId: string, venueId: string, year: number, month: number) {
    assertMonth(year, month);
    assertAvailableMonth(year, month);
    const { start, end, daysInMonth } = monthRange(year, month);
    const venue = await this.database.venue.findFirstOrThrow({
      where: { id: venueId, companyId },
      select: { timeZone: true },
    });
    const schedule = await this.database.schedule.findUnique({
      where: { venueId_year_month: { venueId, year, month } },
      include: {
        dateMarkers: { orderBy: { date: "asc" } },
        days: {
          include: {
            comment: {
              include: {
                updatedBy: { include: { profile: true } },
                history: {
                  include: { changedBy: { include: { profile: true } } },
                  orderBy: { createdAt: "desc" },
                },
              },
            },
            changes: {
              include: { changedBy: { include: { profile: true } } },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    });
    const memberships = await this.database.venueMembership.findMany({
      where: {
        companyId,
        venueId,
        startedOn: { lte: end },
        OR: [{ endedOn: null }, { endedOn: { gt: start } }],
        rolePeriods: {
          some: {
            startedOn: { lte: end },
            OR: [{ endedOn: null }, { endedOn: { gt: start } }],
          },
        },
      },
      include: {
        user: { include: { profile: true } },
        scheduleAssignment: { include: { template: true } },
        rolePeriods: {
          where: {
            startedOn: { lte: end },
            OR: [{ endedOn: null }, { endedOn: { gt: start } }],
          },
          orderBy: { startedOn: "asc" },
        },
      },
      orderBy: [{ startedOn: "asc" }, { createdAt: "asc" }],
    });
    const attendanceIntervals = await this.database.attendanceInterval.findMany({
      where: {
        venueMembershipId: { in: memberships.map((membership) => membership.id) },
        workDate: { gte: start, lte: end },
      },
      orderBy: { startedAt: "asc" },
    });
    const scheduleSnapshot =
      schedule ??
      (await this.database.schedule.upsert({
        where: { venueId_year_month: { venueId, year, month } },
        create: { venueId, year, month },
        update: {},
      }));
    await this.database.scheduleMemberSnapshot.createMany({
      data: memberships.map((membership) => ({
        scheduleId: scheduleSnapshot.id,
        venueMembershipId: membership.id,
        fullName: membership.user.profile?.fullName ?? "",
      })),
      skipDuplicates: true,
    });
    const nameSnapshots = await this.database.scheduleMemberSnapshot.findMany({
      where: { scheduleId: scheduleSnapshot.id },
      select: { venueMembershipId: true, fullName: true },
    });
    const namesByMembership = new Map(
      nameSnapshots.map((snapshot) => [snapshot.venueMembershipId, snapshot.fullName]),
    );
    const daysByMembership = new Map<
      string,
      typeof schedule extends null ? never : NonNullable<typeof schedule>["days"][number]
    >();
    for (const day of schedule?.days ?? []) {
      daysByMembership.set(day.venueMembershipId + ":" + dateKey(day.date), day);
    }
    const rows = memberships.flatMap((membership) =>
      membership.rolePeriods.map((rolePeriod) => {
        const roleStart = maxDate(start, membership.startedOn, rolePeriod.startedOn);
        const roleEnd = minDate(
          new Date(end.getTime() + DAY_MS),
          membership.endedOn,
          rolePeriod.endedOn,
        );
        const cells = Array.from({ length: daysInMonth }, (_, index) => {
          const date = new Date(start.getTime() + index * DAY_MS);
          const applicable = date >= roleStart && (!roleEnd || date < roleEnd);
          const coveredByAnyRole = membership.rolePeriods.some(
            (period) => date >= period.startedOn && (!period.endedOn || date < period.endedOn),
          );
          const displaysValue =
            applicable || (!coveredByAnyRole && rolePeriod.id === membership.rolePeriods[0]?.id);
          const day = daysByMembership.get(membership.id + ":" + dateKey(date));
          const value = displaysValue && day && !isEmpty(day) ? toValue(day) : null;
          const dateIntervals = displaysValue
            ? attendanceIntervals.filter(
                (interval) =>
                  interval.venueMembershipId === membership.id &&
                  dateKey(interval.workDate) === dateKey(date),
              )
            : [];
          return {
            date: dateKey(date),
            applicable,
            value,
            actualIntervals: dateIntervals.map((interval) =>
              attendanceIntervalView(interval, venue.timeZone, dateKey(date), value),
            ),
            comment:
              displaysValue && day?.comment
                ? {
                    text: day.comment.text,
                    updatedAt: day.comment.updatedAt,
                    updatedBy: day.comment.updatedBy.profile?.fullName ?? "",
                    history: day.comment.history.map((entry) => ({
                      text: entry.text,
                      createdAt: entry.createdAt,
                      author: entry.changedBy.profile?.fullName ?? "",
                    })),
                  }
                : null,
            history: (displaysValue ? (day?.changes ?? []) : [])
              .map((entry) => ({
                oldValue: visibleHistoryValue(entry.oldValue),
                newValue: visibleHistoryValue(entry.newValue),
                createdAt: entry.createdAt,
                author: entry.changedBy.profile?.fullName ?? "",
              }))
              .filter((entry) => entry.oldValue !== null || entry.newValue !== null),
          };
        });
        const shifts = cells.flatMap(({ value }) =>
          value?.kind === "SHIFT" ? [value.durationHours] : [],
        );
        const rowAttendance = attendanceIntervals.filter((interval) => {
          const date = interval.workDate;
          return (
            interval.venueMembershipId === membership.id &&
            date >= roleStart &&
            (!roleEnd || date < roleEnd)
          );
        });
        return {
          membershipId: membership.id,
          rolePeriodId: rolePeriod.id,
          fullName: membership.user.profile?.fullName ?? namesByMembership.get(membership.id) ?? "",
          role: rolePeriod.role,
          roleLabel: roleLabel(rolePeriod.role),
          previousTemplateName:
            membership.scheduleAssignment &&
            membership.scheduleAssignment.applyFromDate <= new Date(start.getTime() - DAY_MS)
              ? membership.scheduleAssignment.template.name
              : null,
          assignedTemplateName: membership.scheduleAssignment?.template.name ?? null,
          hasScheduleAssignment: Boolean(membership.scheduleAssignment),
          roleStartedOn: dateKey(rolePeriod.startedOn),
          roleEndedOn: rolePeriod.endedOn ? dateKey(rolePeriod.endedOn) : null,
          cells,
          totalHours: shifts.reduce((sum, hours) => sum + hours, 0),
          totalShifts: shifts.length,
          actualHours:
            Math.round(
              rowAttendance.reduce(
                (sum, interval) =>
                  sum +
                  (interval.endedAt
                    ? interval.endedAt.getTime() - interval.startedAt.getTime()
                    : 0),
                0,
              ) / 36_000,
            ) / 100,
        };
      }),
    );
    return {
      year,
      month,
      daysInMonth,
      dateMarkers: (schedule?.dateMarkers ?? []).map((marker) => ({
        date: dateKey(marker.date),
        type: marker.type,
      })),
      rows,
    };
  }

  async setInventoryMarker(venueId: string, dateValue: string) {
    const date = parseDate(dateValue);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    assertAvailableMonth(year, month);
    const schedule = await this.database.schedule.upsert({
      where: { venueId_year_month: { venueId, year, month } },
      create: { venueId, year, month },
      update: {},
      select: { id: true },
    });
    await this.database.scheduleDateMarker.upsert({
      where: { scheduleId_date: { scheduleId: schedule.id, date } },
      create: { scheduleId: schedule.id, date, type: "INVENTORY" },
      update: {},
    });
    return { date: dateKey(date), type: "INVENTORY" as const };
  }

  async deleteInventoryMarker(venueId: string, dateValue: string) {
    const date = parseDate(dateValue);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    assertAvailableMonth(year, month);
    const schedule = await this.database.schedule.findUnique({
      where: { venueId_year_month: { venueId, year, month } },
      select: { id: true },
    });
    if (schedule) {
      await this.database.scheduleDateMarker.deleteMany({
        where: { scheduleId: schedule.id, date },
      });
    }
    return { date: dateKey(date), removed: true };
  }

  async listTemplates(venueId: string) {
    return this.database.scheduleTemplate.findMany({
      where: { OR: [{ isSystem: true }, { venueId, isSystem: false }] },
      include: {
        currentVersion: { include: { days: { orderBy: { position: "asc" } } } },
        _count: { select: { assignments: true } },
      },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    });
  }

  getShiftSettings(venueId: string) {
    return this.database.venueScheduleShiftSetting.findMany({
      where: { venueId },
      orderBy: [{ shiftCode: "asc" }, { startMinute: "asc" }, { defaultDurationHours: "asc" }],
    });
  }

  async saveShiftSettings(venueId: string, settings: ScheduleShiftSettingInput[]) {
    validateShiftSettings(settings);
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "venues" WHERE "id" = ${venueId}::uuid FOR UPDATE`;
      const existing = await tx.venueScheduleShiftSetting.findMany({ where: { venueId } });
      const existingById = new Map(existing.map((setting) => [setting.id, setting]));
      const incomingIds = new Set(settings.flatMap(({ id }) => (id ? [id] : [])));
      const removed = existing.filter(({ id }) => !incomingIds.has(id)).map(({ id }) => id);
      if (removed.length) {
        const references = await tx.scheduleTemplateDay.findFirst({
          where: {
            shiftSettingId: { in: removed },
            templateVersion: {
              OR: [
                { currentFor: { is: { venueId } } },
                { assignments: { some: { membership: { venueId } } } },
              ],
            },
          },
          select: { shiftSettingId: true },
        });
        if (references)
          throw new ConflictException(
            "Сначала измените шаблоны и назначения, использующие этот вариант смены",
          );
      }
      if (removed.length)
        await tx.venueScheduleShiftSetting.deleteMany({ where: { venueId, id: { in: removed } } });
      for (const setting of settings) {
        if (setting.id) {
          if (!existingById.has(setting.id)) {
            throw new ConflictException("Настройка смены не найдена в этом заведении");
          }
          await tx.venueScheduleShiftSetting.update({
            where: { id: setting.id },
            data: {
              shiftCode: setting.shiftCode,
              startMinute: setting.startMinute,
              defaultDurationHours: setting.defaultDurationHours,
            },
          });
        } else {
          await tx.venueScheduleShiftSetting.create({ data: { venueId, ...setting } });
        }
      }
      return tx.venueScheduleShiftSetting.findMany({
        where: { venueId },
        orderBy: [{ shiftCode: "asc" }, { startMinute: "asc" }, { defaultDurationHours: "asc" }],
      });
    });
  }

  async saveTemplate(
    venueId: string,
    userId: string,
    input: ScheduleTemplateInput,
    templateId?: string,
  ) {
    validateTemplate(input);
    const name = input.name.trim();
    return this.database.$transaction(async (tx) => {
      const enabled = await tx.venueScheduleShiftSetting.findMany({
        where: { venueId },
        select: { id: true },
      });
      const enabledIds = enabled.map(({ id }) => id);
      if (input.days.some((id) => id !== null && !enabledIds.includes(id))) {
        throw new ConflictException("Шаблон содержит не настроенный вариант смены");
      }
      if (!templateId) {
        const template = await tx.scheduleTemplate.create({
          data: { venueId, name, createdByUserId: userId },
        });
        const version = await tx.scheduleTemplateVersion.create({
          data: {
            templateId: template.id,
            version: 1,
            days: {
              create: input.days.map((shiftSettingId, position) => ({ position, shiftSettingId })),
            },
            createdByUserId: userId,
          },
        });
        return tx.scheduleTemplate.update({
          where: { id: template.id },
          data: { currentVersionId: version.id },
          include: { currentVersion: { include: { days: { orderBy: { position: "asc" } } } } },
        });
      }
      const template = await tx.scheduleTemplate.findFirst({
        where: { id: templateId, venueId, isSystem: false },
        include: {
          versions: {
            orderBy: { version: "desc" },
            take: 1,
            include: { days: { orderBy: { position: "asc" } } },
          },
        },
      });
      if (!template) throw new NotFoundException("Шаблон заведения не найден");
      const latestVersion = template.versions[0];
      if (
        latestVersion &&
        JSON.stringify(latestVersion.days.map(({ shiftSettingId }) => shiftSettingId)) ===
          JSON.stringify(input.days)
      ) {
        return tx.scheduleTemplate.update({
          where: { id: templateId },
          data: { name },
          include: { currentVersion: { include: { days: { orderBy: { position: "asc" } } } } },
        });
      }
      const version = await tx.scheduleTemplateVersion.create({
        data: {
          templateId,
          version: (latestVersion?.version ?? 0) + 1,
          days: {
            create: input.days.map((shiftSettingId, position) => ({ position, shiftSettingId })),
          },
          createdByUserId: userId,
        },
      });
      return tx.scheduleTemplate.update({
        where: { id: templateId },
        data: { name, currentVersionId: version.id },
        include: { currentVersion: { include: { days: { orderBy: { position: "asc" } } } } },
      });
    });
  }

  async deleteTemplate(venueId: string, templateId: string) {
    return this.database.$transaction(async (tx) => {
      const template = await tx.scheduleTemplate.findFirst({
        where: { id: templateId, venueId, isSystem: false },
        select: { id: true },
      });
      if (!template) throw new NotFoundException("Пользовательский шаблон не найден");
      const assignments = await tx.scheduleAssignment.deleteMany({ where: { templateId } });
      await tx.scheduleTemplate.update({
        where: { id: templateId },
        data: { currentVersionId: null },
      });
      await tx.scheduleTemplate.delete({ where: { id: templateId } });
      return { deleted: true, removedAssignments: assignments.count };
    });
  }

  async setCell(venueId: string, userId: string, input: ScheduleCellInput, canManageTasks = false) {
    return this.database.$transaction((tx) =>
      this.writeCell(tx, venueId, userId, input, undefined, canManageTasks),
    );
  }

  async setCells(
    venueId: string,
    userId: string,
    cells: ScheduleCellInput[],
    canManageTasks = false,
  ) {
    if (!cells.length || cells.length > 500)
      throw new ConflictException("Выберите от 1 до 500 ячеек");
    return this.database.$transaction(async (tx) => {
      for (const cell of cells)
        await this.writeCell(tx, venueId, userId, cell, undefined, canManageTasks);
      return { updated: cells.length };
    });
  }

  async assignAndGenerate(
    companyId: string,
    venueId: string,
    userId: string,
    year: number,
    month: number,
    assignments: Array<{
      membershipId: string;
      templateId: string;
      templateVersionId: string;
      cycleAnchorDate: string;
      applyFromDate: string;
    }>,
    overwrite = false,
    persistAssignments = true,
  ) {
    assertMonth(year, month);
    assertAvailableMonth(year, month);
    const { start, daysInMonth } = monthRange(year, month);
    const schedule = await this.database.schedule.upsert({
      where: { venueId_year_month: { venueId, year, month } },
      create: { venueId, year, month },
      update: {},
    });
    return this.database.$transaction(async (tx) => {
      let written = 0;
      let skipped = 0;
      for (const assignmentInput of assignments) {
        const membership = await tx.venueMembership.findFirst({
          where: { id: assignmentInput.membershipId, companyId, venueId },
          include: { rolePeriods: true },
        });
        if (!membership) throw new NotFoundException("Сотрудник не найден в этом заведении");
        const version = await tx.scheduleTemplateVersion.findFirst({
          where: {
            id: assignmentInput.templateVersionId,
            templateId: assignmentInput.templateId,
            template: { OR: [{ isSystem: true }, { venueId, isSystem: false }] },
          },
          include: { days: { orderBy: { position: "asc" } } },
        });
        if (!version) throw new NotFoundException("Версия шаблона недоступна в этом заведении");
        const anchor = parseDate(assignmentInput.cycleAnchorDate);
        const applyFrom = parseDate(assignmentInput.applyFromDate);
        const shiftSettings = await tx.venueScheduleShiftSetting.findMany({ where: { venueId } });
        if (persistAssignments) {
          await tx.scheduleAssignment.upsert({
            where: { venueMembershipId: membership.id },
            create: {
              venueMembershipId: membership.id,
              templateId: assignmentInput.templateId,
              templateVersionId: version.id,
              cycleAnchorDate: anchor,
              applyFromDate: applyFrom,
              assignedByUserId: userId,
            },
            update: {
              templateId: assignmentInput.templateId,
              templateVersionId: version.id,
              cycleAnchorDate: anchor,
              applyFromDate: applyFrom,
              assignedByUserId: userId,
            },
          });
        }
        for (let index = 0; index < daysInMonth; index += 1) {
          const date = new Date(start.getTime() + index * DAY_MS);
          if (date < applyFrom || !membershipCovers(membership, date)) continue;
          if (
            !membership.rolePeriods.some(
              (role) => date >= role.startedOn && (!role.endedOn || date < role.endedOn),
            )
          )
            continue;
          const offset = Math.floor((date.getTime() - anchor.getTime()) / DAY_MS);
          const cycleDay =
            ((offset % version.days.length) + version.days.length) % version.days.length;
          const shiftSettingId = version.days[cycleDay]?.shiftSettingId;
          const setting = shiftSettings.find(({ id }) => id === shiftSettingId);
          const value: ScheduleValue | null = setting
            ? {
                kind: "SHIFT",
                shiftCode: setting.shiftCode,
                startMinute: setting.startMinute,
                durationHours: setting.defaultDurationHours,
                shiftSettingId: setting.id,
              }
            : null;
          const existing = await tx.scheduleDay.findUnique({
            where: { venueMembershipId_date: { venueMembershipId: membership.id, date } },
          });
          if (!value) {
            if (existing && !isEmpty(existing) && overwrite) {
              await this.writeCell(
                tx,
                venueId,
                userId,
                { membershipId: membership.id, date: dateKey(date), value: { kind: "EMPTY" } },
                schedule.id,
              );
              written += 1;
            } else if (existing && !isEmpty(existing)) {
              skipped += 1;
            }
            continue;
          }
          if (existing && !isEmpty(existing) && !overwrite) {
            skipped += 1;
            continue;
          }
          await this.writeCell(
            tx,
            venueId,
            userId,
            {
              membershipId: membership.id,
              date: dateKey(date),
              value,
            },
            schedule.id,
          );
          written += 1;
        }
      }
      return { written, skipped };
    });
  }

  async extend(
    companyId: string,
    venueId: string,
    userId: string,
    year: number,
    month: number,
    membershipIds: string[],
  ) {
    assertMonth(year, month);
    assertAvailableMonth(year, month);
    const uniqueMembershipIds = [...new Set(membershipIds)];
    const assignments = await this.database.scheduleAssignment.findMany({
      where: {
        venueMembershipId: { in: uniqueMembershipIds },
        membership: { companyId, venueId },
      },
      include: { membership: { include: { rolePeriods: true } } },
    });
    if (assignments.length !== uniqueMembershipIds.length) {
      throw new ConflictException(
        "Нельзя продлить график: у одного или нескольких выбранных сотрудников нет назначенного цикла. Для выбранных сотрудников график не изменён.",
      );
    }
    const values: Array<{
      membershipId: string;
      templateId: string;
      templateVersionId: string;
      cycleAnchorDate: string;
      applyFromDate: string;
    }> = [];
    const { start, daysInMonth } = monthRange(year, month);
    for (const assignment of assignments) {
      const anyInScope = Array.from(
        { length: daysInMonth },
        (_, index) => new Date(start.getTime() + index * DAY_MS),
      ).some((date) => membershipCovers(assignment.membership, date));
      if (!anyInScope) continue;
      values.push({
        membershipId: assignment.venueMembershipId,
        templateId: assignment.templateId,
        templateVersionId: assignment.templateVersionId,
        cycleAnchorDate: dateKey(assignment.cycleAnchorDate),
        applyFromDate: dateKey(assignment.applyFromDate),
      });
    }
    return this.assignAndGenerate(companyId, venueId, userId, year, month, values, false, false);
  }

  async saveComment(
    venueId: string,
    userId: string,
    membershipId: string,
    dateInput: string,
    text: string,
  ) {
    const date = parseDate(dateInput);
    assertAvailableMonth(date.getUTCFullYear(), date.getUTCMonth() + 1);
    const cleanText = text.trim();
    if (cleanText.length > 1000)
      throw new ConflictException("Комментарий не должен превышать 1000 символов");
    return this.database.$transaction(async (tx) => {
      const venues = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "venues" WHERE "id" = ${venueId}::uuid FOR UPDATE
      `;
      if (!venues.length) throw new NotFoundException("Заведение не найдено");
      const today = currentDate();

      const actorMembershipIds = await tx.venueMembership.findMany({
        where: {
          venueId,
          OR: [
            { id: membershipId },
            {
              userId,
              startedOn: { lte: today },
              OR: [{ endedOn: null }, { endedOn: { gt: today } }],
            },
          ],
        },
        select: { id: true },
      });
      const membershipIds = actorMembershipIds.map(({ id }) => id).sort();
      for (const id of membershipIds) {
        await tx.$queryRaw`SELECT "id" FROM "venue_memberships" WHERE "id" = ${id}::uuid FOR UPDATE`;
      }

      const [membership, actorMembership, actorChefMembership] = await Promise.all([
        tx.venueMembership.findFirst({
          where: { id: membershipId, venueId },
          include: { user: { include: { profile: true } } },
        }),
        tx.venueMembership.findFirst({
          where: {
            userId,
            venueId,
            startedOn: { lte: today },
            OR: [{ endedOn: null }, { endedOn: { gt: today } }],
          },
          select: { id: true },
        }),
        tx.companyMembership.findFirst({
          where: {
            userId,
            OR: [{ endedOn: null }, { endedOn: { gt: today } }],
            companyRole: "CHEF_BARTENDER",
            company: { venues: { some: { id: venueId } } },
          },
          select: { id: true },
        }),
      ]);
      if (!membership) {
        throw new NotFoundException("Сотрудник не найден в этом заведении");
      }
      if (!actorMembership && !actorChefMembership) {
        throw new ForbiddenException("У вас нет доступа к комментированию графика");
      }
      const schedule = await tx.schedule.upsert({
        where: {
          venueId_year_month: {
            venueId,
            year: date.getUTCFullYear(),
            month: date.getUTCMonth() + 1,
          },
        },
        create: { venueId, year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 },
        update: {},
      });
      await tx.scheduleMemberSnapshot.createMany({
        data: [
          {
            scheduleId: schedule.id,
            venueMembershipId: membership.id,
            fullName: membership.user.profile?.fullName ?? "",
          },
        ],
        skipDuplicates: true,
      });
      const day = await tx.scheduleDay.upsert({
        where: { venueMembershipId_date: { venueMembershipId: membershipId, date } },
        create: {
          scheduleId: schedule.id,
          venueMembershipId: membershipId,
          date,
          updatedByUserId: userId,
        },
        update: { updatedByUserId: userId },
      });
      const commentKey = { scheduleDayId: day.id };
      const previousComment = await tx.scheduleDayComment.findUnique({ where: commentKey });
      if (previousComment && previousComment.text !== cleanText) {
        await tx.scheduleDayCommentVersion.create({
          data: {
            scheduleDayId: day.id,
            text: previousComment.text,
            changedByUserId: previousComment.updatedByUserId,
            createdAt: previousComment.updatedAt,
          },
        });
      }
      const comment = await tx.scheduleDayComment.upsert({
        where: commentKey,
        create: { scheduleDayId: day.id, text: cleanText, updatedByUserId: userId },
        update: { text: cleanText, updatedByUserId: userId },
      });
      return comment;
    });
  }

  private async writeCell(
    tx: Prisma.TransactionClient,
    venueId: string,
    userId: string,
    input: ScheduleCellInput,
    scheduleId?: string,
    canManageTasks = false,
  ) {
    const date = parseDate(input.date);
    await tx.$queryRaw`SELECT id FROM work_tasks WHERE "venueId" = ${venueId}::uuid AND status = 'OPEN' ORDER BY id FOR UPDATE`;
    assertAvailableMonth(date.getUTCFullYear(), date.getUTCMonth() + 1);
    validateValue(input.value);
    if (input.value.kind === "SHIFT" && input.value.shiftSettingId) {
      const enabled = await tx.venueScheduleShiftSetting.findFirst({
        where: {
          id: input.value.shiftSettingId,
          venueId,
          shiftCode: input.value.shiftCode,
        },
      });
      if (!enabled) throw new ConflictException("Выбранная настройка смены недоступна в заведении");
    }
    await tx.$queryRaw`SELECT "id" FROM "venue_memberships" WHERE "id" = ${input.membershipId}::uuid FOR UPDATE`;
    const membership = await tx.venueMembership.findFirst({
      where: { id: input.membershipId, venueId },
      include: { user: { include: { profile: true } } },
    });
    if (!membership) throw new ConflictException("Сотрудник не найден в этом заведении");
    const key = { venueMembershipId: membership.id, date };
    const old = await tx.scheduleDay.findUnique({ where: { venueMembershipId_date: key } });
    const newValue = input.value.kind === "EMPTY" ? null : input.value;
    const oldValue = old && !isEmpty(old) ? toValue(old) : null;
    if (JSON.stringify(oldValue) === JSON.stringify(newValue)) return old ?? null;

    if (old?.shiftCode && input.value.kind !== "SHIFT") {
      const tasks = await tx.workTask.findMany({
        where: {
          venueId,
          dueDate: date,
          assignment: "MEMBERS",
          status: "OPEN",
          deletedAt: null,
          recipients: { some: { memberId: membership.id, completedAt: null } },
        },
      });
      for (const task of tasks) {
        if (!canManageTasks)
          throw new ForbiddenException(
            "Для передачи задач требуется право управления рабочими задачами",
          );
        const transfer = input.taskTransfers?.find((item) => item.taskId === task.id);
        if (!transfer)
          throw new ConflictException(
            "У сотрудника есть рабочие задачи на эту дату. Передайте их или снимите назначение",
          );
        if (transfer.memberId) {
          const replacement = await tx.venueMembership.findFirst({
            where: {
              id: transfer.memberId,
              venueId,
              companyId: task.companyId,
              endedOn: null,
              role: { in: ["BARTENDER", "SENIOR_BARTENDER", "BARBACK", "TRAINEE"] },
            },
          });
          if (!replacement || replacement.id === membership.id)
            throw new ConflictException("Недоступный исполнитель задачи");
          await tx.workTaskRecipient.upsert({
            where: { taskId_memberId: { taskId: task.id, memberId: replacement.id } },
            create: { taskId: task.id, memberId: replacement.id },
            update: {},
          });
        }
        await tx.workTaskRecipient.deleteMany({
          where: { taskId: task.id, memberId: membership.id, completedAt: null },
        });
        await tx.workTaskEvent.create({
          data: {
            taskId: task.id,
            actorId: userId,
            kind: "transfer",
            data: { previousMemberId: membership.id, memberId: transfer.memberId },
          },
        });
        await tx.auditEvent.create({
          data: {
            eventType: "work_task.transfer",
            actorType: "USER",
            actorId: userId,
            companyId: task.companyId,
            venueId,
            entityType: "work_task",
            entityId: task.id,
            metadata: {
              name: task.title,
              changes: [membership.id + " → " + (transfer.memberId ?? "Без исполнителя")],
            },
          },
        });
      }
    }

    const month = date.getUTCMonth() + 1;
    const schedule = scheduleId
      ? await tx.schedule.findUniqueOrThrow({ where: { id: scheduleId } })
      : await tx.schedule.upsert({
          where: { venueId_year_month: { venueId, year: date.getUTCFullYear(), month } },
          create: { venueId, year: date.getUTCFullYear(), month },
          update: {},
        });
    await tx.scheduleMemberSnapshot.createMany({
      data: [
        {
          scheduleId: schedule.id,
          venueMembershipId: membership.id,
          fullName: membership.user.profile?.fullName ?? "",
        },
      ],
      skipDuplicates: true,
    });
    const day = await tx.scheduleDay.upsert({
      where: { venueMembershipId_date: key },
      create: {
        scheduleId: schedule.id,
        venueMembershipId: membership.id,
        date,
        updatedByUserId: userId,
        ...valueColumns(input.value),
      },
      update: { updatedByUserId: userId, ...valueColumns(input.value) },
    });
    await tx.scheduleDayChange.create({
      data: {
        scheduleDayId: day.id,
        oldValue: oldValue ? (oldValue as Prisma.InputJsonValue) : Prisma.JsonNull,
        newValue: newValue ? (newValue as Prisma.InputJsonValue) : Prisma.JsonNull,
        changedByUserId: userId,
      },
    });
    return day;
  }
}

function validateTemplate(input: ScheduleTemplateInput): void {
  if (
    !input.name.trim() ||
    input.name.length > 80 ||
    input.days.length < 1 ||
    input.days.length > 31 ||
    !input.days.some((shiftSettingId) => shiftSettingId !== null) ||
    input.days.some(
      (shiftSettingId) =>
        shiftSettingId !== null &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(shiftSettingId),
    )
  ) {
    throw new ConflictException("Проверьте название и последовательность шаблона смен");
  }
}

function validateShiftSettings(settings: ScheduleShiftSettingInput[]): void {
  const ids = settings.flatMap(({ id }) => (id ? [id] : []));
  const signatures = settings.map(
    ({ shiftCode, startMinute, defaultDurationHours }) =>
      `${shiftCode}:${startMinute}:${defaultDurationHours}`,
  );
  if (
    new Set(ids).size !== ids.length ||
    new Set(signatures).size !== signatures.length ||
    settings.some(
      ({ startMinute, defaultDurationHours }) =>
        !Number.isInteger(startMinute) ||
        startMinute < 0 ||
        startMinute > 1439 ||
        !Number.isInteger(defaultDurationHours) ||
        defaultDurationHours < 1 ||
        defaultDurationHours > 24,
    )
  ) {
    throw new ConflictException(
      "Проверьте варианты смен, время начала и длительность от 1 до 24 часов",
    );
  }
}

function validateValue(value: ScheduleValue): void {
  if (
    value.kind === "SHIFT" &&
    (!Number.isInteger(value.durationHours) ||
      value.durationHours < 1 ||
      value.durationHours > 24 ||
      !Number.isInteger(value.startMinute) ||
      value.startMinute < 0 ||
      value.startMinute > 1439 ||
      !["MORNING", "DAY", "EVENING", "NIGHT"].includes(value.shiftCode))
  ) {
    throw new ConflictException("Проверьте длительность и тип смены");
  }
  if (value.kind === "STATUS" && !["VACATION", "SICK_LEAVE", "NO_SHOW"].includes(value.status)) {
    throw new ConflictException("Выберите допустимое обозначение дня");
  }
}

function valueColumns(value: ScheduleValue) {
  if (value.kind === "SHIFT") {
    return {
      shiftDurationHours: value.durationHours,
      shiftCode: value.shiftCode,
      shiftStartMinute: value.startMinute,
      shiftSettingId: value.shiftSettingId ?? null,
      status: null,
    };
  }
  if (value.kind === "STATUS") {
    return {
      shiftDurationHours: null,
      shiftCode: null,
      shiftStartMinute: null,
      shiftSettingId: null,
      status: value.status,
    };
  }
  return {
    shiftDurationHours: null,
    shiftCode: null,
    shiftStartMinute: null,
    shiftSettingId: null,
    status: null,
  };
}

function toValue(day: {
  shiftDurationHours: number | null;
  shiftCode: "MORNING" | "DAY" | "EVENING" | "NIGHT" | null;
  shiftStartMinute: number | null;
  shiftSettingId: string | null;
  status: string | null;
}): ScheduleValue {
  if (day.shiftDurationHours !== null && day.shiftCode && day.shiftStartMinute !== null) {
    return {
      kind: "SHIFT",
      durationHours: day.shiftDurationHours,
      shiftCode: day.shiftCode,
      startMinute: day.shiftStartMinute,
      shiftSettingId: day.shiftSettingId,
    };
  }
  if (day.status) {
    if (day.status === "DAY_OFF") return { kind: "EMPTY" };
    return {
      kind: "STATUS",
      status: day.status as "VACATION" | "SICK_LEAVE" | "NO_SHOW",
    };
  }
  return { kind: "EMPTY" };
}

function isEmpty(day: { shiftDurationHours: number | null; status: string | null }): boolean {
  return day.shiftDurationHours === null && (day.status === null || day.status === "DAY_OFF");
}

function visibleHistoryValue(value: Prisma.JsonValue | null): Prisma.JsonValue | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  if (value.kind === "STATUS" && value.status === "DAY_OFF") return null;
  return value;
}

function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    throw new ConflictException("Укажите дату в формате ГГГГ-ММ-ДД");
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (dateKey(date) !== value) throw new ConflictException("Указана некорректная дата");
  return date;
}

function dateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function currentDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function attendanceState(
  date: string,
  startMinute: number,
  intervals: Array<{ endedAt: Date | null }>,
  now: { date: string; minute: number },
): "UPCOMING" | "MISSED" | "ARRIVED" | "LEFT" {
  if (intervals.some((interval) => interval.endedAt === null)) return "ARRIVED";
  if (intervals.length) return "LEFT";
  return now.date < date || (now.date === date && now.minute < startMinute) ? "UPCOMING" : "MISSED";
}

function attendanceIntervalView(
  interval: { id: string; startedAt: Date; endedAt: Date | null },
  timeZone: string,
  date: string,
  value: ScheduleValue | null,
) {
  const planStart =
    value?.kind === "SHIFT" ? localDateToUtc(date, value.startMinute, timeZone) : null;
  const planEnd =
    value?.kind === "SHIFT"
      ? localDateToUtc(date, value.startMinute + value.durationHours * 60, timeZone)
      : null;
  return {
    id: interval.id,
    arrivalTime: venueLocalTime(interval.startedAt, timeZone),
    arrivalDate: venueLocalDateTime(interval.startedAt, timeZone).date,
    departureTime: interval.endedAt ? venueLocalTime(interval.endedAt, timeZone) : null,
    departureDate: interval.endedAt ? venueLocalDateTime(interval.endedAt, timeZone).date : null,
    lateArrival: Boolean(planStart && interval.startedAt.getTime() > planStart.getTime()),
    earlyDeparture: Boolean(
      planEnd && interval.endedAt && interval.endedAt.getTime() < planEnd.getTime(),
    ),
  };
}

function monthRange(year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start, end: new Date(Date.UTC(year, month - 1, daysInMonth)), daysInMonth };
}

function assertMonth(year: number, month: number): void {
  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2200 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    throw new ConflictException("Укажите корректный месяц графика");
  }
}

function assertAvailableMonth(year: number, month: number): void {
  const now = new Date();
  const months = (year - now.getUTCFullYear()) * 12 + (month - 1 - now.getUTCMonth());
  if (months < -12 || months > 2) {
    throw new ConflictException("Месяц находится вне доступного диапазона графика");
  }
}

function membershipCovers(
  membership: { startedOn: Date; endedOn: Date | null },
  date: Date,
): boolean {
  return date >= membership.startedOn && (!membership.endedOn || date < membership.endedOn);
}

function maxDate(...dates: Date[]): Date {
  return new Date(Math.max(...dates.map((date) => date.getTime())));
}

function minDate(defaultDate: Date, ...dates: (Date | null)[]): Date | null {
  const values = dates.filter((date): date is Date => date !== null);
  return values.length
    ? new Date(Math.min(defaultDate.getTime(), ...values.map((date) => date.getTime())))
    : null;
}

function roleLabel(role: string): string {
  return (
    {
      BAR_MANAGER: "Бар-менеджер",
      SENIOR_BARTENDER: "Старший бармен",
      BARTENDER: "Бармен",
      BARBACK: "Барбек",
      TRAINEE: "Стажёр",
    }[role] ?? role
  );
}
