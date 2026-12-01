export type SubmissionKind = "supply" | "demand";

export type FieldKey = "title" | "category" | "budget" | "capacity" | "region";

export type AiField = {
  key: FieldKey;
  label: string;
  value: string;
  /** 该字段在原始描述里的依据片段，逐字取自 rawText，用于高亮定位。 */
  evidence: string;
  confidence: number;
};

export type DuplicateCandidate = {
  id: string;
  title: string;
  similarity: number;
  rules: string[];
};

export type VisibilityScope = "org_only" | "platform" | "invited";

export type ReviewSubmission = {
  id: string;
  orgId: string;
  siteId: string;
  kind: SubmissionKind;
  title: string;
  orgName: string;
  submittedAt: string;
  rawText: string;
  fields: AiField[];
  duplicates: DuplicateCandidate[];
  visibility: VisibilityScope;
  status: "pending" | "approved" | "rejected" | "revision";
};
