"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLlmProvider = createLlmProvider;
const cursor_1 = require("./providers/cursor");
const types_1 = require("./types");
const PROVIDERS = {
    cursor: cursor_1.createCursorProvider,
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
    if (!config.cursorApiKey) {
        throw new Error("Missing required environment variable: CURSOR_API_KEY");
    }
    return providerFactory({
        apiKey: config.cursorApiKey,
        reviewModelId: config.reviewModelId,
    });
}
