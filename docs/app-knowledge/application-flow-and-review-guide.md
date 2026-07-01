# Application Overview

`pr-review-agent` is a TypeScript CLI that reviews Azure DevOps pull requests and can optionally remediate findings by launching a follow-up agent run.

Main behavior:
- Reads a PR URL from the command line.
- Fetches PR metadata and changed-file diffs from Azure DevOps.
- Sends the diff to a configured LLM provider for review.
- Parses structured review comments from the model response.
- Posts those comments back to the PR as inline Azure DevOps threads.
- Lets the user choose `Fix It` or `Ignore` per comment.
- If fixing is chosen, launches a remediation agent run that clones the source branch in a Cursor cloud runtime, applies a minimal fix, commits, and pushes.

Main technologies:
- TypeScript
- `ts-node` for direct execution
- `azure-devops-node-api` for PR metadata and thread updates
- `diff` for unified patch generation
- `dotenv` for environment loading
- LLM providers behind `src/llm/`:
  - Cursor via `@cursor/sdk`
  - Claude via `@anthropic-ai/sdk`
  - OpenAI via `openai`
  - OpenRouter via the OpenAI-compatible `openai` client

Main entry points:
- `src/orchestrator.ts` is the CLI entry point and control loop.
- `src/agents/review-agent.ts` runs the diff review prompt and parses JSON comments.
- `src/agents/remediation-agent.ts` runs the one-issue fix prompt in cloud mode.

Important folders:
- `src/` application code
- `src/ado/` Azure DevOps integration
- `src/agents/` review and remediation flows
- `src/config/` environment and provider selection
- `src/llm/` provider abstraction and provider adapters
- `test/` provider integration checks
- `docs/` repo notes and prompt-driven documentation

Gap:
- This is not a browser app, so there is no front-end UI layer, UI state store, or HTTP API layer in the usual web-app sense. The terminal, Azure DevOps PR threads, and provider runtime are the visible interaction points.

# Whole Application Flow

1. A user runs the CLI with a PR URL, for example `npm start -- --pr <ado-pr-url>`.
2. `src/orchestrator.ts` parses CLI flags such as `--review-only`, `--fix-all`, `--ignore-all`, and `--fix`.
3. `src/config/env.ts` loads runtime configuration from environment variables and validates the required API keys.
4. `src/llm/factory.ts` creates the selected LLM provider from `LLM_PROVIDER`.
5. `src/ado/client.ts` parses the PR URL, authenticates with the Azure DevOps PAT, and loads PR metadata.
6. `src/ado/client.ts` fetches the latest iteration changes and builds per-file unified diffs.
7. `src/agents/review-agent.ts` sends the full diff text to the selected provider with a review prompt.
8. The provider adapter in `src/llm/providers/` executes the request in either local mode or, for Cursor remediation, cloud mode.
9. The review agent parses the returned text as a JSON array of review comments.
10. `src/orchestrator.ts` posts each comment back to Azure DevOps as an inline review thread.
11. If `--review-only` is set, the app stops after posting threads.
12. Otherwise, the CLI prompts the user for each comment:
    - `Fix It` launches `src/agents/remediation-agent.ts`.
    - `Ignore` marks the thread as `Won't Fix`.
13. The remediation agent sends a one-issue prompt to the provider with a cloud runtime that points at the PR source branch.
14. The Cursor cloud agent clones the repo, applies the minimal fix, commits, and pushes back to the same branch.
15. On success, `src/ado/client.ts` updates the thread status to `Fixed`.
16. On ignore, `src/ado/client.ts` updates the thread status to `Won't Fix`.
17. Errors are surfaced as console output and usually stop the run immediately when they occur in config, PR parsing, provider creation, or ADO fetch/post operations.

