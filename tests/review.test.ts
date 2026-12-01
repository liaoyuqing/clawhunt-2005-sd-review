import { describe, expect, it } from "vitest";
import { buildApprovePayload, buildMergeRequest, formatPercent, normalizeNote, validateReject, validateRevision } from "../src/lib/review";
import type { DuplicateCandidate, ReviewSubmission } from "../src/types";

const SUBMISSION: ReviewSubmission = {
  id: "sub-1001",
  orgId: "org-alpha",
  siteId: "site-north",
  kind: "supply",
  title: "共享会议厅",
  orgName: "示例甲",
  submittedAt: "2026-11-27T10:20:00+08:00",
  rawText: "原始描述",
  fields: [
    { key: "title", label: "标题", value: "共享会议厅", evidence: "共享会议厅", confidence: 0.96 },
    { key: "capacity", label: "承载人数", value: "80 人", evidence: "80 人", confidence: 0.93 },
  ],
  duplicates: [],
  visibility: "platform",
  status: "pending",
};

const CANDIDATE: DuplicateCandidate = {
  id: "sub-0980",
  title: "城东科技园多功能厅对外出租",
  similarity: 0.91,
  rules: ["标题相似", "同一区域"],
};

describe("normalizeNote", () => {
  it("去首尾空白并把连续空白压成一个空格", () => {
    expect(normalizeNote("  信息    不完整 ")).toBe("信息 不完整");
  });

  it("全角空格与制表符也算空白", () => {
    expect(normalizeNote("\u3000\u3000")).toBe("");
    expect(normalizeNote("\t\n ")).toBe("");
  });

  it("非字符串输入一律当空", () => {
    expect(normalizeNote(undefined)).toBe("");
    expect(normalizeNote(null)).toBe("");
    expect(normalizeNote(42)).toBe("");
  });
});

describe("validateReject（驳回原因必填）", () => {
  it("空字符串被拦下", () => {
    expect(validateReject("")).toEqual({ ok: false, error: "reason_required" });
  });

  it("纯空格被拦下", () => {
    expect(validateReject("   ")).toEqual({ ok: false, error: "reason_required" });
    expect(validateReject("\u3000 \t\n")).toEqual({ ok: false, error: "reason_required" });
  });

  it("单个字符仍算没写清，被拦下", () => {
    expect(validateReject("不")).toEqual({ ok: false, error: "reason_required" });
  });

  it("正常原因通过并返回规整后的文本", () => {
    expect(validateReject("  信息不完整  ")).toEqual({ ok: true, value: "信息不完整" });
  });
});

describe("validateRevision（修改意见必填）", () => {
  it("空与纯空格被拦下，错误码区分于驳回", () => {
    expect(validateRevision("")).toEqual({ ok: false, error: "comment_required" });
    expect(validateRevision("   ")).toEqual({ ok: false, error: "comment_required" });
  });

  it("正常意见通过", () => {
    expect(validateRevision("请补充预算区间")).toEqual({ ok: true, value: "请补充预算区间" });
  });
});

describe("buildMergeRequest（target_id 指向候选而非自身）", () => {
  it("targetId 等于候选 id", () => {
    expect(buildMergeRequest(SUBMISSION, CANDIDATE).targetId).toBe("sub-0980");
  });

  it("targetId 不等于当前条目 id", () => {
    const request = buildMergeRequest(SUBMISSION, CANDIDATE);
    expect(request.targetId).not.toBe(SUBMISSION.id);
    expect(request.submissionId).toBe("sub-1001");
  });

  it("rules 取副本，改动请求不会污染候选对象", () => {
    const request = buildMergeRequest(SUBMISSION, CANDIDATE);
    request.rules.push("额外规则");
    expect(CANDIDATE.rules).toEqual(["标题相似", "同一区域"]);
  });

  it("候选指向自身时直接抛错，不允许自合并", () => {
    expect(() => buildMergeRequest(SUBMISSION, { ...CANDIDATE, id: SUBMISSION.id })).toThrow("合并目标不能是当前条目");
  });
});

describe("buildApprovePayload（通过才写标签）", () => {
  it("默认用 AI 抽取值组装标签", () => {
    const payload = buildApprovePayload(SUBMISSION, {}, "platform");
    expect(payload.tags).toEqual([
      { key: "title", value: "共享会议厅" },
      { key: "capacity", value: "80 人" },
    ]);
    expect(payload.visibility).toBe("platform");
  });

  it("编辑值优先于 AI 抽取值", () => {
    const payload = buildApprovePayload(SUBMISSION, { capacity: "120 人" }, "invited");
    expect(payload.tags.find((tag) => tag.key === "capacity")!.value).toBe("120 人");
    expect(payload.visibility).toBe("invited");
  });

  it("被清空的字段不进标签", () => {
    const payload = buildApprovePayload(SUBMISSION, { capacity: "   " }, "org_only");
    expect(payload.tags.map((tag) => tag.key)).toEqual(["title"]);
  });
});

describe("formatPercent", () => {
  it("保留一位小数", () => {
    expect(formatPercent(0.9123)).toBe("91.2%");
    expect(formatPercent(0.5)).toBe("50%");
  });
});
