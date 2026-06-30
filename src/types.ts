export interface ReviewComment {
  file: string;
  line: number;
  severity: "error" | "warning" | "suggestion";
  body: string;
  threadId?: number;
}

export interface PrMetadata {
  org: string;
  project: string;
  repoId: string;
  repoName: string;
  prId: number;
  title: string;
  description: string;
  sourceBranch: string;
  targetBranch: string;
  sourceCommitId: string;
  targetCommitId: string;
  cloneUrl: string;
}

export interface ChangedFile {
  path: string;
  changeType: "add" | "edit" | "delete" | "rename" | "other";
  /** Unified diff string (± lines with @@ hunk headers), not full file content */
  diff: string | null;
}

export type UserDecision = "fix" | "ignore";
