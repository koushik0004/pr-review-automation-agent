"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runRemediationAgent = runRemediationAgent;
const types_1 = require("../llm/types");
const REMEDIATION_PROMPT = (comment, meta) => `
You are a code remediation agent. Your sole job is to fix exactly one specific issue 
and nothing else.

ISSUE TO FIX
------------
File:     ${comment.file}
Line:     ${comment.line}
Severity: ${comment.severity}
Issue:    ${comment.body}

INSTRUCTIONS
------------
1. Open the file at the path above.
2. Read and understand the surrounding context.
3. Apply the minimal change that resolves the issue. Do not refactor unrelated code.
4. If a linter or formatter config file exists in the repo (e.g. .eslintrc, .prettierrc, 
   checkstyle.xml), run the formatter on the changed file only after editing.
5. Stage only the changed file(s) with: git add <file>
6. Commit with this exact message:
   fix: ${comment.body.replace(/"/g, "'").substring(0, 72)}
7. Push to the current branch: git push

CONSTRAINTS
-----------
- Fix ONLY the reported issue. No other changes.
- Do NOT open a new pull request.
- Do NOT modify test files unless the issue is specifically in a test file.
- Do NOT change unrelated files.
- If you cannot confidently fix the issue without breaking something else, stop and 
  explain why rather than making a guess.
`.trim();
async function runRemediationAgent(comment, meta, provider, pat) {
    console.log(`\n[Remediation Agent] Fixing: ${comment.file}:${comment.line}`);
    console.log(`  Issue   : ${comment.body}`);
    console.log(`  Branch  : ${meta.sourceBranch}`);
    console.log(`  Repo    : ${meta.repoName}`);
    console.log(`  Running cloud agent (this may take a minute)...`);
    const startedAt = Date.now();
    try {
        const result = await provider.run({
            kind: "remediation",
            prompt: REMEDIATION_PROMPT(comment, meta),
            runtime: {
                kind: "cloud",
                repos: [
                    {
                        url: buildCloneUrl(meta, pat),
                        startingRef: meta.sourceBranch,
                    },
                ],
                autoCreatePR: false,
                skipReviewerRequest: true,
            },
        });
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        if (result.status === "error") {
            return {
                success: false,
                message: `Remediation run failed after ${elapsed}s (run id: ${result.runId ?? "unknown"}). Check Cursor dashboard for details.`,
            };
        }
        return {
            success: true,
            message: `Fix committed and pushed to '${meta.sourceBranch}' in ${elapsed}s.`,
        };
    }
    catch (err) {
        if (err instanceof types_1.LlmProviderError) {
            return {
                success: false,
                message: `Remediation Agent failed to start via ${err.provider}: ${err.message} (retryable: ${err.retryable})`,
            };
        }
        return {
            success: false,
            message: `Unexpected error: ${err instanceof Error ? err.message : String(err)}`,
        };
    }
}
function buildCloneUrl(meta, pat) {
    // PAT-authenticated HTTPS clone URL for Azure DevOps
    // Format: https://<PAT>@dev.azure.com/<org>/<project>/_git/<repo>
    const encodedPat = encodeURIComponent(pat);
    const encodedProject = encodeURIComponent(meta.project);
    const encodedRepo = encodeURIComponent(meta.repoName);
    return `https://${encodedPat}@dev.azure.com/${meta.org}/${encodedProject}/_git/${encodedRepo}`;
}
