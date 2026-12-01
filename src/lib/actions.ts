import type { ReviewApi } from "../api/reviewClient";
import type { DuplicateCandidate, ReviewSubmission } from "../types";
import { buildApprovePayload, buildMergeRequest, validateReject, validateRevision, type GuardResult } from "./review";

export type ActionResult =
  | { ok: true; status: string }
  | { ok: false; error: "reason_required" | "comment_required" };

/**
 * 驳回的唯一出口：界面按钮、快捷键、脚本都走这里。
 * 原因为空或纯空白时直接返回错误，绝不触碰接口。
 */
export async function performReject(
  api: Pick<ReviewApi, "reject">,
  submissionId: string,
  reason: unknown,
): Promise<ActionResult> {
  const checked: GuardResult = validateReject(reason);
  if (!checked.ok) return { ok: false, error: checked.error };
  const ack = await api.reject(submissionId, checked.value);
  return { ok: true, status: ack.status };
}

/** 要求修改的唯一出口，意见必填，规则同驳回。 */
export async function performRequestRevision(
  api: Pick<ReviewApi, "requestRevision">,
  submissionId: string,
  comment: unknown,
): Promise<ActionResult> {
  const checked: GuardResult = validateRevision(comment);
  if (!checked.ok) return { ok: false, error: checked.error };
  const ack = await api.requestRevision(submissionId, checked.value);
  return { ok: true, status: ack.status };
}

export type MergeResult =
  | { ok: true; targetId: string }
  | { ok: false; error: "target_is_self" };

/** 合并出口：target_id 只可能来自候选列表，且必须不等于当前条目 id。 */
export async function performMerge(
  api: Pick<ReviewApi, "mergeInto">,
  submission: Pick<ReviewSubmission, "id">,
  candidate: DuplicateCandidate,
): Promise<MergeResult> {
  if (candidate.id === submission.id) return { ok: false, error: "target_is_self" };
  const request = buildMergeRequest(submission, candidate);
  await api.mergeInto(request);
  return { ok: true, targetId: request.targetId };
}

export async function performApprove(
  api: Pick<ReviewApi, "approve">,
  submission: ReviewSubmission,
  edited: Record<string, string>,
  visibility: ReviewSubmission["visibility"],
): Promise<{ ok: true; status: string }> {
  const ack = await api.approve(submission.id, buildApprovePayload(submission, edited, visibility));
  return { ok: true, status: ack.status };
}
