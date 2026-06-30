import OpenAI, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  InternalServerError,
  RateLimitError,
} from "openai";
import type { LlmProvider } from "../provider";
import {
  LlmProviderError,
  type LlmTaskRequest,
  type LlmTaskResponse,
  type OpenAIProviderConfig,
} from "../types";

const DEFAULT_OPENAI_MODEL_ID = "gpt-5.5";

export function createOpenAIProvider(
  config: OpenAIProviderConfig
): LlmProvider {
  const client = new OpenAI({
    apiKey: config.apiKey,
  });

  return {
    id: "openai",
    async run(request: LlmTaskRequest): Promise<LlmTaskResponse> {
      if (request.runtime.kind !== "local") {
        throw new LlmProviderError({
          provider: "openai",
          code: "agent-run-failed",
          message:
            "OpenAI provider currently supports local review runs only. Use Cursor for remediation.",
        });
      }

      return runOpenAIResponse({
        client,
        kind: request.kind,
        modelId: config.modelId ?? DEFAULT_OPENAI_MODEL_ID,
        prompt: request.prompt,
      });
    },
  };
}

async function runOpenAIResponse(options: {
  client: OpenAI;
  kind: LlmTaskRequest["kind"];
  modelId: string;
  prompt: string;
}): Promise<LlmTaskResponse> {
  try {
    const response = await options.client.responses.create({
      model: options.modelId,
      input: options.prompt,
    });

    return {
      kind: options.kind,
      status: "success",
      text: response.output_text.trim(),
      runId: response.id,
    };
  } catch (err) {
    throw normalizeOpenAIError(err);
  }
}

function normalizeOpenAIError(err: unknown): LlmProviderError {
  if (err instanceof LlmProviderError) {
    return err;
  }

  const retryable = isRetryableOpenAIError(err);
  const message = err instanceof Error ? err.message : String(err);

  return new LlmProviderError({
    provider: "openai",
    code: "agent-run-failed",
    message,
    retryable,
    cause: err,
  });
}

function isRetryableOpenAIError(err: unknown): boolean {
  return (
    err instanceof APIConnectionError ||
    err instanceof APIConnectionTimeoutError ||
    err instanceof RateLimitError ||
    err instanceof InternalServerError ||
    (err instanceof APIError && typeof err.status === "number" && err.status >= 500)
  );
}
