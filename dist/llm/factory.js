"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLlmProvider = createLlmProvider;
const cursor_1 = require("./providers/cursor");
const claude_1 = require("./providers/claude");
const types_1 = require("./types");
const PROVIDERS = {
    cursor: cursor_1.createCursorProvider,
    claude: claude_1.createClaudeProvider,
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
    if (config.provider === "claude") {
        return providerFactory({
            apiKey: config.claudeApiKey,
            modelId: config.claudeModelId,
        });
    }
    return providerFactory({
        apiKey: config.cursorApiKey,
        reviewModelId: config.reviewModelId,
    });
}
