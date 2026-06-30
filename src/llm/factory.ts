import type { LlmProvider } from "./provider";
import { createCursorProvider } from "./providers/cursor";
import { createClaudeProvider } from "./providers/claude";
import {
  LlmProviderError,
  type ClaudeProviderConfig,
  type CursorProviderConfig,
} from "./types";

export interface ProviderSelectionConfig {
  provider: string;
  cursorApiKey?: string;
  claudeApiKey?: string;
  reviewModelId?: string;
  claudeModelId?: string;
}

const PROVIDERS: Record<
  string,
  (
    config: CursorProviderConfig | ClaudeProviderConfig
  ) => LlmProvider
> = {
  cursor: createCursorProvider,
  claude: createClaudeProvider,
};

export function createLlmProvider(
  config: ProviderSelectionConfig
): LlmProvider {
  const providerFactory = PROVIDERS[config.provider];

  if (!providerFactory) {
    throw new LlmProviderError({
      provider: config.provider,
      code: "unsupported-provider",
      message: `Unsupported LLM provider: ${config.provider}`,
    });
  }

  if (config.provider === "cursor" && !config.cursorApiKey) {
    throw new Error("Missing required environment variable: CURSOR_API_KEY");
  }

  if (config.provider === "claude" && !config.claudeApiKey) {
    throw new Error(
      "Missing required environment variable: CLAUDE_API_KEY or ANTHROPIC_API_KEY"
    );
  }

  if (config.provider === "claude") {
    return providerFactory({
      apiKey: config.claudeApiKey!,
      modelId: config.claudeModelId,
    });
  }

  return providerFactory({
    apiKey: config.cursorApiKey!,
    reviewModelId: config.reviewModelId,
  });
}
