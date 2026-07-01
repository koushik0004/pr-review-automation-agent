import type { ClaudeThinkingConfig } from "../llm/types";

export interface AppConfig {
  provider: string;
  cursorApiKey?: string;
  claudeApiKey?: string;
  openaiApiKey?: string;
  openrouterApiKey?: string;
  azureDevOpsToken: string;
  reviewModelId?: string;
  claudeModelId?: string;
  claudeThinking?: ClaudeThinkingConfig;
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
  const claudeModelId =
    process.env.CLAUDE_MODEL?.trim() ||
    process.env.ANTHROPIC_MODEL?.trim() ||
    undefined;
  const claudeThinking = loadClaudeThinkingConfig();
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
    claudeThinking,
    openaiModelId,
    openrouterModelId,
    openrouterBaseUrl,
  };
}

function loadClaudeThinkingConfig(): ClaudeThinkingConfig | undefined {
  const typeRaw =
    process.env.CLAUDE_THINKING_TYPE?.trim() ||
    process.env.ANTHROPIC_THINKING_TYPE?.trim() ||
    undefined;
  const budgetRaw =
    process.env.CLAUDE_THINKING_BUDGET_TOKENS?.trim() ||
    process.env.ANTHROPIC_THINKING_BUDGET_TOKENS?.trim() ||
    undefined;
  const displayRaw =
    process.env.CLAUDE_THINKING_DISPLAY?.trim() ||
    process.env.ANTHROPIC_THINKING_DISPLAY?.trim() ||
    undefined;

  if (!typeRaw && !budgetRaw && !displayRaw) {
    return undefined;
  }

  const normalizedType = (typeRaw || (budgetRaw || displayRaw ? "enabled" : ""))
    .toLowerCase()
    .trim();

  if (
    normalizedType !== "enabled" &&
    normalizedType !== "adaptive" &&
    normalizedType !== "disabled"
  ) {
    console.error(
      "Invalid Claude thinking type. Use enabled, adaptive, or disabled."
    );
    process.exit(1);
  }

  if (normalizedType === "disabled") {
    return { type: "disabled" };
  }

  const config: ClaudeThinkingConfig = {
    type: normalizedType,
  };

  if (normalizedType === "enabled") {
    const budgetTokens = parsePositiveInteger(
      budgetRaw,
      "CLAUDE_THINKING_BUDGET_TOKENS or ANTHROPIC_THINKING_BUDGET_TOKENS"
    );

    config.budgetTokens = budgetTokens ?? 4000;
  }

  if (displayRaw) {
    const normalizedDisplay = displayRaw.toLowerCase().trim();
    if (normalizedDisplay !== "summarized" && normalizedDisplay !== "omitted") {
      console.error(
        "Invalid Claude thinking display. Use summarized or omitted."
      );
      process.exit(1);
    }

    config.display = normalizedDisplay;
  }

  return config;
}

function parsePositiveInteger(raw: string | undefined, label: string): number | undefined {
  if (!raw) {
    return undefined;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0 || String(parsed) !== raw) {
    console.error(`Invalid ${label}. Expected a positive integer.`);
    process.exit(1);
  }

  return parsed;
}
