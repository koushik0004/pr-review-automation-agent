"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOpenRouterProvider = createOpenRouterProvider;
const openai_1 = __importStar(require("openai"));
const types_1 = require("../types");
const DEFAULT_OPENROUTER_MODEL_ID = "openai/gpt-5.5";
const DEFAULT_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
function createOpenRouterProvider(config) {
    const client = new openai_1.default({
        apiKey: config.apiKey,
        baseURL: config.baseUrl ?? DEFAULT_OPENROUTER_BASE_URL,
    });
    return {
        id: "openrouter",
        async run(request) {
            if (request.runtime.kind !== "local") {
                throw new types_1.LlmProviderError({
                    provider: "openrouter",
                    code: "agent-run-failed",
                    message: "OpenRouter provider currently supports local review runs only. Use Cursor for remediation.",
                });
            }
            return runOpenRouterResponse({
                client,
                kind: request.kind,
                modelId: config.modelId ?? DEFAULT_OPENROUTER_MODEL_ID,
                prompt: request.prompt,
            });
        },
    };
}
async function runOpenRouterResponse(options) {
    try {
        const response = await options.client.chat.completions.create({
            model: options.modelId,
            messages: [{ role: "user", content: options.prompt }],
        });
        const text = extractChatCompletionText(response.choices[0]?.message?.content);
        if (!text) {
            throw new types_1.LlmProviderError({
                provider: "openrouter",
                code: "agent-run-failed",
                message: "OpenRouter returned an empty response.",
            });
        }
        return {
            kind: options.kind,
            status: "success",
            text,
            runId: response.id,
        };
    }
    catch (err) {
        throw normalizeOpenRouterError(err);
    }
}
function extractChatCompletionText(content) {
    if (typeof content === "string") {
        return content.trim();
    }
    if (!Array.isArray(content)) {
        return "";
    }
    return content
        .filter((block) => {
        return (typeof block === "object" &&
            block !== null &&
            "type" in block &&
            block.type === "text" &&
            typeof block.text === "string");
    })
        .map((block) => block.text)
        .join("")
        .trim();
}
function normalizeOpenRouterError(err) {
    if (err instanceof types_1.LlmProviderError) {
        return err;
    }
    const retryable = isRetryableOpenRouterError(err);
    const message = err instanceof Error ? err.message : String(err);
    return new types_1.LlmProviderError({
        provider: "openrouter",
        code: "agent-run-failed",
        message,
        retryable,
        cause: err,
    });
}
function isRetryableOpenRouterError(err) {
    return (err instanceof openai_1.APIConnectionError ||
        err instanceof openai_1.APIConnectionTimeoutError ||
        err instanceof openai_1.RateLimitError ||
        err instanceof openai_1.InternalServerError ||
        (err instanceof openai_1.APIError && typeof err.status === "number" && err.status >= 500));
}
