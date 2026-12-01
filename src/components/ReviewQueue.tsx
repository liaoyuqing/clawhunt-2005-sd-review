import { Table, Tag } from "tdesign-react";
import type { QueueRow } from "../lib/sla";

export const OVERDUE_COLOR = "rgb(227, 77, 89)";

const KIND_LABEL: Record<string, string> = { supply: "供给", demand: "需求" };

export type ReviewQueueProps = {
  rows: QueueRow[];
  activeId: string | null;
  onSelect: (id: string) => void;
};

/** 左列表把倒计时之外的字段交给 Table，超时行整行加 is-overdue 并染色。 */
export function ReviewQueue(props: ReviewQueueProps) {
  return (
    <aside className="queue" data-testid="review-queue">
      <header className="queue-head">
        <h2>待审核</h2>
        <span className="queue-total" data-testid="queue-total">
          {props.rows.length} 条
        </span>
      </header>
      <Table
        data-testid="queue-table"
        size="small"
        rowKey="id"
        hover
        data={props.rows}
        rowClassName={({ row }) =>
          "queue-row" + (row.id === props.activeId ? " is-active" : "") + (row.overdue ? " is-overdue" : "")
        }
        onRowClick={({ row }) => props.onSelect(row.id)}
        columns={[
          {
            colKey: "kind",
            title: "类型",
            width: 64,
            cell: ({ row }) => (
              <Tag
                size="small"
                variant="light"
                theme={row.kind === "supply" ? "primary" : "warning"}
                data-testid={"queue-kind-" + row.id}
              >
                {KIND_LABEL[row.kind] ?? row.kind}
              </Tag>
            ),
          },
          {
            colKey: "title",
            title: "标题",
            ellipsis: true,
            cell: ({ row }) => (
              <span data-testid={"queue-title-" + row.id}>{row.title}</span>
            ),
          },
          {
            colKey: "orgName",
            title: "发布企业",
            width: 124,
            cell: ({ row }) => (
              <span data-testid={"queue-org-" + row.id}>{row.orgName}</span>
            ),
          },
          {
            colKey: "submittedAt",
            title: "提交时间",
            width: 116,
            cell: ({ row }) => (
              <span data-testid={"queue-submitted-" + row.id}>
                {row.submittedAt.slice(0, 16).replace("T", " ")}
              </span>
            ),
          },
          {
            colKey: "countdown",
            title: "审核时限倒计时",
            width: 196,
            cell: ({ row }) => (
              <span
                className="sla-badge"
                data-testid={"queue-sla-" + row.id}
                data-overdue={row.overdue ? "true" : "false"}
                style={row.overdue ? { color: OVERDUE_COLOR } : undefined}
              >
                {row.countdown}
                {row.overdue ? (
                  <Tag
                    size="small"
                    theme="danger"
                    variant="dark"
                    className="overdue-tag"
                    data-testid={"queue-overdue-" + row.id}
                  >
                    超时
                  </Tag>
                ) : null}
              </span>
            ),
          },
        ]}
      />
    </aside>
  );
}
