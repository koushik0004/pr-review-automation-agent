"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runReviewAgent = runReviewAgent;
const types_1 = require("../llm/types");
const REVIEW_PROMPT = (diffText) => `
You are a senior software engineer performing a thorough code review. Analyse the following 
pull request diff and identify real, actionable issues only.

Focus on:
- Bugs and logic errors
- Security vulnerabilities (SQL injection, XSS, hardcoded secrets, improper auth)
- Unhandled errors or edge cases
- Performance problems (N+1 queries, unnecessary re-renders, missing indexes)
- Violated coding conventions clearly visible in the surrounding code
- Broken or missing null/undefined checks

Do NOT flag:
- Style preferences not backed by visible conventions
- Minor naming nit-picks
- Things that are already handled elsewhere in the file

OUTPUT FORMAT — respond with ONLY a valid JSON array, no markdown, no explanation:
[
  {
    "file": "<relative file path>",
    "line": <line number in the source file where the issue is>,
    "severity": "error" | "warning" | "suggestion",
    "body": "<concise, actionable description of the issue and how to fix it>"
  }
]

If there are no issues worth raising, return an empty array: []

=== PULL REQUEST DIFF ===
${diffText}
`.trim();
async function runReviewAgent(diffText, provider) {
    console.log("\n[Review Agent] Starting PR analysis...");
    try {
        const result = await provider.run({
            kind: "review",
            prompt: REVIEW_PROMPT(diffText),
            runtime: {
                kind: "local",
                cwd: process.cwd(),
            },
        });
        if (result.status === "error") {
            throw new Error(`Review Agent run failed (run id: ${result.runId ?? "unknown"})`);
        }
        return parseComments(result.text);
    }
    catch (err) {
        if (err instanceof types_1.LlmProviderError) {
            throw new Error(`Review Agent failed to start via ${err.provider}: ${err.message} (retryable: ${err.retryable})`);
        }
        throw err;
    }
}
function parseComments(text) {
    // Extract JSON array from the response (may have surrounding text)
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
        console.warn("[Review Agent] Could not find JSON array in response.");
        return [];
    }
    try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (!Array.isArray(parsed))
            return [];
        return parsed
            .filter((item) => typeof item.file === "string" &&
            typeof item.line === "number" &&
            typeof item.body === "string" &&
            ["error", "warning", "suggestion"].includes(item.severity))
            .map((item) => ({
            file: item.file,
            line: item.line,
            severity: item.severity,
            body: item.body,
        }));
    }
    catch {
        console.warn("[Review Agent] Failed to parse JSON response.");
        return [];
    }
}
