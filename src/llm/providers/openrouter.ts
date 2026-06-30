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
  type OpenRouterProviderConfig,
} from "../types";

const DEFAULT_OPENROUTER_MODEL_ID = "openai/gpt-5.5";
const DEFAULT_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

export function createOpenRouterProvider(
  config: OpenRouterProviderConfig
): LlmProvider {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl ?? DEFAULT_OPENROUTER_BASE_URL,
  });

  return {
    id: "openrouter",
    async run(request: LlmTaskRequest): Promise<LlmTaskResponse> {
      if (request.runtime.kind !== "local") {
        throw new LlmProviderError({
          provider: "openrouter",
          code: "agent-run-failed",
          message:
            "OpenRouter provider currently supports local review runs only. Use Cursor for remediation.",
        });
      }

      return runOpenRouterResponse({
        client,
        kind: request.kind,
        modelId: config.modelId ?? DEFAULT_OPENROUTER_MODEL_ID,
        prompt: request.prompt,
      });
    },
  };
}

async function runOpenRouterResponse(options: {
  client: OpenAI;
  kind: LlmTaskRequest["kind"];
  modelId: string;
  prompt: string;
}): Promise<LlmTaskResponse> {
  try {
    const response = await options.client.chat.completions.create({
      model: options.modelId,
      messages: [{ role: "user", content: options.prompt }],
    });

    const text = extractChatCompletionText(response.choices[0]?.message?.content);

    if (!text) {
      throw new LlmProviderError({
        provider: "openrouter",
        code: "agent-run-failed",
        message: "OpenRouter returned an empty response.",
      });
    }

    return {
      kind: options.kind,
      status: "success",
      text,
      runId: response.id,
    };
  } catch (err) {
    throw normalizeOpenRouterError(err);
  }
}

function extractChatCompletionText(
  content: unknown
): string {
  if (typeof content === "string") {
    return content.trim();
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .filter((block): block is { type: string; text?: string } => {
      return (
        typeof block === "object" &&
        block !== null &&
        "type" in block &&
        (block as { type?: unknown }).type === "text" &&
        typeof (block as { text?: unknown }).text === "string"
      );
    })
    .map((block) => block.text)
    .join("")
    .trim();
}

function normalizeOpenRouterError(err: unknown): LlmProviderError {
  if (err instanceof LlmProviderError) {
    return err;
  }

  const retryable = isRetryableOpenRouterError(err);
  const message = err instanceof Error ? err.message : String(err);

  return new LlmProviderError({
    provider: "openrouter",
    code: "agent-run-failed",
    message,
    retryable,
    cause: err,
  });
}

function isRetryableOpenRouterError(err: unknown): boolean {
  return (
    err instanceof APIConnectionError ||
    err instanceof APIConnectionTimeoutError ||
    err instanceof RateLimitError ||
    err instanceof InternalServerError ||
    (err instanceof APIError && typeof err.status === "number" && err.status >= 500)
  );
}
