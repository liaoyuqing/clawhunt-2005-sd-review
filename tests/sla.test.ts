import { describe, expect, it } from "vitest";
import {
  addBusinessHours,
  buildQueue,
  businessMsBetween,
  formatCountdown,
  formatInstant,
  isOverdue,
  reviewDeadline,
} from "../src/lib/sla";
import type { ReviewSubmission } from "../src/types";

const HOUR = 3_600_000;

describe("businessMsBetween", () => {
  it("周内一天 9 点到 18 点正好 8 个工作时（扣掉午休 1 小时）", () => {
    expect(businessMsBetween(new Date("2026-11-30T09:00:00+08:00"), new Date("2026-11-30T18:00:00+08:00"))).toBe(8 * HOUR);
  });

  it("跨周末只计工作日：周五 16 点到周一 16 点恰为 8 小时", () => {
    expect(businessMsBetween(new Date("2026-11-27T16:00:00+08:00"), new Date("2026-11-30T16:00:00+08:00"))).toBe(8 * HOUR);
  });

  it("整段落在周末时为零", () => {
    expect(businessMsBetween(new Date("2026-11-28T09:00:00+08:00"), new Date("2026-11-29T18:00:00+08:00"))).toBe(0);
  });

  it("非工作时段（夜间）不计入", () => {
    expect(businessMsBetween(new Date("2026-11-30T18:00:00+08:00"), new Date("2026-12-01T09:00:00+08:00"))).toBe(0);
  });

  it("结束早于开始时返回 0 而不是负数", () => {
    expect(businessMsBetween(new Date("2026-11-30T16:00:00+08:00"), new Date("2026-11-30T10:00:00+08:00"))).toBe(0);
  });
});

describe("isOverdue（阈值 1 个工作日 = 8 工作时）", () => {
  it("恰好 8 个工作时不算超时", () => {
    expect(isOverdue("2026-11-27T16:00:00+08:00", new Date("2026-11-30T16:00:00+08:00"))).toBe(false);
  });

  it("多 1 分钟即算超时", () => {
    expect(isOverdue("2026-11-27T16:00:00+08:00", new Date("2026-11-30T16:01:00+08:00"))).toBe(true);
  });

  it("周一上午提交、周二上午判定未超时（跨夜不算）", () => {
    expect(isOverdue("2026-11-30T09:30:00+08:00", new Date("2026-12-01T09:30:00+08:00"))).toBe(false);
  });

  it("周一上午提交、周二下午判定已超时", () => {
    expect(isOverdue("2026-11-30T09:00:00+08:00", new Date("2026-12-01T14:00:00+08:00"))).toBe(true);
  });

  it("workdayHours 可注入：放宽到 16 小时后同一条不再超时", () => {
    expect(isOverdue("2026-11-27T16:00:00+08:00", new Date("2026-11-30T16:01:00+08:00"), 16)).toBe(false);
  });
});

describe("addBusinessHours / reviewDeadline", () => {
  it("周一 9 点加 8 工作时落在周一 18 点", () => {
    expect(addBusinessHours(new Date("2026-11-30T09:00:00+08:00"), 8).toISOString()).toBe("2026-11-30T10:00:00.000Z");
  });

  it("周五 16 点加 8 工作时越过周末落在周一 16 点", () => {
    expect(addBusinessHours(new Date("2026-11-27T16:00:00+08:00"), 8).toISOString()).toBe("2026-11-30T08:00:00.000Z");
  });

  it("非工作时段起算会先顺延到下一个工作窗口", () => {
    expect(addBusinessHours(new Date("2026-11-28T10:00:00+08:00"), 8).toISOString()).toBe("2026-11-30T10:00:00.000Z");
  });

  it("reviewDeadline 与 isOverdue 的判定边界一致", () => {
    const deadline = reviewDeadline("2026-11-30T09:30:00+08:00");
    expect(isOverdue("2026-11-30T09:30:00+08:00", deadline)).toBe(false);
    expect(isOverdue("2026-11-30T09:30:00+08:00", new Date(deadline.getTime() + 60_000))).toBe(true);
  });
});

describe("formatCountdown / formatInstant", () => {
  it("未超时给剩余量", () => {
    expect(formatCountdown("2026-11-30T09:00:00+08:00", new Date("2026-11-30T15:00:00+08:00"))).toBe("剩余 3 小时 00 分");
  });

  it("已超时给超出量", () => {
    expect(formatCountdown("2026-11-27T16:00:00+08:00", new Date("2026-11-30T17:00:00+08:00"))).toBe("已超时 1 小时 00 分");
  });

  it("formatInstant 按东八区输出到分钟", () => {
    expect(formatInstant(new Date("2026-11-30T10:00:00.000Z"))).toBe("2026-11-30 18:00");
  });
});

describe("buildQueue", () => {
  const rows: ReviewSubmission[] = [
    {
      id: "sub-b", orgId: "o", siteId: "s", kind: "demand", title: "较新", orgName: "示例乙",
      submittedAt: "2026-12-01T09:30:00+08:00", rawText: "", fields: [], duplicates: [],
      visibility: "platform", status: "pending",
    },
    {
      id: "sub-a", orgId: "o", siteId: "s", kind: "supply", title: "较旧", orgName: "示例甲",
      submittedAt: "2026-11-27T10:20:00+08:00", rawText: "", fields: [], duplicates: [],
      visibility: "org_only", status: "pending",
    },
    {
      id: "sub-c", orgId: "o", siteId: "s", kind: "supply", title: "已处理", orgName: "示例丙",
      submittedAt: "2026-11-26T10:20:00+08:00", rawText: "", fields: [], duplicates: [],
      visibility: "org_only", status: "approved",
    },
  ];

  it("只保留 pending，并按提交时间升序", () => {
    const queue = buildQueue(rows, new Date("2026-12-01T10:00:00+08:00"));
    expect(queue.map((row) => row.id)).toEqual(["sub-a", "sub-b"]);
  });

  it("超时标记与倒计时文案逐条正确", () => {
    const queue = buildQueue(rows, new Date("2026-12-01T10:00:00+08:00"));
    const older = queue.find((row) => row.id === "sub-a")!;
    const newer = queue.find((row) => row.id === "sub-b")!;
    expect(older.overdue).toBe(true);
    expect(newer.overdue).toBe(false);
    expect(newer.countdown.startsWith("剩余")).toBe(true);
    expect(older.countdown.startsWith("已超时")).toBe(true);
  });

  it("审核时限按工作日推算（周五提交 → 下周一）", () => {
    const queue = buildQueue(rows, new Date("2026-12-01T10:00:00+08:00"));
    expect(queue.find((row) => row.id === "sub-a")!.deadlineText).toBe("2026-11-30 10:20");
  });
});
