export type LlmProviderName = string;

export type LlmTaskKind = "review" | "remediation";

export interface LlmLocalRuntime {
  kind: "local";
  cwd: string;
}

export interface LlmCloudRepo {
  url: string;
  startingRef: string;
}

export interface LlmCloudRuntime {
  kind: "cloud";
  repos: LlmCloudRepo[];
  autoCreatePR: boolean;
  skipReviewerRequest: boolean;
}

export type LlmRuntime = LlmLocalRuntime | LlmCloudRuntime;

export interface LlmTaskRequest {
  kind: LlmTaskKind;
  prompt: string;
  runtime: LlmRuntime;
}

export interface LlmTaskResponse {
  kind: LlmTaskKind;
  status: "success" | "error";
  text: string;
  runId?: string;
  retryable?: boolean;
}

export interface CursorProviderConfig {
  apiKey: string;
  reviewModelId?: string;
}

export interface ClaudeProviderConfig {
  apiKey: string;
  modelId?: string;
  thinking?: ClaudeThinkingConfig;
}

export interface ClaudeThinkingConfig {
  type: "enabled" | "adaptive" | "disabled";
  budgetTokens?: number;
  display?: "summarized" | "omitted";
}

export interface OpenAIProviderConfig {
  apiKey: string;
  modelId?: string;
}

export interface OpenRouterProviderConfig {
  apiKey: string;
  modelId?: string;
  baseUrl?: string;
}

export type LlmProviderErrorCode =
  | "unsupported-provider"
  | "agent-create-failed"
  | "agent-run-failed";

export class LlmProviderError extends Error {
  readonly provider: LlmProviderName;
  readonly code: LlmProviderErrorCode;
  readonly retryable: boolean;

  constructor(options: {
    provider: LlmProviderName;
    code: LlmProviderErrorCode;
    message: string;
    retryable?: boolean;
    cause?: unknown;
  }) {
    super(options.message, options.cause ? { cause: options.cause } : undefined);
    this.name = "LlmProviderError";
    this.provider = options.provider;
    this.code = options.code;
    this.retryable = options.retryable ?? false;
  }
}
