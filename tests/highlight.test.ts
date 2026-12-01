import { describe, expect, it } from "vitest";
import { FIELD_COLORS, highlightCoverage, splitHighlight, type HighlightSpan } from "../src/lib/highlight";

const SOURCE =
  "我们园区在城东科技园 3 号楼，可提供 80 人多功能会议厅，预算 3000 元每次起。";

describe("splitHighlight", () => {
  it("无命中的片段时整段原文作为普通文本返回", () => {
    const segments = splitHighlight(SOURCE, []);
    expect(segments).toEqual([{ text: SOURCE, key: null }]);
    expect(highlightCoverage(SOURCE, segments)).toBe(0);
  });

  it("单字段命中时切成 普通-命中-普通 三段且拼回等于原文", () => {
    const spans: HighlightSpan[] = [{ key: "capacity", text: "80 人" }];
    const segments = splitHighlight(SOURCE, spans);
    expect(segments).toHaveLength(3);
    expect(segments[1]).toEqual({ text: "80 人", key: "capacity" });
    expect(segments.map((segment) => segment.text).join("")).toBe(SOURCE);
  });

  it("多字段同时命中时按出现顺序排列且互不重叠", () => {
    const spans: HighlightSpan[] = [
      { key: "region", text: "城东科技园 3 号楼" },
      { key: "capacity", text: "80 人" },
      { key: "budget", text: "3000 元每次起" },
    ];
    const segments = splitHighlight(SOURCE, spans);
    const marked = segments.filter((segment) => segment.key !== null);
    expect(marked.map((segment) => segment.key)).toEqual(["region", "capacity", "budget"]);
    expect(marked.map((segment) => segment.text)).toEqual(["城东科技园 3 号楼", "80 人", "3000 元每次起"]);
    expect(segments.map((segment) => segment.text).join("")).toBe(SOURCE);
    for (let index = 1; index < segments.length; index += 1) {
      expect(segments[index]!.text.length).toBeGreaterThan(0);
    }
  });

  it("原文含正则元字符时按字面匹配，不抛异常", () => {
    const tricky = "预算 (含税) 12000 元/月，备注：a+b*c?d[e]f";
    const segments = splitHighlight(tricky, [{ key: "budget", text: "12000 元/月" }]);
    expect(segments.filter((segment) => segment.key === "budget")).toHaveLength(1);
    const paren = splitHighlight(tricky, [{ key: "region", text: "(含税)" }]);
    expect(paren.some((segment) => segment.key === "region")).toBe(true);
    const star = splitHighlight(tricky, [{ key: "category", text: "a+b*c?d[e]f" }]);
    expect(star.filter((segment) => segment.key === "category")).toHaveLength(1);
  });

  it("同一片段在原文重复出现时每处都高亮", () => {
    const repeated = "80 人会议室与 80 人路演厅均可用";
    const segments = splitHighlight(repeated, [{ key: "capacity", text: "80 人" }]);
    expect(segments.filter((segment) => segment.key === "capacity")).toHaveLength(2);
  });

  it("片段互相包含时先出现者保留，后出现者被判重叠而丢弃", () => {
    const nested = "路演厅 200 平以上";
    const segments = splitHighlight(nested, [
      { key: "region", text: "路演厅" },
      { key: "category", text: "路演厅 200 平" },
    ]);
    const marked = segments.filter((segment) => segment.key !== null);
    expect(marked).toHaveLength(1);
    expect(marked[0]!.text).toBe("路演厅");
  });

  it("空片段与空原文都不会产生空段落", () => {
    expect(splitHighlight("", [{ key: "title", text: "" }])).toEqual([]);
    const segments = splitHighlight(SOURCE, [{ key: "title", text: "" }]);
    expect(segments).toEqual([{ text: SOURCE, key: null }]);
  });

  it("五个字段各有一种颜色且色值互不相同", () => {
    const keys = ["title", "category", "budget", "capacity", "region"] as const;
    const colors = keys.map((key) => FIELD_COLORS[key]);
    expect(new Set(colors).size).toBe(5);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});