How the prompt’s layers map to this repo:
- User action: running the CLI with a PR URL and responding to prompts in the terminal.
- UI layer: `readline` prompts and console output in `src/orchestrator.ts`.
- State/handler layer: the decision loop in `src/orchestrator.ts`.
- API/service layer: `src/ado/client.ts` and the provider factory in `src/llm/factory.ts`.
- Backend/provider interaction: Azure DevOps API calls plus provider adapter calls in `src/llm/providers/*`.
- Response handling: JSON parsing in `src/agents/review-agent.ts`, run-result handling in both agents, and thread status updates in `src/ado/client.ts`.
- UI update: terminal logs plus Azure DevOps review thread creation/status changes.
- Error handling: environment validation, PR URL parsing, provider errors, JSON parse failures, and ADO API failures.

# Mermaid Flowchart

```mermaid
flowchart TD
  A[User runs CLI with --pr URL] --> B[src/orchestrator.ts]
  B --> C[Parse flags and PR URL]
  C --> D[src/config/env.ts]
  D --> E[src/llm/factory.ts]
  C --> F[src/ado/client.ts init]
  F --> G[Fetch PR metadata]
  G --> H[Fetch changed files and build diffs]
  H --> I[src/agents/review-agent.ts]
  I --> J[Selected LLM provider]
  J --> K[Parse JSON review comments]
  K --> L[Post Azure DevOps review threads]
  L --> M{--review-only?}
  M -- Yes --> N[Exit after posting threads]
  M -- No --> O[Prompt Fix It or Ignore per comment]
  O --> P{Decision}
  P -- Ignore --> Q[Mark thread Won't Fix]
  P -- Fix It --> R[src/agents/remediation-agent.ts]
  R --> S[Cursor cloud runtime]
  S --> T[Clone repo, edit file, commit, push]
  T --> U[Mark thread Fixed]
  Q --> V[Next comment]
  U --> V
  V --> W{More comments?}
  W -- Yes --> O
  W -- No --> X[Summary output]

  D -. env missing / invalid .-> E1[Exit with config error]
  F -. invalid PR URL / ADO failure .-> E2[Exit with ADO error]
  I -. invalid model output .-> E3[Empty or malformed review comments]
  R -. provider failure .-> E4[Thread stays Active and error is logged]
```

# Important Files and Layer Mapping

| Layer | File / Folder | Responsibility | When to Update |
|---|---|---|---|
| Entry / Orchestration | `src/orchestrator.ts` | CLI parsing, control flow, review/post/fix loop, decision prompts, summary output | Update when the user flow, flags, or overall execution order changes |
| Azure DevOps service | `src/ado/client.ts` | PR URL parsing, PR metadata lookup, changed-file discovery, diff building, thread creation, thread resolution | Update when ADO APIs, diff strategy, or thread status behavior changes |
| Environment / config | `src/config/env.ts` | Load and validate environment variables, provider selection, Claude thinking config | Update when supported env vars or validation rules change |
| Provider factory | `src/llm/factory.ts` | Map `LLM_PROVIDER` to the correct adapter and config shape | Update when adding/removing providers or changing provider config wiring |
| Provider contract | `src/llm/provider.ts` | Shared provider interface | Update when the provider API shape changes |
| Normalized LLM types | `src/llm/types.ts` | Shared request, response, runtime, and error types | Update when provider runtime or response semantics change |
| Cursor adapter | `src/llm/providers/cursor.ts` | Cursor SDK integration for local review and cloud remediation runs | Update when Cursor runtime options or SDK behavior changes |
| Claude adapter | `src/llm/providers/claude.ts` | Anthropic SDK integration for local review runs | Update when Claude request shape, thinking config, or error mapping changes |
| OpenAI adapter | `src/llm/providers/openai.ts` | OpenAI SDK integration for local review runs | Update when OpenAI request shape or error mapping changes |
| OpenRouter adapter | `src/llm/providers/openrouter.ts` | OpenRouter integration via the OpenAI client | Update when OpenRouter base URL, response parsing, or error mapping changes |
| Review agent | `src/agents/review-agent.ts` | Review prompt, provider invocation, JSON comment parsing | Update when the review rubric or output schema changes |
| Remediation agent | `src/agents/remediation-agent.ts` | One-issue fix prompt, cloud runtime setup, commit/push flow | Update when remediation instructions or cloud repo handling changes |
| Shared domain types | `src/types.ts` | Review comment, PR metadata, and changed-file interfaces | Update when the shape of comments or diff metadata changes |
| Runtime scripts | `package.json` | Start/build/test commands and dependency wiring | Update when scripts, dependencies, or runtime entry points change |
| Repo documentation | `README.md`, `docs/ai-content/*.md` | Human-facing setup, architecture notes, provider notes, and project context | Update when workflow, provider support, or repo structure changes |
| Validation | `test/provider-integration.test.ts` | Basic provider/config coverage for env parsing and unsupported providers | Update when provider selection or config rules change |

