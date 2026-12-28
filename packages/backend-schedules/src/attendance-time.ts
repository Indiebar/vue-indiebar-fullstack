export type LocalDateTime = { date: string; minute: number; second: number };

export function venueLocalDateTime(value: Date, timeZone: string): LocalDateTime {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minute: Number(part("hour")) * 60 + Number(part("minute")),
    second: Number(part("second")),
  };
}

export function venueLocalTime(value: Date, timeZone: string): string {
  const { minute } = venueLocalDateTime(value, timeZone);
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function localDateToUtc(date: string, minute: number, timeZone: string): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day, Math.floor(minute / 60), minute % 60);
  let instant = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = venueLocalDateTime(new Date(instant), timeZone);
    const localAsUtc = Date.UTC(
      Number(local.date.slice(0, 4)),
      Number(local.date.slice(5, 7)) - 1,
      Number(local.date.slice(8, 10)),
      Math.floor(local.minute / 60),
      local.minute % 60,
      local.second,
    );
    const difference = target - localAsUtc;
    if (difference === 0) break;
    instant += difference;
  }
  return new Date(instant);
}

export function addLocalDays(date: string, days: number): string {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function dateFromKey(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
