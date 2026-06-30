import type { LlmProvider } from "./provider";
import { createCursorProvider } from "./providers/cursor";
import { LlmProviderError, type CursorProviderConfig } from "./types";

export interface ProviderSelectionConfig {
  provider: string;
  cursorApiKey?: string;
  reviewModelId?: string;
}

const PROVIDERS: Record<string, (config: CursorProviderConfig) => LlmProvider> =
  {
    cursor: createCursorProvider,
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

  if (!config.cursorApiKey) {
    throw new Error("Missing required environment variable: CURSOR_API_KEY");
  }

  return providerFactory({
    apiKey: config.cursorApiKey,
    reviewModelId: config.reviewModelId,
  });
}
