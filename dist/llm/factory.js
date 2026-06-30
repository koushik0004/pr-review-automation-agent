"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLlmProvider = createLlmProvider;
const claude_1 = require("./providers/claude");
const cursor_1 = require("./providers/cursor");
const openai_1 = require("./providers/openai");
const types_1 = require("./types");
const PROVIDERS = {
    cursor: cursor_1.createCursorProvider,
    claude: claude_1.createClaudeProvider,
    openai: openai_1.createOpenAIProvider,
};
function createLlmProvider(config) {
    const providerFactory = PROVIDERS[config.provider];
    if (!providerFactory) {
        throw new types_1.LlmProviderError({
            provider: config.provider,
            code: "unsupported-provider",
            message: `Unsupported LLM provider: ${config.provider}`,
        });
    }
    if (config.provider === "cursor" && !config.cursorApiKey) {
        throw new Error("Missing required environment variable: CURSOR_API_KEY");
    }
    if (config.provider === "claude" && !config.claudeApiKey) {
        throw new Error("Missing required environment variable: CLAUDE_API_KEY or ANTHROPIC_API_KEY");
    }
    if (config.provider === "openai" && !config.openaiApiKey) {
        throw new Error("Missing required environment variable: OPENAI_API_KEY");
    }
    if (config.provider === "claude") {
        return providerFactory({
            apiKey: config.claudeApiKey,
            modelId: config.claudeModelId,
        });
    }
    if (config.provider === "openai") {
        return providerFactory({
            apiKey: config.openaiApiKey,
            modelId: config.openaiModelId,
        });
    }
    return providerFactory({
        apiKey: config.cursorApiKey,
        reviewModelId: config.reviewModelId,
    });
}
