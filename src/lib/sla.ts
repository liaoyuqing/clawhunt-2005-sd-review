import type { ReviewSubmission } from "../types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 固定东八区偏移：判定不依赖运行机器的时区，测试可复现。 */
const OFFSET_MS = 8 * HOUR;

type Window = { startHour: number; endHour: number };

/** 上午 9:00-12:00、下午 13:00-18:00，一天 8 个工作时。 */
export const WORK_WINDOWS: Window[] = [
  { startHour: 9, endHour: 12 },
  { startHour: 13, endHour: 18 },
];

export const WORK_HOURS_PER_DAY = 8;

function weekdayOfDayIndex(dayIndex: number): number {
  // 1970-01-01 是周四(4)；0=周日 ... 6=周六
  return (((dayIndex + 4) % 7) + 7) % 7;
}

function isWorkday(dayIndex: number): boolean {
  const weekday = weekdayOfDayIndex(dayIndex);
  return weekday !== 0 && weekday !== 6;
}

/** 两个时刻之间真正落在工作窗口内的毫秒数；跳过周末与非工作时段。 */
export function businessMsBetween(start: Date, end: Date): number {
  const from = start.getTime() + OFFSET_MS;
  const to = end.getTime() + OFFSET_MS;
  if (!(to > from)) return 0;
  const firstDay = Math.floor(from / DAY);
  const lastDay = Math.floor(to / DAY);
  let total = 0;
  for (let dayIndex = firstDay; dayIndex <= lastDay; dayIndex += 1) {
    if (!isWorkday(dayIndex)) continue;
    const dayStart = dayIndex * DAY;
    for (const window of WORK_WINDOWS) {
      const windowFrom = dayStart + window.startHour * HOUR;
      const windowTo = dayStart + window.endHour * HOUR;
      const overlapFrom = Math.max(from, windowFrom);
      const overlapTo = Math.min(to, windowTo);
      if (overlapTo > overlapFrom) total += overlapTo - overlapFrom;
    }
  }
  return total;
}

/** 从 start 起再过 hours 个工作时之后落在哪个时刻。 */
export function addBusinessHours(start: Date, hours: number): Date {
  const shifted = start.getTime() + OFFSET_MS;
  let remaining = hours;
  const firstDay = Math.floor(shifted / DAY);
  for (let dayIndex = firstDay; dayIndex < firstDay + 400; dayIndex += 1) {
    if (!isWorkday(dayIndex)) continue;
    const dayStart = dayIndex * DAY;
    for (const window of WORK_WINDOWS) {
      const windowFrom = dayStart + window.startHour * HOUR;
      const windowTo = dayStart + window.endHour * HOUR;
      const cursor = Math.max(shifted, windowFrom);
      if (cursor >= windowTo) continue;
      const available = (windowTo - cursor) / HOUR;
      if (available >= remaining) {
        return new Date(cursor + remaining * HOUR - OFFSET_MS);
      }
      remaining -= available;
    }
  }
  throw new Error("审核时限超出可计算范围");
}

export function reviewDeadline(submittedAt: string, workdayHours: number = WORK_HOURS_PER_DAY): Date {
  return addBusinessHours(new Date(submittedAt), workdayHours);
}

/** 已超过 1 个工作日（默认 8 工作时）即算超时；恰好 8 小时不算。 */
export function isOverdue(submittedAt: string, now: Date, workdayHours: number = WORK_HOURS_PER_DAY): boolean {
  return businessMsBetween(new Date(submittedAt), now) > workdayHours * HOUR;
}

export function remainingBusinessMs(submittedAt: string, now: Date, workdayHours: number = WORK_HOURS_PER_DAY): number {
  return workdayHours * HOUR - businessMsBetween(new Date(submittedAt), now);
}

/** 倒计时文案：未超时给剩余量，超时给超出量。 */
export function formatCountdown(submittedAt: string, now: Date, workdayHours: number = WORK_HOURS_PER_DAY): string {
  const remaining = remainingBusinessMs(submittedAt, now, workdayHours);
  const overdue = remaining < 0;
  const totalMinutes = Math.floor(Math.abs(remaining) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const text = hours + " 小时 " + String(minutes).padStart(2, "0") + " 分";
  return overdue ? "已超时 " + text : "剩余 " + text;
}

export type QueueRow = {
  id: string;
  kind: string;
  title: string;
  orgName: string;
  submittedAt: string;
  overdue: boolean;
  countdown: string;
  deadlineText: string;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatInstant(instant: Date): string {
  const shifted = new Date(instant.getTime() + OFFSET_MS);
  return (
    shifted.getUTCFullYear() +
    "-" +
    pad(shifted.getUTCMonth() + 1) +
    "-" +
    pad(shifted.getUTCDate()) +
    " " +
    pad(shifted.getUTCHours()) +
    ":" +
    pad(shifted.getUTCMinutes())
  );
}

/** 待审核列表按提交时间升序（先到先审），并附上倒计时与超时标记。 */
export function buildQueue(items: ReviewSubmission[], now: Date, workdayHours: number = WORK_HOURS_PER_DAY): QueueRow[] {
  return items
    .filter((item) => item.status === "pending")
    .map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      orgName: item.orgName,
      submittedAt: item.submittedAt,
      overdue: isOverdue(item.submittedAt, now, workdayHours),
      countdown: formatCountdown(item.submittedAt, now, workdayHours),
      deadlineText: formatInstant(reviewDeadline(item.submittedAt, workdayHours)),
    }))
    .sort((a, b) => (a.submittedAt < b.submittedAt ? -1 : a.submittedAt > b.submittedAt ? 1 : 0));
}
