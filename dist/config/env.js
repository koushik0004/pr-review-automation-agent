"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadAppConfig = loadAppConfig;
function loadAppConfig() {
    const provider = process.env.LLM_PROVIDER?.trim() || "cursor";
    const cursorApiKey = process.env.CURSOR_API_KEY?.trim();
    const azureDevOpsToken = process.env.AZURE_DEVOPS_TOKEN?.trim();
    const reviewModelId = process.env.LLM_MODEL?.trim() || undefined;
    const missing = [];
    if (!azureDevOpsToken)
        missing.push("AZURE_DEVOPS_TOKEN");
    if (provider === "cursor" && !cursorApiKey)
        missing.push("CURSOR_API_KEY");
    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(", ")}\n` +
            `Copy .env.example to .env and fill in the values.`);
        process.exit(1);
    }
    return {
        provider,
        cursorApiKey,
        azureDevOpsToken: azureDevOpsToken,
        reviewModelId,
    };
}
