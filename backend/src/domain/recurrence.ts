import {
  EventRecord,
  EveryNMonthsConfig,
  MonthlyConfig,
  OnceConfig,
  RecurrenceConfig,
  RecurrenceType,
  WeeklyConfig,
  YearlyConfig,
} from "../types";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateStr(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function parseDateStr(dateStr: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateStr.split("-").map(Number);
  return { year, month, day };
}

function daysInMonth(year: number, month: number): number {
  // month: 1-12. Day 0 of next month = last day of this month.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addDays(dateStr: string, delta: number): string {
  const { year, month, day } = parseDateStr(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return toDateStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Lambda実行環境はUTCで動作するため、JSTの暦日を明示的に算出する。
 */
export function getJstToday(now: Date = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return toDateStr(jst.getUTCFullYear(), jst.getUTCMonth() + 1, jst.getUTCDate());
}

export function resolveNextOccurrence(
  recurrenceType: RecurrenceType,
  config: RecurrenceConfig,
  today: string
): string {
  const { year, month } = parseDateStr(today);

  switch (recurrenceType) {
    case "ONCE": {
      return (config as OnceConfig).date;
    }
    case "YEARLY": {
      const { month: m, day: d } = config as YearlyConfig;
      let targetYear = year;
      let candidate = toDateStr(targetYear, m, Math.min(d, daysInMonth(targetYear, m)));
      if (candidate < today) {
        targetYear += 1;
        candidate = toDateStr(targetYear, m, Math.min(d, daysInMonth(targetYear, m)));
      }
      return candidate;
    }
    case "MONTHLY": {
      const { day } = config as MonthlyConfig;
      const resolveDay = (y: number, mo: number) =>
        day === "LAST" ? daysInMonth(y, mo) : Math.min(day, daysInMonth(y, mo));

      let targetYear = year;
      let targetMonth = month;
      let candidate = toDateStr(targetYear, targetMonth, resolveDay(targetYear, targetMonth));
      if (candidate < today) {
        targetMonth += 1;
        if (targetMonth > 12) {
          targetMonth = 1;
          targetYear += 1;
        }
        candidate = toDateStr(targetYear, targetMonth, resolveDay(targetYear, targetMonth));
      }
      return candidate;
    }
    case "WEEKLY": {
      const { weekday } = config as WeeklyConfig;
      const { year: y, month: m, day: d } = parseDateStr(today);
      const todayWeekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const delta = (weekday - todayWeekday + 7) % 7;
      return addDays(today, delta);
    }
    case "EVERY_N_MONTHS": {
      const { start_date, interval_months } = config as EveryNMonthsConfig;
      const { year: sy, month: sm, day: sd } = parseDateStr(start_date);

      // start_dateからinterval_monthsごとの各回の日付を算出するヘルパー（0回目=start_date自身）。
      const occurrenceAt = (n: number): string => {
        const monthIndex0 = sm - 1 + n * interval_months;
        const targetYear = sy + Math.floor(monthIndex0 / 12);
        const targetMonth = ((monthIndex0 % 12) + 12) % 12 + 1;
        return toDateStr(targetYear, targetMonth, Math.min(sd, daysInMonth(targetYear, targetMonth)));
      };

      const elapsedMonths = (year - sy) * 12 + (month - sm);
      let n = Math.max(0, Math.floor(elapsedMonths / interval_months));
      let candidate = occurrenceAt(n);
      while (candidate < today) {
        n += 1;
        candidate = occurrenceAt(n);
      }
      return candidate;
    }
    default:
      throw new Error(`Unsupported recurrence_type: ${recurrenceType}`);
  }
}

export function shouldNotifyToday(event: EventRecord, today: string): boolean {
  const targetDate = resolveNextOccurrence(event.recurrence_type, event.recurrence_config, today);
  const notifyDate = addDays(targetDate, -event.notify_offset_days);
  return notifyDate === today;
}
