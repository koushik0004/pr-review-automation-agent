"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCursorProvider = createCursorProvider;
const sdk_1 = require("@cursor/sdk");
const types_1 = require("../types");
const DEFAULT_REVIEW_MODEL_ID = "claude-sonnet-4-6";
function createCursorProvider(config) {
    return {
        id: "cursor",
        async run(request) {
            if (request.runtime.kind === "local") {
                return runCursorAgent({
                    apiKey: config.apiKey,
                    modelId: config.reviewModelId ?? DEFAULT_REVIEW_MODEL_ID,
                    cwd: request.runtime.cwd,
                    prompt: request.prompt,
                    kind: request.kind,
                });
            }
            return runCursorAgent({
                apiKey: config.apiKey,
                cloud: request.runtime,
                prompt: request.prompt,
                kind: request.kind,
            });
        },
    };
}
async function runCursorAgent(options) {
    let agent;
    try {
        const createOptions = {
            apiKey: options.apiKey,
        };
        if (options.cloud) {
            createOptions.cloud = {
                repos: options.cloud.repos,
                autoCreatePR: options.cloud.autoCreatePR,
                skipReviewerRequest: options.cloud.skipReviewerRequest,
            };
        }
        else {
            createOptions.model = { id: options.modelId ?? DEFAULT_REVIEW_MODEL_ID };
            createOptions.local = { cwd: options.cwd ?? process.cwd() };
        }
        try {
            agent = await sdk_1.Agent.create(createOptions);
        }
        catch (err) {
            if (err instanceof sdk_1.CursorAgentError) {
                throw new types_1.LlmProviderError({
                    provider: "cursor",
                    code: "agent-create-failed",
                    message: err.message,
                    retryable: err.isRetryable,
                    cause: err,
                });
            }
            throw err;
        }
        try {
            const run = await agent.send(options.prompt);
            let streamedText = "";
            if (run.supports("stream")) {
                for await (const event of run.stream()) {
                    if (event.type !== "assistant") {
                        continue;
                    }
                    for (const block of event.message.content) {
                        if (block.type === "text") {
                            if (block.text.trim()) {
                                process.stdout.write(".");
                            }
                            streamedText += block.text;
                        }
                    }
                }
                process.stdout.write("\n");
            }
            const result = await run.wait();
            if (result.status === "error") {
                return {
                    kind: options.kind,
                    status: "error",
                    text: streamedText || result.result || "",
                    runId: result.id,
                };
            }
            return {
                kind: options.kind,
                status: "success",
                text: streamedText || result.result || "",
                runId: result.id,
            };
        }
        catch (err) {
            if (err instanceof sdk_1.CursorAgentError) {
                throw new types_1.LlmProviderError({
                    provider: "cursor",
                    code: "agent-run-failed",
                    message: err.message,
                    retryable: err.isRetryable,
                    cause: err,
                });
            }
            throw err;
        }
    }
    catch (err) {
        if (err instanceof types_1.LlmProviderError) {
            throw err;
        }
        throw new types_1.LlmProviderError({
            provider: "cursor",
            code: "agent-run-failed",
            message: err instanceof Error ? err.message : String(err),
            cause: err,
        });
    }
    finally {
        if (agent) {
            await agent[Symbol.asyncDispose]();
        }
    }
}
