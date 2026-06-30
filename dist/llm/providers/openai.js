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
exports.createOpenAIProvider = createOpenAIProvider;
const openai_1 = __importStar(require("openai"));
const types_1 = require("../types");
const DEFAULT_OPENAI_MODEL_ID = "gpt-5.5";
function createOpenAIProvider(config) {
    const client = new openai_1.default({
        apiKey: config.apiKey,
    });
    return {
        id: "openai",
        async run(request) {
            if (request.runtime.kind !== "local") {
                throw new types_1.LlmProviderError({
                    provider: "openai",
                    code: "agent-run-failed",
                    message: "OpenAI provider currently supports local review runs only. Use Cursor for remediation.",
                });
            }
            return runOpenAIResponse({
                client,
                kind: request.kind,
                modelId: config.modelId ?? DEFAULT_OPENAI_MODEL_ID,
                prompt: request.prompt,
            });
        },
    };
}
async function runOpenAIResponse(options) {
    try {
        const response = await options.client.responses.create({
            model: options.modelId,
            input: options.prompt,
        });
        return {
            kind: options.kind,
            status: "success",
            text: response.output_text.trim(),
            runId: response.id,
        };
    }
    catch (err) {
        throw normalizeOpenAIError(err);
    }
}
function normalizeOpenAIError(err) {
    if (err instanceof types_1.LlmProviderError) {
        return err;
    }
    const retryable = isRetryableOpenAIError(err);
    const message = err instanceof Error ? err.message : String(err);
    return new types_1.LlmProviderError({
        provider: "openai",
        code: "agent-run-failed",
        message,
        retryable,
        cause: err,
    });
}
function isRetryableOpenAIError(err) {
    return (err instanceof openai_1.APIConnectionError ||
        err instanceof openai_1.APIConnectionTimeoutError ||
        err instanceof openai_1.RateLimitError ||
        err instanceof openai_1.InternalServerError ||
        (err instanceof openai_1.APIError && typeof err.status === "number" && err.status >= 500));
}
