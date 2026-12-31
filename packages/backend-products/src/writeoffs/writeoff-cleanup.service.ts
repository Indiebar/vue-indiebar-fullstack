import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT, type PrismaClient } from "@indiebar/database";

@Injectable()
export class WriteoffCleanupService {
  constructor(@Inject(DATABASE_CLIENT) private readonly database: PrismaClient) {}

  async deleteExpiredMonths(now = new Date()) {
    const venues = await this.database.venue.findMany({
      select: { id: true, timeZone: true },
    });
    let deleted = 0;
    for (const venue of venues) {
      const current = localYearMonth(venue.timeZone, now);
      const oldestIndex = current.year * 12 + current.month - 1 - 11;
      const oldestYear = Math.floor(oldestIndex / 12);
      const oldestMonth = (oldestIndex % 12) + 1;
      const oldestStart = zonedMonthStart(venue.timeZone, oldestYear, oldestMonth);
      const result = await this.database.productWriteoff.deleteMany({
        where: { venueId: venue.id, createdAt: { lt: oldestStart } },
      });
      deleted += result.count;
    }
    return deleted;
  }
}

function localYearMonth(zone: string, date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  return {
    year: Number(parts.find(({ type }) => type === "year")?.value),
    month: Number(parts.find(({ type }) => type === "month")?.value),
  };
}

function zonedMonthStart(zone: string, year: number, month: number) {
  const target = Date.UTC(year, month - 1, 1);
  let timestamp = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const values = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      })
        .formatToParts(new Date(timestamp))
        .map(({ type, value }) => [type, value]),
    );
    const represented = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    timestamp += target - represented;
  }
  return new Date(timestamp);
}
