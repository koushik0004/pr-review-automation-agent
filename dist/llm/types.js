"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LlmProviderError = void 0;
class LlmProviderError extends Error {
    provider;
    code;
    retryable;
    constructor(options) {
        super(options.message, options.cause ? { cause: options.cause } : undefined);
        this.name = "LlmProviderError";
        this.provider = options.provider;
        this.code = options.code;
        this.retryable = options.retryable ?? false;
    }
}
exports.LlmProviderError = LlmProviderError;
