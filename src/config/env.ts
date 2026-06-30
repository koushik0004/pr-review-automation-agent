export interface AppConfig {
  provider: string;
  cursorApiKey?: string;
  claudeApiKey?: string;
  openaiApiKey?: string;
  openrouterApiKey?: string;
  azureDevOpsToken: string;
  reviewModelId?: string;
  claudeModelId?: string;
  openaiModelId?: string;
  openrouterModelId?: string;
  openrouterBaseUrl?: string;
}

export function loadAppConfig(): AppConfig {
  const provider = process.env.LLM_PROVIDER?.trim().toLowerCase() || "cursor";
  const cursorApiKey = process.env.CURSOR_API_KEY?.trim();
  const claudeApiKey =
    process.env.CLAUDE_API_KEY?.trim() ||
    process.env.ANTHROPIC_API_KEY?.trim();
  const openaiApiKey = process.env.OPENAI_API_KEY?.trim();
  const openrouterApiKey = process.env.OPENROUTER_API_KEY?.trim();
  const azureDevOpsToken = process.env.AZURE_DEVOPS_TOKEN?.trim();
  const reviewModelId = process.env.LLM_MODEL?.trim() || undefined;
  const claudeModelId = process.env.CLAUDE_MODEL?.trim() || undefined;
  const openaiModelId = process.env.OPENAI_MODEL?.trim() || undefined;
  const openrouterModelId = process.env.OPENROUTER_MODEL?.trim() || undefined;
  const openrouterBaseUrl = process.env.OPENROUTER_BASE_URL?.trim() || undefined;

  const missing: string[] = [];
  if (!azureDevOpsToken) missing.push("AZURE_DEVOPS_TOKEN");
  if (provider === "cursor" && !cursorApiKey) missing.push("CURSOR_API_KEY");
  if (provider === "claude" && !claudeApiKey) {
    missing.push("CLAUDE_API_KEY or ANTHROPIC_API_KEY");
  }
  if (provider === "openai" && !openaiApiKey) missing.push("OPENAI_API_KEY");
  if (provider === "openrouter" && !openrouterApiKey) {
    missing.push("OPENROUTER_API_KEY");
  }

  if (missing.length > 0) {
    console.error(
      `Missing required environment variables: ${missing.join(", ")}\n` +
        `Copy .env.example to .env and fill in the values.`
    );
    process.exit(1);
  }

  return {
    provider,
    cursorApiKey,
    claudeApiKey,
    openaiApiKey,
    openrouterApiKey,
    azureDevOpsToken: azureDevOpsToken!,
    reviewModelId,
    claudeModelId,
    openaiModelId,
    openrouterModelId,
    openrouterBaseUrl,
  };
}
