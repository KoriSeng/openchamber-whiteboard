export interface CodeAnchor {
  filePath: string; // Project-relative path (e.g., "src/auth/token.ts")
  startLine: number;
  endLine?: number;
  symbol?: string; // Optional enclosing function/class name
}

export type NodeKind =
  | 'service'
  | 'component'
  | 'database'
  | 'actor'
  | 'function'
  | 'entity';

export type ChangeStatus = 'added' | 'modified' | 'deleted' | 'unchanged';

export interface DiagramNode {
  id: string;
  label: string;
  kind: NodeKind;
  summary: string; // Concise explanation shown on hover/select
  anchor?: CodeAnchor; // Clicking node jumps to this code location
  changeStatus?: ChangeStatus;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  order?: number; // Sequence numbering for request-flow/sequence diagrams
  anchor?: CodeAnchor;
}

export type DiagramType = 'architecture' | 'sequence' | 'er';

export interface DiagramSpec {
  id: string;
  title: string;
  type: DiagramType;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface SemanticHunkOverride {
  filePath: string;
  symbol: string;
  pseudocode: string; // Agent-generated readable gist for large modified functions
  importance: 'high' | 'medium' | 'low';
  collapsedByDefault?: boolean;
}

export interface DecisionEntry {
  id: string;
  title: string;
  rationale: string;
  alternativesConsidered?: string[];
  autonomy: 'agent-autonomous' | 'user-directed';
  anchors: CodeAnchor[];
}

export type ReviewMode = 'diff' | 'explain';

export type CalloutSeverity = 'info' | 'warning' | 'breaking' | 'security';

export interface ReviewCallout {
  id: string;
  severity: CalloutSeverity;
  title: string;
  body: string;
  anchor?: CodeAnchor;
}

export interface DiffLens {
  id: string;
  title: string;
  description?: string;
  filePaths: string[];
}

export interface ReviewFreshness {
  recordedHeadSha?: string;
  currentHeadSha?: string;
  isStale: boolean;
  commitsBehind: number;
}

export interface WhiteboardReview {
  id: string;
  projectDir: string;
  mode?: ReviewMode;
  baseRef: string; // e.g., "main" (empty string in explain mode)
  headRef: string; // e.g., "HEAD"
  headSha?: string;
  createdAt: string;
  updatedAt: string;
  summary: string;
  diagrams: DiagramSpec[];
  hunkOverrides: SemanticHunkOverride[];
  decisions: DecisionEntry[];
  lenses?: DiffLens[];
  callouts?: ReviewCallout[];
  parentReviewId?: string;
  stackOrder?: number;
  tags?: string[];
}

export type HunkCategory = 'logic' | 'test' | 'docs' | 'config' | 'generated';

export interface DiffHunkSymbol {
  symbol: string;
  kind: string;
  startLine: number;
  endLine: number;
  hunkStartLine: number;
  hunkEndLine: number;
  source: 'tree-sitter' | 'heuristic';
}

export interface ClassifiedFileDiff {
  filePath: string;
  status: 'added' | 'modified' | 'deleted' | 'renamed';
  category: HunkCategory;
  collapsedByDefault: boolean;
  additions: number;
  deletions: number;
  rawDiff: string;
  overrides: SemanticHunkOverride[];
  hunkSymbols?: DiffHunkSymbol[];
}

export interface WhiteboardReviewSummary {
  id: string;
  projectDir: string;
  mode?: ReviewMode;
  baseRef: string;
  headRef: string;
  summary: string;
  diagramCount: number;
  decisionCount: number;
  createdAt: string;
  updatedAt: string;
  parentReviewId?: string;
  stackOrder?: number;
  tags?: string[];
}

export interface WhiteboardProjectSummary {
  projectDir: string;
  name: string;
  reviewCount: number;
  latestUpdatedAt: string;
}

export interface FileSnippetLine {
  lineNumber: number;
  text: string;
}

export interface FileSnippetResponse {
  filePath: string;
  startLine: number;
  endLine: number;
  totalLines: number;
  lines: FileSnippetLine[];
}

export interface WorkspaceChangeStatus {
  baseRef: string;
  headRef: string;
  headSha?: string;
  totalFiles: number;
  logicFiles: number;
  totalAdditions: number;
  totalDeletions: number;
  hasFreshReview: boolean;
}
