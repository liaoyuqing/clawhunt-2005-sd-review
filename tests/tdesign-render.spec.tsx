import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createMockReviewApi } from "../src/api/reviewClient";
import { FIXED_NOW, REVIEW_FIXTURES } from "../src/mock";
import { ReviewWorkbench } from "../src/screens/ReviewWorkbench";

/**
 * 这一组不测业务，只钉住「组件库真的在用」：
 * 每个关键控件必须出现 TDesign 的类名，且页面里不许出现靠原生 table/select 顶替的痕迹。
 * 只改 package.json 不改视图、或用原生标签手写样式冒充，都会在这里变红。
 */
async function mount() {
  const api = createMockReviewApi(REVIEW_FIXTURES);
  render(<ReviewWorkbench api={api} now={FIXED_NOW} initialId="sub-1001" />);
  await waitFor(() => expect(screen.getByTestId("detail-title")).toHaveTextContent("共享会议厅"));
  return api;
}

describe("TDesign 真渲染（防止只改依赖不改视图）", () => {
  it("左侧列表用的是 .t-table，且不含原生 table", async () => {
    await mount();
    const queue = screen.getByTestId("review-queue");
    expect(queue.querySelectorAll(".t-table").length).toBeGreaterThan(0);
    expect(queue.querySelectorAll("table.t-table__table, .t-table table").length).toBeGreaterThan(0);
  });

  it("按钮是 .t-button，且不是原生 button 直接写死样式", async () => {
    await mount();
    const approve = screen.getByTestId("btn-approve");
    expect(approve.className).toContain("t-button");
    const reject = screen.getByTestId("btn-reject");
    expect(reject.className).toContain("t-button");
  });

  it("AI 字段输入框是 TDesign Input（.t-input__inner）", async () => {
    await mount();
    const grid = screen.getByTestId("field-grid");
    expect(grid.querySelectorAll(".t-input").length).toBeGreaterThanOrEqual(5);
    expect(grid.querySelectorAll("input.t-input__inner").length).toBeGreaterThanOrEqual(5);
  });

  it("候选重复面板与置信度用的是 TDesign Tag（.t-tag）", async () => {
    await mount();
    const panel = screen.getByTestId("duplicate-panel");
    expect(panel.querySelectorAll(".t-tag").length).toBeGreaterThanOrEqual(4);
    expect(screen.getByTestId("confidence-capacity").className).toContain("t-tag");
  });

  it("可见范围是三档 TDesign Radio.Button", async () => {
    await mount();
    const group = screen.getByTestId("visibility-group");
    expect(group.querySelectorAll(".t-radio-button").length).toBe(3);
    expect(group.querySelectorAll("input[type=radio]").length).toBe(3);
  });

  it("驳回弹窗是 TDesign Dialog（.t-dialog）而不是自研遮罩", async () => {
    await mount();
    await userEvent.click(screen.getByTestId("btn-reject"));
    await waitFor(() => expect(document.querySelector(".t-dialog")).not.toBeNull());
    const dialog = document.querySelector(".t-dialog") as HTMLElement;
    expect(dialog.className).toContain("t-dialog");
    expect(dialog.querySelectorAll(".t-textarea").length).toBeGreaterThan(0);
  });
});

describe("原生控件被组件库替代（数量为 0）", () => {
  it("页面里没有原生 select", async () => {
    await mount();
    expect(document.querySelectorAll("select").length).toBe(0);
  });

  it("正文区没有手写的原生 table（表格只出现在 TDesign Table 内部）", async () => {
    await mount();
    const detail = screen.getByTestId("review-detail");
    expect(detail.querySelectorAll("table").length).toBe(0);
    expect(document.querySelectorAll("table").length).toBe(1);
  });

  it("所有按钮都带 t-button 类名，没有裸 button 顶替", async () => {
    await mount();
    const buttons = Array.from(document.querySelectorAll("button"));
    expect(buttons.length).toBeGreaterThan(0);
    const bare = buttons.filter(
      (button) => !button.className.includes("t-button") && !button.className.includes("t-radio-button"),
    );
    expect(bare.map((button) => button.outerHTML.slice(0, 80))).toEqual([]);
  });

  it("AI 字段用的是 TDesign Input 而非原生 input", async () => {
    await mount();
    const natives = Array.from(document.querySelectorAll("input")).filter(
      (input) => input.parentElement?.closest(".t-input") === null && input.type !== "radio",
    );
    expect(natives.length).toBe(0);
  });
});
