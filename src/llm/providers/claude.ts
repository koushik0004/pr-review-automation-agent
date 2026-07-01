import Anthropic, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  InternalServerError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import type { ThinkingConfigParam } from "@anthropic-ai/sdk/resources/messages/messages";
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
        thinking: config.thinking,
      });
    },
  };
}

async function runClaudeMessage(options: {
  client: Anthropic;
  kind: LlmTaskRequest["kind"];
  modelId: string;
  prompt: string;
  thinking?: ClaudeProviderConfig["thinking"];
}): Promise<LlmTaskResponse> {
  const thinking = buildThinkingConfig(options.thinking);

  const stream = options.client.messages.stream({
    model: options.modelId,
    max_tokens: MAX_OUTPUT_TOKENS,
    ...(thinking ? { thinking } : {}),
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

function buildThinkingConfig(
  thinking: ClaudeProviderConfig["thinking"]
): ThinkingConfigParam | undefined {
  if (!thinking || thinking.type === "disabled") {
    return undefined;
  }

  if (thinking.type === "adaptive") {
    return thinking.display
      ? { type: "adaptive", display: thinking.display }
      : { type: "adaptive" };
  }

  const budgetTokens = thinking.budgetTokens ?? 4000;
  if (budgetTokens < 1024) {
    throw new LlmProviderError({
      provider: "claude",
      code: "agent-run-failed",
      message:
        "Claude thinking budget must be at least 1024 tokens when thinking is enabled.",
    });
  }
  if (budgetTokens >= MAX_OUTPUT_TOKENS) {
    throw new LlmProviderError({
      provider: "claude",
      code: "agent-run-failed",
      message:
        "Claude thinking budget must be lower than max output tokens (4096).",
    });
  }

  return thinking.display
    ? {
        type: "enabled",
        budget_tokens: budgetTokens,
        display: thinking.display,
      }
    : {
        type: "enabled",
        budget_tokens: budgetTokens,
      };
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
