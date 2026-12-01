import type { DuplicateCandidate, ReviewSubmission, VisibilityScope } from "../types";

export type GuardOk = { ok: true; value: string };
export type GuardFail = { ok: false; error: "reason_required" | "comment_required" };
export type GuardResult = GuardOk | GuardFail;

export const MIN_NOTE_LENGTH = 2;

/** 纯空格、制表符、全角空格都算「没填」。 */
export function normalizeNote(input: unknown): string {
  if (typeof input !== "string") return "";
  return input.replace(/[\u3000\s]+/g, " ").trim();
}

export function validateReject(reason: unknown): GuardResult {
  const text = normalizeNote(reason);
  if (text.length < MIN_NOTE_LENGTH) return { ok: false, error: "reason_required" };
  return { ok: true, value: text };
}

export function validateRevision(comment: unknown): GuardResult {
  const text = normalizeNote(comment);
  if (text.length < MIN_NOTE_LENGTH) return { ok: false, error: "comment_required" };
  return { ok: true, value: text };
}

export type MergeRequest = {
  submissionId: string;
  targetId: string;
  rules: string[];
  similarity: number;
};

/** 合并请求永远指向「候选条目」，绝不指向当前正在审核的条目本身。 */
export function buildMergeRequest(
  submission: Pick<ReviewSubmission, "id">,
  candidate: DuplicateCandidate,
): MergeRequest {
  if (candidate.id === submission.id) {
    throw new Error("合并目标不能是当前条目");
  }
  return {
    submissionId: submission.id,
    targetId: candidate.id,
    rules: candidate.rules.slice(),
    similarity: candidate.similarity,
  };
}

export type ApprovePayload = {
  tags: { key: string; value: string }[];
  visibility: VisibilityScope;
};

/** 通过并发布时才把 AI 抽取值写成标签；未通过前它们只是草稿。 */
export function buildApprovePayload(
  submission: ReviewSubmission,
  edited: Record<string, string>,
  visibility: VisibilityScope,
): ApprovePayload {
  const tags = submission.fields
    .map((field) => ({ key: field.key, value: (edited[field.key] ?? field.value).trim() }))
    .filter((tag) => tag.value.length > 0);
  return { tags, visibility };
}

export function formatPercent(value: number): string {
  return Math.round(value * 1000) / 10 + "%";
}
