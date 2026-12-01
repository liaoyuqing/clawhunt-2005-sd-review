import { Button, Tag } from "tdesign-react";
import { formatPercent } from "../lib/review";
import type { DuplicateCandidate } from "../types";

export type DuplicatePanelProps = {
  candidates: DuplicateCandidate[];
  onMerge: (candidate: DuplicateCandidate) => void;
  onMarkDistinct: (candidate: DuplicateCandidate) => void;
};

export function similarityTheme(similarity: number): "danger" | "warning" | "default" {
  if (similarity >= 0.85) return "danger";
  if (similarity >= 0.7) return "warning";
  return "default";
}

export function DuplicatePanel(props: DuplicatePanelProps) {
  return (
    <section className="dup-panel" data-testid="duplicate-panel">
      <header className="dup-head">
        <h3>候选重复</h3>
        <span className="dup-count" data-testid="dup-count">
          {props.candidates.length} 条
        </span>
      </header>
      {props.candidates.length === 0 ? (
        <p className="dup-empty" data-testid="dup-empty">
          未命中查重规则，可直接进入发布流程。
        </p>
      ) : (
        <ul className="dup-list">
          {props.candidates.map((candidate) => (
            <li className="dup-item" key={candidate.id} data-testid={"dup-" + candidate.id}>
              <div className="dup-item-main">
                <span className="dup-title">{candidate.title}</span>
                <Tag
                  theme={similarityTheme(candidate.similarity)}
                  variant="light"
                  size="small"
                  data-testid={"dup-similarity-" + candidate.id}
                >
                  {"相似度 " + formatPercent(candidate.similarity)}
                </Tag>
              </div>
              <div className="dup-rules" data-testid={"dup-rules-" + candidate.id}>
                命中规则：
                {candidate.rules.map((rule) => (
                  <Tag key={rule} size="small" variant="outline" className="rule-tag">
                    {rule}
                  </Tag>
                ))}
              </div>
              <div className="dup-actions">
                <Button
                  theme="primary"
                  variant="outline"
                  size="small"
                  data-testid={"merge-" + candidate.id}
                  onClick={() => props.onMerge(candidate)}
                >
                  合并到已有条目
                </Button>
                <Button
                  size="small"
                  variant="text"
                  data-testid={"distinct-" + candidate.id}
                  onClick={() => props.onMarkDistinct(candidate)}
                >
                  不是重复
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
