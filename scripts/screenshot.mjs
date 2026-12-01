#!/usr/bin/env node
/**
 * 用真实 Chromium 打开构建产物，产出 3 张截图 + 一份机读断言。
 * 不走本地端口：页面挂在虚拟主机名 app.local 上，所有请求由 page.route 直接回本地文件，
 * 因此脚本里没有本机地址，截图也不依赖任何常驻服务。
 */
import { chromium } from "playwright-core";
import { homedir } from "node:os";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist");
const OUT = join(ROOT, "docs", "screenshots");
const CHECKS = join(ROOT, "docs", "checks");
const ORIGIN = "http://app.local";
const ROUTE = "/match/sd/review";

const CANDIDATES = [
  process.env.CLAWHUNT_CHROMIUM,
  join(homedir(), "AppData", "Local", "ms-playwright", "chromium-1255", "chrome-win64", "chrome.exe"),
  join(homedir(), "AppData", "Local", "ms-playwright", "chromium-1248", "chrome-win64", "chrome.exe"),
];
const EXE = CANDIDATES.find((item) => item && existsSync(item));

if (!EXE) {
  console.error("未找到 Chromium：请设置 CLAWHUNT_CHROMIUM 指向 chrome.exe");
  process.exit(2);
}
if (!existsSync(join(DIST, "index.html"))) {
  console.error("缺少 dist/index.html：请先执行 npm run build");
  process.exit(2);
}

mkdirSync(OUT, { recursive: true });
mkdirSync(CHECKS, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".png": "image/png",
};

const checks = [];
function record(check, value) {
  checks.push({ check, value });
  console.log(check + "=" + JSON.stringify(value));
}

const browser = await chromium.launch({ executablePath: EXE, headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  locale: "zh-CN",
  timezoneId: "Asia/Shanghai",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

const DIST_ROOT = resolve(DIST);

// 只允许读 dist/ 之内的文件：normalize 之后仍可能带 ".."，必须再按解析后的绝对路径做前缀判断，
// 否则 /../../secret.html 会被 join 出 dist 之外。越界请求一律回 index.html（SPA 路由），不报错也不泄露。
function resolveRequested(pathname) {
  const requested = normalize(decodeURIComponent(pathname)).replace(/^[\\/]+/, "");
  const candidate = resolve(DIST_ROOT, requested);
  if (candidate !== DIST_ROOT && !candidate.startsWith(DIST_ROOT + sep)) return join(DIST_ROOT, "index.html");
  if (!requested || !existsSync(candidate) || statSync(candidate).isDirectory()) return join(DIST_ROOT, "index.html");
  return candidate;
}

await page.route(ORIGIN + "/**", async (route) => {
  const url = new URL(route.request().url());
  const file = resolveRequested(url.pathname);
  await route.fulfill({
    status: 200,
    contentType: MIME[extname(file)] ?? "application/octet-stream",
    body: readFileSync(file),
  });
});

await page.goto(ORIGIN + ROUTE, { waitUntil: "networkidle" });
await page.waitForSelector('[data-testid="review-workbench"]');

// ---------- 画面一：待审核列表 ----------
record("queue_rows", await page.locator(".queue-row").count());
record("queue_total_text", (await page.textContent('[data-testid="queue-total"]')).replace(/\s+/g, " ").trim());
record("stat_overdue_text", (await page.textContent('[data-testid="stat-overdue"]')).trim());
record("queue_is_tdesign_table", (await page.locator('[data-testid="review-queue"] .t-table').count()) === 1);
record("queue_has_native_select", (await page.locator("select").count()) > 0);
await page.screenshot({ path: join(OUT, "01-queue-overdue.png"), fullPage: true });

// 超时行必须是红字；用 getComputedStyle 实测，而不是只看 class
const overdueStyle = await page.evaluate(() => {
  const node = document.querySelector('[data-testid="queue-sla-sub-1001"]');
  if (!node) return null;
  return { color: getComputedStyle(node).color, overdue: node.getAttribute("data-overdue"), text: node.textContent.trim() };
});
record("overdue_row_style", overdueStyle);
record("overdue_row_color_is_red", overdueStyle !== null && overdueStyle.color === "rgb(227, 77, 89)");

// 反向对照：未超时行不能是红色
const normalStyle = await page.evaluate(() => {
  const node = document.querySelector('[data-testid="queue-sla-sub-1003"]');
  if (!node) return null;
  return { color: getComputedStyle(node).color, overdue: node.getAttribute("data-overdue"), text: node.textContent.trim() };
});
record("normal_row_style", normalStyle);
record("normal_row_color_is_not_red", normalStyle !== null && normalStyle.color !== "rgb(227, 77, 89)");

// ---------- 画面二：详情高亮 + 字段并排 + 可见范围 ----------
await page.click('[data-testid="queue-title-sub-1001"]');
await page.waitForSelector('[data-testid="raw-text"]');
const marks = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[data-testid="raw-text"] mark.field-mark')).map((node) => ({
    field: node.getAttribute("data-field"),
    text: node.textContent,
    color: getComputedStyle(node).color,
    background: getComputedStyle(node).backgroundColor,
  })),
);
record("highlight_marks", marks);
record("highlight_field_count", new Set(marks.map((mark) => mark.field)).size);
record("highlight_color_distinct", new Set(marks.map((mark) => mark.color)).size);
record("field_rows", await page.locator(".field-row").count());
record("field_inputs_are_tdesign", (await page.locator('[data-testid="review-detail"] input.t-input__inner').count()) >= 5);
record("visibility_buttons", await page.locator('[data-testid="visibility-group"] .t-radio-button').count());
await page.screenshot({ path: join(OUT, "02-detail-highlight.png"), fullPage: true });

// ---------- 画面三：候选重复面板 ----------
const dupPanel = page.locator('[data-testid="duplicate-panel"]');
await dupPanel.scrollIntoViewIfNeeded();
record("dup_items", await page.locator(".dup-item").count());
record("dup_first_similarity", (await page.textContent('[data-testid="dup-similarity-sub-0980"]')).trim());
record("dup_first_rules", (await page.textContent('[data-testid="dup-rules-sub-0980"]')).replace(/\s+/g, " ").trim());
record("dup_first_titles", await page.evaluate(() =>
  Array.from(document.querySelectorAll(".dup-item .dup-title")).map((node) => node.textContent),
));
record("dup_actions", await page.evaluate(() =>
  Array.from(document.querySelectorAll(".dup-actions button")).map((node) => node.textContent.trim()),
));
await dupPanel.screenshot({ path: join(OUT, "03-duplicate-panel.png") });

record("console_errors", errors);

const files = ["01-queue-overdue.png", "02-detail-highlight.png", "03-duplicate-panel.png"].map((name) => ({
  file: name,
  bytes: statSync(join(OUT, name)).size,
}));
record("screenshots", files);

writeFileSync(
  join(CHECKS, "browser-checks.json"),
  JSON.stringify(
    {
      origin: ORIGIN,
      route: ROUTE,
      viewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
      browser: EXE.split(/[\\/]/).slice(-3).join("/"),
      checks,
      errors,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

await browser.close();
if (errors.length > 0) {
  console.error("页面有 " + errors.length + " 条控制台错误");
  process.exit(1);
}
console.log("screenshots written to docs/screenshots");