# Failure / Crash Scenarios

The table below focuses on failure modes that are actually reachable in this CLI codebase. Because there is no browser UI, the closest real equivalent to a "UI state mismatch" is the terminal decision loop drifting from Azure DevOps thread state. Where the current implementation only partially handles a case, I call that out explicitly.

| Scenario | Possible Cause | Impact | Existing Handling | Suggested Improvement |
|---|---|---|---|---|
| Missing environment variables | `AZURE_DEVOPS_TOKEN` is absent, or the selected provider key is missing for `LLM_PROVIDER` (`CURSOR_API_KEY`, `CLAUDE_API_KEY` / `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`) | The app exits before any PR work starts | `src/config/env.ts` validates required env vars and calls `process.exit(1)` with a clear message | Keep the validation, but add a small startup checklist in `README.md` for each provider so setup failures are easier to diagnose |
| API key / provider configuration issues | `LLM_PROVIDER` is unsupported, Claude thinking config is invalid, or a provider is selected with the wrong credential shape | Provider creation fails or later provider calls fail immediately | `src/llm/factory.ts` rejects unsupported providers and missing provider keys; `src/config/env.ts` validates Claude thinking type and budget | Validate provider config in one place and add tests for invalid provider names and Claude thinking combinations |
| Network / API failure | Azure DevOps requests fail, the Cursor/Anthropic/OpenAI/OpenRouter APIs time out, or rate limits are hit | The review run aborts, or remediation returns an error and leaves the thread Active | Claude/OpenAI/OpenRouter normalize SDK/network errors into `LlmProviderError`; Cursor does the same; ADO request failures bubble up to the top-level catch | Add retry/backoff for transient ADO and provider errors, especially around `getPrMetadata`, `getChangedFiles`, and thread updates |
| Invalid API response shape | Azure DevOps returns incomplete PR metadata, the review model returns non-JSON text, or OpenRouter returns an empty response | The review step may return no comments, or PR metadata fetch can fail hard | `src/ado/client.ts` checks for required PR fields; `src/agents/review-agent.ts` warns and returns `[]` if JSON parsing fails; OpenRouter explicitly errors on empty output | Surface malformed review output as a visible error instead of silently returning an empty review result |
| Missing / null / undefined data | No changed files are returned, a `ReviewComment` has missing fields, or `threadId` is absent when trying to update ADO | The app exits early, skips a thread update, or posts less information than expected | `getChangedFiles()` returns `[]` when there are no iterations; `parseComments()` filters out invalid comment objects; thread updates are guarded with `if (comment.threadId !== undefined)` | Emit a clearer warning when changed files are empty or when a parsed review comment cannot be matched to a changed file |
| UI state mismatch | The CLI prints a successful remediation result but the Azure DevOps thread update fails afterward, or the user’s terminal decision diverges from the final ADO thread status | The local progress output and ADO thread state can disagree; the fix may already be pushed while the thread remains Active | There is no dedicated reconciliation layer; the code logs success and then awaits `resolveThread()` / `ignoreThread()`. If those calls throw, the run exits via `main().catch` | Wrap thread updates in per-comment retry / error handling and print a reconciliation summary at the end of the run |
| Unhandled promise errors | Any awaited ADO, provider, or remediation call throws inside the main control loop | The current run stops immediately and later comments are not processed | `main().catch()` logs `[Fatal]` and exits with code 1, but there is no per-comment recovery path | Add per-issue `try/catch` blocks so one failing comment does not abort the rest of the review session |
| Runtime TypeScript / JavaScript errors | Invalid PR URL input, unexpected runtime exceptions from SDKs, or accidental undefined access in future changes | Startup or mid-run crash | `getPrUrl()` exits for missing/invalid CLI input; the review JSON parser is guarded; `main().catch()` handles uncaught runtime exceptions | Keep guards close to new code and add tests around PR parsing, provider selection, and comment parsing regressions |
| Build / startup failure | TypeScript compilation fails, dependencies are missing, or an import/module resolution problem occurs before `main()` runs | `npm run build` fails, or `npm start` crashes before any PR processing begins | There is no in-app recovery for build-time failures; `npm run build` and `npm run build:run` fail fast by design | Treat `npm run build` as the gate in CI and keep `package.json` scripts aligned with the actual entry point |

