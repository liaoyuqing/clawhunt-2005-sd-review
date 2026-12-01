import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, Radio, Tag, Textarea } from "tdesign-react";
import type { ReviewApi } from "../api/reviewClient";
import { DuplicatePanel } from "../components/DuplicatePanel";
import { FieldEditor } from "../components/FieldEditor";
import { HighlightText } from "../components/HighlightText";
import { OVERDUE_COLOR, ReviewQueue } from "../components/ReviewQueue";
import { performApprove, performMerge, performReject, performRequestRevision } from "../lib/actions";
import { buildQueue, formatCountdown, isOverdue, type QueueRow } from "../lib/sla";
import type { DuplicateCandidate, ReviewSubmission, VisibilityScope } from "../types";

export type ReviewWorkbenchProps = {
  api: ReviewApi;
  now: Date;
  initialId?: string;
  onDecision?: (submissionId: string, action: string) => void;
};

const VISIBILITY_OPTIONS: { label: string; value: VisibilityScope }[] = [
  { label: "仅本企业可见", value: "org_only" },
  { label: "平台内会员可见", value: "platform" },
  { label: "指定会员可见", value: "invited" },
];

export function ReviewWorkbench(props: ReviewWorkbenchProps) {
  const [rows, setRows] = useState<ReviewSubmission[]>([]);
  const [activeId, setActiveId] = useState<string | null>(props.initialId ?? null);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<VisibilityScope>("platform");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionComment, setRevisionComment] = useState("");
  const [revisionError, setRevisionError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    props.api.listPending().then((list) => {
      if (!alive) return;
      setRows(list);
      setActiveId((current) => current ?? (list.length > 0 && list[0] ? list[0].id : null));
    });
    return () => {
      alive = false;
    };
  }, [props.api]);

  const queue: QueueRow[] = useMemo(() => buildQueue(rows, props.now), [rows, props.now]);
  const active = rows.find((item) => item.id === activeId) ?? null;
  const activeKey = active ? active.id : "";

  useEffect(() => {
    if (!active) return;
    const next: Record<string, string> = {};
    for (const field of active.fields) next[field.key] = field.value;
    setEdited(next);
    setVisibility(active.visibility);
  }, [activeKey]);

  /** 高亮片段直接取每个字段的 evidence，逐字落在 rawText 里；不是从抽取值里截字符串拼出来的。 */
  const spans = active ? active.fields.map((field) => ({ key: field.key, text: field.evidence })) : [];

  function selectSubmission(id: string) {
    setActiveId(id);
    setNotice("");
  }

  async function handleApprove() {
    if (!active) return;
    const result = await performApprove(props.api, active, edited, visibility);
    setNotice("已通过并发布，标签已写入：" + result.status);
    setRows(await props.api.listPending());
    props.onDecision?.(active.id, "approve");
  }

  async function handleRejectConfirm() {
    if (!active) return;
    const result = await performReject(props.api, active.id, rejectReason);
    if (!result.ok) {
      setRejectError("驳回原因必填，至少 2 个字");
      return;
    }
    setRejectError("");
    setRejectOpen(false);
    setRejectReason("");
    setNotice("已驳回：" + result.status);
    setRows(await props.api.listPending());
    props.onDecision?.(active.id, "reject");
  }

  async function handleRevisionConfirm() {
    if (!active) return;
    const result = await performRequestRevision(props.api, active.id, revisionComment);
    if (!result.ok) {
      setRevisionError("修改意见必填，至少 2 个字");
      return;
    }
    setRevisionError("");
    setRevisionOpen(false);
    setRevisionComment("");
    setNotice("已要求修改：" + result.status);
    setRows(await props.api.listPending());
    props.onDecision?.(active.id, "revision");
  }

  async function handleMerge(candidate: DuplicateCandidate) {
    if (!active) return;
    const result = await performMerge(props.api, active, candidate);
    if (!result.ok) {
      setNotice("合并失败：" + result.error);
      return;
    }
    setNotice("已合并到 " + result.targetId);
    setRows(await props.api.listPending());
    props.onDecision?.(active.id, "merge");
  }

  async function handleDistinct(candidate: DuplicateCandidate) {
    if (!active) return;
    await props.api.dismissDuplicate(active.id, candidate.id);
    setRows(await props.api.listPending());
    setNotice("已标记非重复：" + candidate.id);
  }

  const overdueRows = queue.filter((row) => row.overdue);

  return (
    <div className="workbench" data-testid="review-workbench">
      <header className="wb-head">
        <h1>供需审核工作台</h1>
        <div className="wb-stats" data-testid="wb-stats">
          <Tag variant="light" theme="primary" data-testid="stat-pending">
            {"待审核 " + queue.length}
          </Tag>
          <Tag variant="light" theme="danger" data-testid="stat-overdue">
            {"超时 " + overdueRows.length}
          </Tag>
          <span className="wb-clock" data-testid="wb-clock">
            {"基准时刻 " + props.now.toISOString().slice(0, 16).replace("T", " ") + " (UTC)"}
          </span>
          {notice ? <span className="wb-notice" data-testid="wb-notice">{notice}</span> : null}
        </div>
      </header>

      <div className="wb-body">
        <ReviewQueue rows={queue} activeId={activeId} onSelect={selectSubmission} />

        <main className="detail" data-testid="review-detail">
          {active === null ? (
            <p className="detail-empty" data-testid="detail-empty">
              左侧列表为空，没有待审核条目。
            </p>
          ) : (
            <div className="detail-inner">
              <div className="detail-head">
                <h2 data-testid="detail-title">{active.title}</h2>
                <Tag variant="outline" data-testid="detail-org">{active.orgName}</Tag>
                <Tag
                  theme={isOverdue(active.submittedAt, props.now) ? "danger" : "success"}
                  variant="light"
                  data-testid="detail-sla"
                  style={isOverdue(active.submittedAt, props.now) ? { color: OVERDUE_COLOR } : undefined}
                >
                  {formatCountdown(active.submittedAt, props.now)}
                </Tag>
              </div>

              <section className="raw-section">
                <h3>原始描述（彩色片段为 AI 依据）</h3>
                <HighlightText source={active.rawText} spans={spans} />
              </section>

              <section className="fields-section">
                <h3>AI 抽取值（草稿）与可编辑字段</h3>
                <FieldEditor
                  fields={active.fields}
                  edited={edited}
                  onChange={(key, value) => setEdited((prev) => ({ ...prev, [key]: value }))}
                />
              </section>

              <section className="visibility-section">
                <h3>可见范围</h3>
                <div className="visibility-group" data-testid="visibility-group">
                  <Radio.Group
                    value={visibility}
                    onChange={(value) => setVisibility(value as VisibilityScope)}
                  >
                    {VISIBILITY_OPTIONS.map((option) => (
                      <Radio.Button key={option.value} value={option.value}>
                        {option.label}
                      </Radio.Button>
                    ))}
                  </Radio.Group>
                </div>
              </section>

              <DuplicatePanel
                candidates={active.duplicates}
                onMerge={handleMerge}
                onMarkDistinct={handleDistinct}
              />

              <footer className="detail-actions">
                <Button theme="primary" data-testid="btn-approve" onClick={handleApprove}>
                  通过并发布
                </Button>
                <Button
                  theme="danger"
                  variant="outline"
                  data-testid="btn-reject"
                  onClick={() => {
                    setRejectError("");
                    setRejectOpen(true);
                  }}
                >
                  驳回
                </Button>
                <Button
                  variant="outline"
                  data-testid="btn-revision"
                  onClick={() => {
                    setRevisionError("");
                    setRevisionOpen(true);
                  }}
                >
                  要求修改
                </Button>
              </footer>
            </div>
          )}
        </main>
      </div>

      <Dialog
        visible={rejectOpen}
        header="驳回该条供需信息"
        data-testid="reject-dialog"
        confirmBtn={{ content: "确认驳回", theme: "danger" }}
        onConfirm={handleRejectConfirm}
        onClose={() => setRejectOpen(false)}
      >
        <div className="dialog-body">
          <label className="dialog-label" htmlFor="reject-reason">驳回原因（必填）</label>
          <Textarea
            id="reject-reason"
            value={rejectReason}
            data-testid="reject-reason"
            placeholder="写清不通过的具体原因，例如信息不完整或与已发布条目重复"
            onChange={(value) => setRejectReason(String(value))}
          />
          {rejectError ? <p className="dialog-error" data-testid="reject-error">{rejectError}</p> : null}
        </div>
      </Dialog>

      <Dialog
        visible={revisionOpen}
        header="要求发布方修改"
        data-testid="revision-dialog"
        confirmBtn={{ content: "发送修改意见", theme: "primary" }}
        onConfirm={handleRevisionConfirm}
        onClose={() => setRevisionOpen(false)}
      >
        <div className="dialog-body">
          <label className="dialog-label" htmlFor="revision-comment">修改意见（必填）</label>
          <Textarea
            id="revision-comment"
            value={revisionComment}
            data-testid="revision-comment"
            placeholder="指出需要补充或澄清的字段"
            onChange={(value) => setRevisionComment(String(value))}
          />
          {revisionError ? <p className="dialog-error" data-testid="revision-error">{revisionError}</p> : null}
        </div>
      </Dialog>
    </div>
  );
}
