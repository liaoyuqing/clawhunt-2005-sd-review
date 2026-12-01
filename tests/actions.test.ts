import { describe, expect, it, vi } from "vitest";
import { performMerge, performReject, performRequestRevision } from "../src/lib/actions";
import type { DuplicateCandidate, ReviewSubmission } from "../src/types";

function fakeApi() {
  return {
    reject: vi.fn(async (submissionId: string, reason: string) => ({ submissionId, status: "rejected:" + reason })),
    requestRevision: vi.fn(async (submissionId: string, comment: string) => ({ submissionId, status: "revision:" + comment })),
    mergeInto: vi.fn(async (request: { submissionId: string; targetId: string }) => ({
      merged: true as const,
      submissionId: request.submissionId,
      targetId: request.targetId,
    })),
  };
}

const SUBMISSION: Pick<ReviewSubmission, "id"> = { id: "sub-1001" };
const CANDIDATE: DuplicateCandidate = {
  id: "sub-0980",
  title: "城东科技园多功能厅对外出租",
  similarity: 0.91,
  rules: ["标题相似", "同一区域"],
};

describe("performReject —— 绕过界面直接调也不会漏过接口", () => {
  it("空字符串：返回错误且接口一次都没被调用", async () => {
    const api = fakeApi();
    const result = await performReject(api, "sub-1001", "");
    expect(result).toEqual({ ok: false, error: "reason_required" });
    expect(api.reject).toHaveBeenCalledTimes(0);
  });

  it("纯空格：同样拦在接口之前", async () => {
    const api = fakeApi();
    const result = await performReject(api, "sub-1001", "\u3000 \t ");
    expect(result.ok).toBe(false);
    expect(api.reject).toHaveBeenCalledTimes(0);
  });

  it("未传参数（undefined）也被拦下", async () => {
    const api = fakeApi();
    const result = await performReject(api, "sub-1001", undefined);
    expect(result.ok).toBe(false);
    expect(api.reject).toHaveBeenCalledTimes(0);
  });

  it("填了原因才真正调用接口，且传的是规整后的文本", async () => {
    const api = fakeApi();
    const result = await performReject(api, "sub-1001", "  与已发布条目重复 ");
    expect(result).toEqual({ ok: true, status: "rejected:与已发布条目重复" });
    expect(api.reject).toHaveBeenCalledWith("sub-1001", "与已发布条目重复");
  });
});

describe("performRequestRevision —— 意见必填", () => {
  it("空意见不触发接口", async () => {
    const api = fakeApi();
    const result = await performRequestRevision(api, "sub-1001", "   ");
    expect(result).toEqual({ ok: false, error: "comment_required" });
    expect(api.requestRevision).toHaveBeenCalledTimes(0);
  });

  it("有意见时按规整文本调用", async () => {
    const api = fakeApi();
    const result = await performRequestRevision(api, "sub-1001", " 请补充预算区间 ");
    expect(result).toEqual({ ok: true, status: "revision:请补充预算区间" });
  });
});

describe("performMerge —— 合并接口收到正确的 target_id", () => {
  it("targetId 等于候选 id", async () => {
    const api = fakeApi();
    const result = await performMerge(api, SUBMISSION, CANDIDATE);
    expect(result).toEqual({ ok: true, targetId: "sub-0980" });
    expect(api.mergeInto).toHaveBeenCalledTimes(1);
    expect(api.mergeInto.mock.calls[0]![0].targetId).toBe(CANDIDATE.id);
  });

  it("targetId 不等于当前条目 id（反向断言，防止把自身当目标）", async () => {
    const api = fakeApi();
    await performMerge(api, SUBMISSION, CANDIDATE);
    const sent = api.mergeInto.mock.calls[0]![0];
    expect(sent.targetId).not.toBe(SUBMISSION.id);
    expect(sent.submissionId).toBe(SUBMISSION.id);
  });

  it("候选是自己时拒绝合并且不调用接口", async () => {
    const api = fakeApi();
    const result = await performMerge(api, SUBMISSION, { ...CANDIDATE, id: SUBMISSION.id });
    expect(result).toEqual({ ok: false, error: "target_is_self" });
    expect(api.mergeInto).toHaveBeenCalledTimes(0);
  });

  it("换一个候选时 target_id 跟着换（证明不是写死的常量）", async () => {
    const api = fakeApi();
    await performMerge(api, SUBMISSION, { ...CANDIDATE, id: "sub-0912" });
    expect(api.mergeInto.mock.calls[0]![0].targetId).toBe("sub-0912");
  });
});