# PR Review Comment Structure Guide

Review comments should be written as a structured, actionable explanation of a real issue. This guide is for the human-facing content inside each review comment body, while the app still transports comments as JSON objects with `file`, `line`, `severity`, and `body`.

Every review comment should contain:
- Problem
- Why this matters
- Suggested solution
- Optional code example
- Severity

Use this format in the comment body:

````md
**Problem**
Explain the exact issue.

**Why this matters**
Explain the risk, bug, maintainability issue, performance issue, security issue, or UX issue.

**Suggested solution**
Give a clear fix direction.

**Example**
```ts
// optional code example
```

**Severity**
Low / Medium / High / Critical
````

Rules for review comments:
- Do not leave only criticism.
- Every issue comment must include an actionable fix.
- If exact code is unknown, suggest a safe direction.
- If multiple solutions exist, recommend the simplest one first.
- Avoid vague comments like "fix this", "bad code", or "not scalable".

# Good vs Bad PR Review Comment Examples

## Missing error handling

Bad comment:
"This needs better error handling."

Good comment:

**Problem**
`src/orchestrator.ts` should not assume the remediation or thread update will always succeed. If `resolveThread()` or `ignoreThread()` throws after a fix is pushed, the PR thread can stay Active even though the local flow looked successful.

**Why this matters**
The terminal output can claim progress that Azure DevOps never received. That leaves the review state inconsistent and makes it hard to trust the result of a run.

**Suggested solution**
Wrap the thread update in a per-comment `try/catch`, log the failed thread ID, and continue processing the remaining comments. If the update fails, surface a clear warning at the end of the run.

**Example**
```ts
try {
  await ado.resolveThread(comment.threadId);
} catch (error) {
  console.error(`Failed to resolve thread ${comment.threadId}:`, error);
}
```

**Severity**
Medium

## Unsafe null/undefined access

Bad comment:
"This could be null."

Good comment:

**Problem**
`src/ado/client.ts` and `src/orchestrator.ts` should not rely on `threadId` or PR metadata fields being present without a guard. A malformed ADO response or an invalid review item could make `comment.threadId` undefined.

**Why this matters**
An undefined access here can crash the run in the middle of a PR review. It also makes the review output harder to recover from because one bad item can stop all later comments.

**Suggested solution**
Keep the existing guard style and add an explicit branch for missing identifiers so the app can skip the broken item and continue. Log which PR comment was skipped and why.

**Example**
```ts
if (comment.threadId == null) {
  console.warn(`Skipping comment without threadId for ${comment.file}:${comment.line}`);
  continue;
}
```

**Severity**
High

## Weak API response validation

Bad comment:
"The API response should be checked more."

Good comment:

**Problem**
`src/agents/review-agent.ts` currently depends on the provider returning a clean JSON array of review comments. If the model emits extra prose or a partial object, the parser can silently return no comments.

**Why this matters**
The user may think the PR passed review when the model response was actually malformed. That hides provider issues and reduces trust in the tool.

**Suggested solution**
Validate the parsed payload more strictly and fail loudly when the response is not an array of objects with `file`, `line`, `severity`, and `body`. If parsing fails, return a visible error instead of only warning and continuing.

