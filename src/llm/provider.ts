import type { LlmTaskRequest, LlmTaskResponse } from "./types";

export interface LlmProvider {
  readonly id: string;
  run(request: LlmTaskRequest): Promise<LlmTaskResponse>;
}
