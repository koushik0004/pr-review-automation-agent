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
exports.createClaudeProvider = createClaudeProvider;
const sdk_1 = __importStar(require("@anthropic-ai/sdk"));
const types_1 = require("../types");
const DEFAULT_CLAUDE_MODEL_ID = "claude-sonnet-4-6";
const MAX_OUTPUT_TOKENS = 4096;
function createClaudeProvider(config) {
    const client = new sdk_1.default({
        apiKey: config.apiKey,
    });
    return {
        id: "claude",
        async run(request) {
            if (request.runtime.kind !== "local") {
                throw new types_1.LlmProviderError({
                    provider: "claude",
                    code: "agent-run-failed",
                    message: "Claude provider currently supports local review runs only. Use Cursor for remediation.",
                });
            }
            return runClaudeMessage({
                client,
                kind: request.kind,
                modelId: config.modelId ?? DEFAULT_CLAUDE_MODEL_ID,
                prompt: request.prompt,
                thinking: config.thinking,
            });
        },
    };
}
async function runClaudeMessage(options) {
    const thinking = buildThinkingConfig(options.thinking);
    const stream = options.client.messages.stream({
        model: options.modelId,
        max_tokens: MAX_OUTPUT_TOKENS,
        ...(thinking ? { thinking } : {}),
        messages: [{ role: "user", content: options.prompt }],
    });
    let sawStreamingText = false;
    stream.on("text", (textDelta) => {
        if (textDelta.trim()) {
            process.stdout.write(".");
            sawStreamingText = true;
        }
    });
    try {
        const message = await stream.finalMessage();
        if (sawStreamingText) {
            process.stdout.write("\n");
        }
        return {
            kind: options.kind,
            status: "success",
            text: extractText(message.content),
            runId: message.id,
        };
    }
    catch (err) {
        if (sawStreamingText) {
            process.stdout.write("\n");
        }
        throw normalizeClaudeError(err);
    }
}
function buildThinkingConfig(thinking) {
    if (!thinking || thinking.type === "disabled") {
        return undefined;
    }
    if (thinking.type === "adaptive") {
        return thinking.display
            ? { type: "adaptive", display: thinking.display }
            : { type: "adaptive" };
    }
    const budgetTokens = thinking.budgetTokens ?? 4000;
    if (budgetTokens < 1024) {
        throw new types_1.LlmProviderError({
            provider: "claude",
            code: "agent-run-failed",
            message: "Claude thinking budget must be at least 1024 tokens when thinking is enabled.",
        });
    }
    if (budgetTokens >= MAX_OUTPUT_TOKENS) {
        throw new types_1.LlmProviderError({
            provider: "claude",
            code: "agent-run-failed",
            message: "Claude thinking budget must be lower than max output tokens (4096).",
        });
    }
    return thinking.display
        ? {
            type: "enabled",
            budget_tokens: budgetTokens,
            display: thinking.display,
        }
        : {
            type: "enabled",
            budget_tokens: budgetTokens,
        };
}
function extractText(content) {
    return content
        .filter((block) => {
        return block.type === "text" && typeof block.text === "string";
    })
        .map((block) => block.text)
        .join("")
        .trim();
}
function normalizeClaudeError(err) {
    if (err instanceof types_1.LlmProviderError) {
        return err;
    }
    const retryable = isRetryableClaudeError(err);
    const message = err instanceof Error ? err.message : String(err);
    return new types_1.LlmProviderError({
        provider: "claude",
        code: "agent-run-failed",
        message,
        retryable,
        cause: err,
    });
}
function isRetryableClaudeError(err) {
    return (err instanceof sdk_1.APIConnectionError ||
        err instanceof sdk_1.APIConnectionTimeoutError ||
        err instanceof sdk_1.RateLimitError ||
        err instanceof sdk_1.InternalServerError ||
        (err instanceof sdk_1.APIError && typeof err.status === "number" && err.status >= 500));
}