**Example**
```ts
if (!Array.isArray(parsed)) {
  throw new Error("Review response must be a JSON array");
}
```

**Severity**
High

## Poor separation of concerns

Bad comment:
"This file does too much."

Good comment:

**Problem**
`src/orchestrator.ts` is starting to mix CLI parsing, review orchestration, per-comment decision handling, and error reporting. That makes it harder to isolate review flow changes from Azure DevOps plumbing.

**Why this matters**
When one file owns too many responsibilities, small behavior changes become risky and hard to test. In this app that can lead to accidental regressions in thread status updates or remediation flow.

**Suggested solution**
Extract the per-comment decision loop into a helper or service, and keep `orchestrator.ts` focused on top-level control flow. Leave Azure DevOps calls in `src/ado/client.ts` and review parsing in `src/agents/review-agent.ts`.

**Example**
```ts
await handleReviewComment({
  comment,
  adoClient,
  remediationAgent,
});
```

**Severity**
Medium

## Missing loading/error UI state

Bad comment:
"Add loading state."

Good comment:

**Problem**
This CLI has no browser UI, but it still needs visible status feedback while waiting on PR fetches, review generation, or remediation runs. If `src/orchestrator.ts` only prints a final success or failure, the user cannot tell whether the app is still working or stuck.

**Why this matters**
Long-running Azure DevOps and LLM calls can look frozen in the terminal. Without explicit progress and error messages, users may interrupt a healthy run or miss the reason for a failure.

**Suggested solution**
Print a short status line before each major phase and a specific error message when a phase fails. For example, log when fetching PR metadata starts, when review comments are being generated, and when remediation is running.

**Example**
```ts
console.log("Fetching PR metadata...");
console.log("Generating review comments...");
console.log("Running remediation for thread 123...");
```

**Severity**
Low

# Recommended Future Improvements

## Architecture
- Split the long orchestration loop in `src/orchestrator.ts` into smaller helpers for review posting, user decisions, and final summarization.
- Add a shared run-context object so PR metadata, thread IDs, and comment state do not get passed around ad hoc.
- Separate terminal interaction concerns from Azure DevOps state updates so each layer is easier to test.

## Error handling
- Add per-comment `try/catch` handling so one failed thread update does not stop the entire review session.
- Retry transient Azure DevOps and provider failures with a small backoff for fetch, post, and resolve operations.
- Promote malformed provider output to a visible error when the response cannot be parsed into usable review comments.

## Type safety
- Tighten validation around parsed review comments so `file`, `line`, `severity`, and `body` are guaranteed before posting.
- Replace repeated optional checks with narrow helper functions for thread IDs and PR fields.
- Add explicit types for any intermediate review-flow objects created in `src/orchestrator.ts`.

## API/provider integration
- Keep provider selection fully env-driven and validate unsupported provider names before any network calls.
- Add focused checks for provider-specific response shapes in the adapters under `src/llm/providers/`.
- Make Azure DevOps thread status updates resilient to stale thread IDs or partially deleted review threads.

## UI/UX
- Print clearer phase markers for fetch, review, post, decision, and remediation steps.
- Add a concise end-of-run summary that shows how many comments were fixed, ignored, or left active.
- Improve terminal warnings when a comment cannot be mapped back to a valid file or thread.

## Testing
- Add unit tests for review-comment parsing and invalid provider output.
- Add coverage for PR URL parsing, unsupported providers, and missing required environment variables.
- Add scenario tests for thread update failures and remediation error paths.

## Documentation
- Keep `README.md` aligned with the actual supported scripts, env vars, and provider setup steps.
- Document the review comment JSON contract alongside the human-readable comment body format.
- Update the troubleshooting notes when new failure modes or provider behaviors are added.

# Maintenance Checklist

- [ ] Which layer am I changing?
- [ ] Does this affect API contracts?
- [ ] Does this affect UI state?
- [ ] Have I handled loading/error/empty states?
- [ ] Have I validated external data?
- [ ] Have I added or updated tests?
- [ ] Have I updated documentation if the flow changed?
