import type { ApprovePayload, MergeRequest } from "../lib/review";
import type { ReviewSubmission, VisibilityScope } from "../types";

export type MergeAck = { merged: true; submissionId: string; targetId: string };
export type DecisionAck = { submissionId: string; status: string };

export type ReviewApi = {
  listPending(): Promise<ReviewSubmission[]>;
  getDetail(id: string): Promise<ReviewSubmission>;
  approve(submissionId: string, payload: ApprovePayload): Promise<DecisionAck>;
  reject(submissionId: string, reason: string): Promise<DecisionAck>;
  requestRevision(submissionId: string, comment: string): Promise<DecisionAck>;
  mergeInto(request: MergeRequest): Promise<MergeAck>;
  dismissDuplicate(submissionId: string, candidateId: string): Promise<DecisionAck>;
  setVisibility(submissionId: string, scope: VisibilityScope): Promise<DecisionAck>;
};

export type RecordedCall = { method: string; args: unknown[] };

/**
 * 演示用 mock：不连后端，把所有调用原样记进 calls，供单元测试断言。
 * 真接口落地时换成同签名的 fetch 实现即可，页面无需改动。
 */
export function createMockReviewApi(seed: ReviewSubmission[], latencyMs = 0): ReviewApi & {
  calls: RecordedCall[];
  reset(): void;
  pending(): ReviewSubmission[];
} {
  const rows = seed.map((item) => ({ ...item }));
  const calls: RecordedCall[] = [];

  const record = (method: string, ...args: unknown[]) => {
    calls.push({ method, args });
  };

  const delay = () =>
    latencyMs > 0
      ? new Promise<void>((resolve) => {
          setTimeout(resolve, latencyMs);
        })
      : Promise.resolve();

  const find = (id: string): ReviewSubmission => {
    const hit = rows.find((item) => item.id === id);
    if (!hit) throw new Error("未找到条目 " + id);
    return hit;
  };

  return {
    calls,
    reset() {
      calls.length = 0;
    },
    pending() {
      return rows.filter((item) => item.status === "pending").map((item) => ({ ...item }));
    },
    async listPending() {
      await delay();
      return rows.filter((item) => item.status === "pending").map((item) => ({ ...item }));
    },
    async getDetail(id) {
      await delay();
      return { ...find(id) };
    },
    async approve(submissionId, payload) {
      record("approve", submissionId, payload);
      await delay();
      find(submissionId).status = "approved";
      return { submissionId, status: "approved" };
    },
    async reject(submissionId, reason) {
      record("reject", submissionId, reason);
      await delay();
      find(submissionId).status = "rejected";
      return { submissionId, status: "rejected" };
    },
    async requestRevision(submissionId, comment) {
      record("requestRevision", submissionId, comment);
      await delay();
      find(submissionId).status = "revision";
      return { submissionId, status: "revision" };
    },
    async mergeInto(request) {
      record("mergeInto", request);
      await delay();
      find(request.submissionId).status = "approved";
      return { merged: true, submissionId: request.submissionId, targetId: request.targetId };
    },
    async dismissDuplicate(submissionId, candidateId) {
      record("dismissDuplicate", submissionId, candidateId);
      await delay();
      const row = find(submissionId);
      row.duplicates = row.duplicates.filter((item) => item.id !== candidateId);
      return { submissionId, status: row.status };
    },
    async setVisibility(submissionId, scope) {
      record("setVisibility", submissionId, scope);
      await delay();
      find(submissionId).visibility = scope;
      return { submissionId, status: find(submissionId).status };
    },
  };
}
