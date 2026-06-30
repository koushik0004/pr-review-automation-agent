import { Agent, CursorAgentError } from "@cursor/sdk";
import type { ReviewComment } from "../types";

const REVIEW_PROMPT = (diffText: string) => `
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

export async function runReviewAgent(
  diffText: string,
  apiKey: string
): Promise<ReviewComment[]> {
  console.log("\n[Review Agent] Starting PR analysis...");

  const agent = await Agent.create({
    apiKey,
    model: { id: "claude-sonnet-4-6" },
    local: { cwd: process.cwd() },
  });

  try {
    const run = await agent.send(REVIEW_PROMPT(diffText));

    // Stream for progress indication; accumulate text as it arrives
    let fullText = "";
    if (run.supports("stream")) {
      for await (const event of run.stream()) {
        if (event.type === "assistant") {
          for (const block of event.message.content) {
            if (block.type === "text") {
              process.stdout.write(".");
              fullText += block.text;
            }
          }
        }
      }
      process.stdout.write("\n");
    }

    const result = await run.wait();

    if (result.status === "error") {
      throw new Error(`Review Agent run failed (run id: ${result.id})`);
    }

    // result.result holds the agent's final output text
    const responseText = fullText || result.result || "";
    return parseComments(responseText);
  } catch (err) {
    if (err instanceof CursorAgentError) {
      throw new Error(
        `Review Agent failed to start: ${err.message} (retryable: ${err.isRetryable})`
      );
    }
    throw err;
  } finally {
    await agent[Symbol.asyncDispose]();
  }
}

function parseComments(text: string): ReviewComment[] {
  // Extract JSON array from the response (may have surrounding text)
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.warn("[Review Agent] Could not find JSON array in response.");
    return [];
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item): item is ReviewComment =>
          typeof item.file === "string" &&
          typeof item.line === "number" &&
          typeof item.body === "string" &&
          ["error", "warning", "suggestion"].includes(item.severity)
      )
      .map((item) => ({
        file: item.file,
        line: item.line,
        severity: item.severity,
        body: item.body,
      }));
  } catch {
    console.warn("[Review Agent] Failed to parse JSON response.");
    return [];
  }
}
