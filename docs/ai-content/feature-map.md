# Feature Map

## PR Review Flow

- Accept a pull request URL and optional workflow flags.
- Fetch PR metadata and changed files from Azure DevOps.
- Build a compact diff document for the LLM.
- Ask the review agent for only structured JSON review comments.
- Post each comment as an Azure DevOps thread.

## Remediation Flow

- Prompt the user per comment unless a flag selects an automated decision.
- Spawn a remediation agent only for comments marked `fix`.
- Give the agent the exact comment, PR metadata, and repo clone URL.
- Let the agent commit and push directly to the source branch.
- Mark ADO threads as `Fixed` or `WontFix` after the decision.

## Diff and Comment Handling

- PR changes are limited to the latest iteration.
- File count is capped at 25.
- Unified diffs are generated with 4 lines of surrounding context.
- Diff payloads are truncated at 8,000 characters per file.
- Review comments are parsed from the first JSON array found in the model response.
- File path resolution tries exact matches first, then suffix matches.

## CLI and Modes

- `--review-only` posts comments and exits without remediation.
- `--fix-all` auto-remediates every issue.
- `--ignore-all` marks every thread as `WontFix`.
- `--fix <indices>` remediates only selected 1-based issues.
- Without flags, the app prompts interactively when stdin is a TTY.

## Error Handling

- Missing environment variables terminate early with a clear message.
- ADO metadata or iteration failures throw explicit errors.
- Cursor startup failures are wrapped and reported.
- Invalid or non-JSON review output is handled by returning no comments.
- Binary or inaccessible files are skipped in the diff builder.

## Test Setup

- No automated test framework is configured.
- Validation is currently build-first via `npm run build`.
- The README suggests dry-run validation against a known PR when possible.

