import { describe, expect, it } from "vitest";
import { FIXED_NOW, REVIEW_FIXTURES } from "../src/mock";
import { splitHighlight } from "../src/lib/highlight";
import { buildQueue, isOverdue } from "../src/lib/sla";

describe("虚构数据自检", () => {
  it("每条 fixture 的 evidence 都逐字出现在自己的 rawText 里", () => {
    for (const item of REVIEW_FIXTURES) {
      for (const field of item.fields) {
        expect(item.rawText.includes(field.evidence), item.id + "/" + field.key).toBe(true);
      }
    }
  });

  it("五个字段在原始描述里都能高亮成独立片段", () => {
    for (const item of REVIEW_FIXTURES) {
      const segments = splitHighlight(
        item.rawText,
        item.fields.map((field) => ({ key: field.key, text: field.evidence })),
      );
      const keys = new Set(segments.filter((segment) => segment.key !== null).map((segment) => segment.key));
      expect(keys.size, item.id).toBe(5);
      expect(segments.map((segment) => segment.text).join("")).toBe(item.rawText);
    }
  });

  it("每条 fixture 的 id 唯一，且都以 sub- 开头", () => {
    const ids = REVIEW_FIXTURES.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith("sub-")).toBe(true);
  });

  it("金额字段都带「分」的等价说明（本位币以分计）", () => {
    for (const item of REVIEW_FIXTURES) {
      const budget = item.fields.find((field) => field.key === "budget")!;
      expect(budget.value).toMatch(/\d+ 分）/);
    }
  });

  it("候选重复的 id 都不等于条目自身 id（避免自合并）", () => {
    for (const item of REVIEW_FIXTURES) {
      for (const candidate of item.duplicates) {
        expect(candidate.id).not.toBe(item.id);
      }
    }
  });

  it("固定基准时刻下：5 条待审核，其中 2 条已超时", () => {
    const queue = buildQueue(REVIEW_FIXTURES, FIXED_NOW);
    expect(queue).toHaveLength(5);
    expect(queue.filter((row) => row.overdue)).toHaveLength(2);
    expect(queue.filter((row) => row.overdue).map((row) => row.id)).toEqual(["sub-1001", "sub-1004"]);
    for (const row of queue) {
      expect(row.overdue).toBe(isOverdue(row.submittedAt, FIXED_NOW));
    }
  });
});
