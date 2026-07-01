"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLlmProvider = createLlmProvider;
const claude_1 = require("./providers/claude");
const cursor_1 = require("./providers/cursor");
const openai_1 = require("./providers/openai");
const openrouter_1 = require("./providers/openrouter");
const types_1 = require("./types");
const PROVIDERS = {
    cursor: cursor_1.createCursorProvider,
    claude: claude_1.createClaudeProvider,
    openai: openai_1.createOpenAIProvider,
    openrouter: openrouter_1.createOpenRouterProvider,
};
function createLlmProvider(config) {
    const provider = config.provider.trim().toLowerCase();
    const providerFactory = PROVIDERS[provider];
    if (!providerFactory) {
        throw new types_1.LlmProviderError({
            provider,
            code: "unsupported-provider",
            message: `Unsupported LLM provider: ${config.provider}`,
        });
    }
    if (provider === "cursor" && !config.cursorApiKey) {
        throw new Error("Missing required environment variable: CURSOR_API_KEY");
    }
    if (provider === "claude" && !config.claudeApiKey) {
        throw new Error("Missing required environment variable: CLAUDE_API_KEY or ANTHROPIC_API_KEY");
    }
    if (provider === "openai" && !config.openaiApiKey) {
        throw new Error("Missing required environment variable: OPENAI_API_KEY");
    }
    if (provider === "openrouter" && !config.openrouterApiKey) {
        throw new Error("Missing required environment variable: OPENROUTER_API_KEY");
    }
    if (provider === "claude") {
        return providerFactory({
            apiKey: config.claudeApiKey,
            modelId: config.claudeModelId,
            thinking: config.claudeThinking,
        });
    }
    if (provider === "openai") {
        return providerFactory({
            apiKey: config.openaiApiKey,
            modelId: config.openaiModelId,
        });
    }
    if (provider === "openrouter") {
        return providerFactory({
            apiKey: config.openrouterApiKey,
            modelId: config.openrouterModelId,
            baseUrl: config.openrouterBaseUrl,
        });
    }
    return providerFactory({
        apiKey: config.cursorApiKey,
        reviewModelId: config.reviewModelId,
    });
}
