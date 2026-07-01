import type { LlmProvider } from "./provider";
import { createClaudeProvider } from "./providers/claude";
import { createCursorProvider } from "./providers/cursor";
import { createOpenAIProvider } from "./providers/openai";
import { createOpenRouterProvider } from "./providers/openrouter";
import {
  LlmProviderError,
  type ClaudeProviderConfig,
  type CursorProviderConfig,
  type OpenAIProviderConfig,
  type OpenRouterProviderConfig,
} from "./types";

export interface ProviderSelectionConfig {
  provider: string;
  cursorApiKey?: string;
  claudeApiKey?: string;
  openaiApiKey?: string;
  openrouterApiKey?: string;
  reviewModelId?: string;
  claudeModelId?: string;
  claudeThinking?: ClaudeProviderConfig["thinking"];
  openaiModelId?: string;
  openrouterModelId?: string;
  openrouterBaseUrl?: string;
}

const PROVIDERS: Record<
  string,
  (
    config:
      | CursorProviderConfig
      | ClaudeProviderConfig
      | OpenAIProviderConfig
      | OpenRouterProviderConfig
  ) => LlmProvider
> = {
  cursor: createCursorProvider,
  claude: createClaudeProvider,
  openai: createOpenAIProvider,
  openrouter: createOpenRouterProvider,
};

export function createLlmProvider(
  config: ProviderSelectionConfig
): LlmProvider {
  const provider = config.provider.trim().toLowerCase();
  const providerFactory = PROVIDERS[provider];

  if (!providerFactory) {
    throw new LlmProviderError({
      provider,
      code: "unsupported-provider",
      message: `Unsupported LLM provider: ${config.provider}`,
    });
  }

  if (provider === "cursor" && !config.cursorApiKey) {
    throw new Error("Missing required environment variable: CURSOR_API_KEY");
  }

  if (provider === "claude" && !config.claudeApiKey) {
    throw new Error(
      "Missing required environment variable: CLAUDE_API_KEY or ANTHROPIC_API_KEY"
    );
  }

  if (provider === "openai" && !config.openaiApiKey) {
    throw new Error("Missing required environment variable: OPENAI_API_KEY");
  }

  if (provider === "openrouter" && !config.openrouterApiKey) {
    throw new Error(
      "Missing required environment variable: OPENROUTER_API_KEY"
    );
  }

  if (provider === "claude") {
    return providerFactory({
      apiKey: config.claudeApiKey!,
      modelId: config.claudeModelId,
      thinking: config.claudeThinking,
    });
  }

  if (provider === "openai") {
    return providerFactory({
      apiKey: config.openaiApiKey!,
      modelId: config.openaiModelId,
    });
  }

  if (provider === "openrouter") {
    return providerFactory({
      apiKey: config.openrouterApiKey!,
      modelId: config.openrouterModelId,
      baseUrl: config.openrouterBaseUrl,
    });
  }

  return providerFactory({
    apiKey: config.cursorApiKey!,
    reviewModelId: config.reviewModelId,
  });
}
