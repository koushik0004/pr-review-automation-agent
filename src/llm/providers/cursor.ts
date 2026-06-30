import { Agent, CursorAgentError } from "@cursor/sdk";
import type { LlmProvider } from "../provider";
import {
  LlmProviderError,
  type CursorProviderConfig,
  type LlmCloudRuntime,
  type LlmTaskRequest,
  type LlmTaskResponse,
} from "../types";

const DEFAULT_REVIEW_MODEL_ID = "claude-sonnet-4-6";

export function createCursorProvider(
  config: CursorProviderConfig
): LlmProvider {
  return {
    id: "cursor",
    async run(request: LlmTaskRequest): Promise<LlmTaskResponse> {
      if (request.runtime.kind === "local") {
        return runCursorAgent({
          apiKey: config.apiKey,
          modelId: config.reviewModelId ?? DEFAULT_REVIEW_MODEL_ID,
          cwd: request.runtime.cwd,
          prompt: request.prompt,
          kind: request.kind,
        });
      }

      return runCursorAgent({
        apiKey: config.apiKey,
        cloud: request.runtime,
        prompt: request.prompt,
        kind: request.kind,
      });
    },
  };
}

async function runCursorAgent(options: {
  apiKey: string;
  prompt: string;
  kind: LlmTaskRequest["kind"];
  cwd?: string;
  modelId?: string;
  cloud?: LlmCloudRuntime;
}): Promise<LlmTaskResponse> {
  let agent: Awaited<ReturnType<typeof Agent.create>> | undefined;

  try {
    const createOptions: any = {
      apiKey: options.apiKey,
    };

    if (options.cloud) {
      createOptions.cloud = {
        repos: options.cloud.repos,
        autoCreatePR: options.cloud.autoCreatePR,
        skipReviewerRequest: options.cloud.skipReviewerRequest,
      };
    } else {
      createOptions.model = { id: options.modelId ?? DEFAULT_REVIEW_MODEL_ID };
      createOptions.local = { cwd: options.cwd ?? process.cwd() };
    }

    try {
      agent = await Agent.create(createOptions);
    } catch (err) {
      if (err instanceof CursorAgentError) {
        throw new LlmProviderError({
          provider: "cursor",
          code: "agent-create-failed",
          message: err.message,
          retryable: err.isRetryable,
          cause: err,
        });
      }

      throw err;
    }

    try {
      const run = await agent.send(options.prompt);
      let streamedText = "";

      if (run.supports("stream")) {
        for await (const event of run.stream()) {
          if (event.type !== "assistant") {
            continue;
          }

          for (const block of event.message.content) {
            if (block.type === "text") {
              if (block.text.trim()) {
                process.stdout.write(".");
              }
              streamedText += block.text;
            }
          }
        }

        process.stdout.write("\n");
      }

      const result = await run.wait();

      if (result.status === "error") {
        return {
          kind: options.kind,
          status: "error",
          text: streamedText || result.result || "",
          runId: result.id,
        };
      }

      return {
        kind: options.kind,
        status: "success",
        text: streamedText || result.result || "",
        runId: result.id,
      };
    } catch (err) {
      if (err instanceof CursorAgentError) {
        throw new LlmProviderError({
          provider: "cursor",
          code: "agent-run-failed",
          message: err.message,
          retryable: err.isRetryable,
          cause: err,
        });
      }

      throw err;
    }
  } catch (err) {
    if (err instanceof LlmProviderError) {
      throw err;
    }

    throw new LlmProviderError({
      provider: "cursor",
      code: "agent-run-failed",
      message: err instanceof Error ? err.message : String(err),
      cause: err,
    });
  } finally {
    if (agent) {
      await agent[Symbol.asyncDispose]();
    }
  }
}
