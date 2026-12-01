import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createMockReviewApi } from "../src/api/reviewClient";
import { FIXED_NOW, REVIEW_FIXTURES } from "../src/mock";
import { ReviewWorkbench } from "../src/screens/ReviewWorkbench";

const NOW = FIXED_NOW;

async function mount() {
  const api = createMockReviewApi(REVIEW_FIXTURES);
  const onDecision = vi.fn();
  const view = render(<ReviewWorkbench api={api} now={NOW} initialId="sub-1001" onDecision={onDecision} />);
  await waitFor(() => expect(screen.getByTestId("detail-title")).toHaveTextContent("共享会议厅"));
  return { api, view, onDecision };
}

describe("AI 抽取值只是草稿：渲染不写标签", () => {
  it("详情渲染完成后写入类接口调用次数为 0", async () => {
    const { api, view } = await mount();
    expect(screen.getByTestId("ai-value-capacity")).toHaveTextContent("80 人");
    expect(api.calls.filter((call) => call.method === "approve").length).toBe(0);
    expect(api.calls.filter((call) => call.method === "mergeInto").length).toBe(0);
    view.unmount();
  });

  it("点「通过并发布」之后才出现 approve 调用，且标签带编辑后的值", async () => {
    const { api, onDecision } = await mount();
    const input = within(screen.getByTestId("field-row-capacity")).getByDisplayValue("80 人");
    await userEvent.clear(input);
    await userEvent.type(input, "96 人");
    await userEvent.click(screen.getByTestId("btn-approve"));
    await waitFor(() => expect(api.calls.some((call) => call.method === "approve")).toBe(true));
    const approveCall = api.calls.find((call) => call.method === "approve")!;
    const payload = approveCall.args[1] as { tags: { key: string; value: string }[]; visibility: string };
    expect(payload.tags).toContainEqual({ key: "capacity", value: "96 人" });
    expect(onDecision).toHaveBeenCalledWith("sub-1001", "approve");
  });
});

describe("AC3 驳回未填原因无法提交", () => {
  it("空原因点确认：弹窗不关、接口零调用、出现错误提示", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("btn-reject"));
    const dialog = await waitFor(() => {
      const node = document.querySelector(".t-dialog");
      expect(node).not.toBeNull();
      return node as HTMLElement;
    });
    const confirm = within(dialog).getByRole("button", { name: "确认驳回" });
    await userEvent.click(confirm);
    await waitFor(() => expect(screen.getByTestId("reject-error")).toBeInTheDocument());
    expect(screen.getByTestId("reject-error")).toHaveTextContent("驳回原因必填");
    expect(api.calls.filter((call) => call.method === "reject").length).toBe(0);
    expect(document.querySelector(".t-dialog")).not.toBeNull();
  });

  it("只输入空格同样被拦下", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("btn-reject"));
    const dialog = await waitFor(() => document.querySelector(".t-dialog") as HTMLElement);
    await userEvent.type(within(dialog).getByRole("textbox"), "    ");
    await userEvent.click(within(dialog).getByRole("button", { name: "确认驳回" }));
    await waitFor(() => expect(screen.getByTestId("reject-error")).toBeInTheDocument());
    expect(api.calls.filter((call) => call.method === "reject").length).toBe(0);
  });

  it("填了原因就可以提交，接口收到规整文本", async () => {
    const { api, onDecision } = await mount();
    await userEvent.click(screen.getByTestId("btn-reject"));
    const dialog = await waitFor(() => document.querySelector(".t-dialog") as HTMLElement);
    await userEvent.type(within(dialog).getByRole("textbox"), "与已发布条目重复");
    await userEvent.click(within(dialog).getByRole("button", { name: "确认驳回" }));
    await waitFor(() => expect(api.calls.some((call) => call.method === "reject")).toBe(true));
    expect(api.calls.find((call) => call.method === "reject")!.args[1]).toBe("与已发布条目重复");
    expect(onDecision).toHaveBeenCalledWith("sub-1001", "reject");
  });

  it("要求修改未填意见同样无法提交", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("btn-revision"));
    const dialog = await waitFor(() => document.querySelector(".t-dialog") as HTMLElement);
    await userEvent.click(within(dialog).getByRole("button", { name: "发送修改意见" }));
    await waitFor(() => expect(screen.getByTestId("revision-error")).toBeInTheDocument());
    expect(api.calls.filter((call) => call.method === "requestRevision").length).toBe(0);
  });
});

describe("AC4 点击合并以正确的 target_id 调用接口", () => {
  it("点第一条候选的合并按钮，接口收到的 targetId 等于该候选 id", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("merge-sub-0980"));
    await waitFor(() => expect(api.calls.some((call) => call.method === "mergeInto")).toBe(true));
    const mergeCall = api.calls.find((call) => call.method === "mergeInto")!;
    const request = mergeCall.args[0] as { submissionId: string; targetId: string };
    expect(request.targetId).toBe("sub-0980");
    expect(request.submissionId).toBe("sub-1001");
  });

  it("targetId 不是当前条目 id", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("merge-sub-0980"));
    await waitFor(() => expect(api.calls.some((call) => call.method === "mergeInto")).toBe(true));
    const request = api.calls.find((call) => call.method === "mergeInto")!.args[0] as { targetId: string };
    expect(request.targetId).not.toBe("sub-1001");
  });

  it("点第二条候选时 targetId 换成第二条（证明取值来自被点击的候选）", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("merge-sub-0912"));
    await waitFor(() => expect(api.calls.some((call) => call.method === "mergeInto")).toBe(true));
    const request = api.calls.find((call) => call.method === "mergeInto")!.args[0] as { targetId: string };
    expect(request.targetId).toBe("sub-0912");
  });

  it("点「不是重复」走 dismissDuplicate，不触发合并", async () => {
    const { api } = await mount();
    await userEvent.click(screen.getByTestId("distinct-sub-0912"));
    await waitFor(() => expect(api.calls.some((call) => call.method === "dismissDuplicate")).toBe(true));
    expect(api.calls.some((call) => call.method === "mergeInto")).toBe(false);
  });
});

describe("AC2 超时条目在列表中标红", () => {
  it("超时行带 is-overdue 且行内文字用的是红值", async () => {
    await mount();
    const row = document.querySelector('[data-testid="queue-sla-sub-1001"]') as HTMLElement;
    expect(row).not.toBeNull();
    expect(row.getAttribute("data-overdue")).toBe("true");
    expect(row.style.color).toBe("rgb(227, 77, 89)");
  });

  it("未超时行不带红色（反向对照）", async () => {
    await mount();
    const row = document.querySelector('[data-testid="queue-sla-sub-1003"]') as HTMLElement;
    expect(row.getAttribute("data-overdue")).toBe("false");
    expect(row.style.color).toBe("");
  });
});
