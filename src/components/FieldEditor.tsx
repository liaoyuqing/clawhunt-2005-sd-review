import { Input, Tag, Tooltip } from "tdesign-react";
import type { AiField } from "../types";

export type FieldEditorProps = {
  fields: AiField[];
  edited: Record<string, string>;
  onChange: (key: string, value: string) => void;
};

/** 置信度低于 0.7 用警示色，提醒审核员重点复核。 */
export function confidenceTheme(confidence: number): "success" | "warning" | "danger" {
  if (confidence >= 0.85) return "success";
  if (confidence >= 0.7) return "warning";
  return "danger";
}

export function FieldEditor(props: FieldEditorProps) {
  return (
    <div className="field-grid" data-testid="field-grid">
      {props.fields.map((field) => {
        const value = props.edited[field.key] ?? field.value;
        return (
          <div className="field-row" key={field.key} data-testid={"field-row-" + field.key}>
            <div className="field-ai" data-testid={"ai-value-" + field.key}>
              <span className="field-label">{field.label}</span>
              <Tooltip content={"AI 抽取置信度 " + Math.round(field.confidence * 100) + "%"}>
                <Tag
                  theme={confidenceTheme(field.confidence)}
                  variant="light"
                  size="small"
                  data-testid={"confidence-" + field.key}
                >
                  {Math.round(field.confidence * 100)}%
                </Tag>
              </Tooltip>
              <span className="ai-text">{field.value}</span>
            </div>
            <div className="field-edit">
              <Input
                value={value}
                placeholder="审核后写入标签的最终值"
                data-testid={"edit-" + field.key}
                onChange={(next) => props.onChange(field.key, String(next))}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
