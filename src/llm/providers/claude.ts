import Anthropic, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  InternalServerError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import type { LlmProvider } from "../provider";
import {
  LlmProviderError,
  type ClaudeProviderConfig,
  type LlmTaskRequest,
  type LlmTaskResponse,
} from "../types";

const DEFAULT_CLAUDE_MODEL_ID = "claude-sonnet-4-6";
const MAX_OUTPUT_TOKENS = 4096;

export function createClaudeProvider(
  config: ClaudeProviderConfig
): LlmProvider {
  const client = new Anthropic({
    apiKey: config.apiKey,
  });

  return {
    id: "claude",
    async run(request: LlmTaskRequest): Promise<LlmTaskResponse> {
      if (request.runtime.kind !== "local") {
        throw new LlmProviderError({
          provider: "claude",
          code: "agent-run-failed",
          message:
            "Claude provider currently supports local review runs only. Use Cursor for remediation.",
        });
      }

      return runClaudeMessage({
        client,
        kind: request.kind,
        modelId: config.modelId ?? DEFAULT_CLAUDE_MODEL_ID,
        prompt: request.prompt,
      });
    },
  };
}

async function runClaudeMessage(options: {
  client: Anthropic;
  kind: LlmTaskRequest["kind"];
  modelId: string;
  prompt: string;
}): Promise<LlmTaskResponse> {
  const stream = options.client.messages.stream({
    model: options.modelId,
    max_tokens: MAX_OUTPUT_TOKENS,
    messages: [{ role: "user", content: options.prompt }],
  });

  let sawStreamingText = false;

  stream.on("text", (textDelta) => {
    if (textDelta.trim()) {
      process.stdout.write(".");
      sawStreamingText = true;
    }
  });

  try {
    const message = await stream.finalMessage();
    if (sawStreamingText) {
      process.stdout.write("\n");
    }

    return {
      kind: options.kind,
      status: "success",
      text: extractText(message.content),
      runId: message.id,
    };
  } catch (err) {
    if (sawStreamingText) {
      process.stdout.write("\n");
    }

    throw normalizeClaudeError(err);
  }
}

function extractText(content: Array<{ type: string; text?: string }>): string {
  return content
    .filter((block): block is { type: "text"; text: string } => {
      return block.type === "text" && typeof block.text === "string";
    })
    .map((block) => block.text)
    .join("")
    .trim();
}

function normalizeClaudeError(err: unknown): LlmProviderError {
  if (err instanceof LlmProviderError) {
    return err;
  }

  const retryable = isRetryableClaudeError(err);
  const message = err instanceof Error ? err.message : String(err);

  return new LlmProviderError({
    provider: "claude",
    code: "agent-run-failed",
    message,
    retryable,
    cause: err,
  });
}

function isRetryableClaudeError(err: unknown): boolean {
  return (
    err instanceof APIConnectionError ||
    err instanceof APIConnectionTimeoutError ||
    err instanceof RateLimitError ||
    err instanceof InternalServerError ||
    (err instanceof APIError && typeof err.status === "number" && err.status >= 500)
  );
}
