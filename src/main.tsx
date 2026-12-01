import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "tdesign-react/es/style/index.css";
import "./styles.css";
import { createMockReviewApi } from "./api/reviewClient";
import { FIXED_NOW, REVIEW_FIXTURES } from "./mock";
import { ReviewWorkbench } from "./screens/ReviewWorkbench";

/**
 * 路由 /match/sd/review。接口层用 mock：createMockReviewApi 是唯一对接点，
 * 后端就绪后把它换成 fetch 实现即可，页面组件不改。
 */
const api = createMockReviewApi(REVIEW_FIXTURES, 0);
const container = document.getElementById("root");
if (!container) throw new Error("缺少挂载点 #root");

createRoot(container).render(
  <StrictMode>
    <ReviewWorkbench api={api} now={FIXED_NOW} />
  </StrictMode>,
);
