import type { FieldKey } from "../types";
import { FIELD_COLORS, splitHighlight, type HighlightSpan } from "../lib/highlight";

export type HighlightTextProps = {
  source: string;
  spans: HighlightSpan[];
};

/** 把原始描述渲染成带底色的片段；每种字段一个色值，键名挂 data-field 便于断言。 */
export function HighlightText(props: HighlightTextProps) {
  const segments = splitHighlight(props.source, props.spans);
  return (
    <p className="raw-text" data-testid="raw-text">
      {segments.map((segment, index) => {
        if (segment.key === null) {
          return <span key={"plain-" + index}>{segment.text}</span>;
        }
        const key: FieldKey = segment.key;
        return (
          <mark
            key={"mark-" + index}
            className="field-mark"
            data-field={key}
            title={"AI 依据 · " + key}
            style={{ backgroundColor: FIELD_COLORS[key] + "26", color: FIELD_COLORS[key], borderBottomColor: FIELD_COLORS[key] }}
          >
            {segment.text}
          </mark>
        );
      })}
    </p>
  );
}
