import type { FieldKey } from "../types";

/** 每个字段一种颜色，颜色值同时用于页面渲染与截图断言。 */
export const FIELD_COLORS: Record<FieldKey, string> = {
  title: "#0052d9",
  category: "#0594fa",
  budget: "#e37318",
  capacity: "#2ba471",
  region: "#834ec2",
};

export type HighlightSpan = { key: FieldKey; text: string };

export type Segment = { text: string; key: FieldKey | null };

/**
 * 把原始描述按「AI 依据片段」切成有序段。
 * 只用 indexOf 做字面定位，不构造正则，原始描述里出现 ()[]*+? 等字符也不会炸。
 * 命中区间若与已收录片段重叠，则丢弃后出现的那个，保证段落互不交叠。
 */
export function splitHighlight(source: string, spans: HighlightSpan[]): Segment[] {
  const hits: { start: number; end: number; key: FieldKey }[] = [];
  for (const span of spans) {
    if (!span.text) continue;
    let from = 0;
    for (;;) {
      const at = source.indexOf(span.text, from);
      if (at < 0) break;
      const end = at + span.text.length;
      const overlapped = hits.some((hit) => at < hit.end && end > hit.start);
      if (!overlapped) hits.push({ start: at, end, key: span.key });
      from = at + 1;
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const segments: Segment[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start > cursor) segments.push({ text: source.slice(cursor, hit.start), key: null });
    segments.push({ text: source.slice(hit.start, hit.end), key: hit.key });
    cursor = hit.end;
  }
  if (cursor < source.length) segments.push({ text: source.slice(cursor), key: null });
  return segments;
}

/** 高亮覆盖率：命中的字符数 / 原文长度，用于日志与断言，避免「渲染了但没命中」。 */
export function highlightCoverage(source: string, segments: Segment[]): number {
  if (source.length === 0) return 0;
  const covered = segments.reduce((sum, seg) => (seg.key ? sum + seg.text.length : sum), 0);
  return Math.round((covered / source.length) * 1000) / 1000;
}
