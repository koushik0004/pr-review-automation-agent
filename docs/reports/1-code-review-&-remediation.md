# Code Review and Remediation Report

## Scope

This report summarizes the last two discussion points about the PR review agent:

1. Why the app crashed after a review thread was posted.
2. Whether Claude alone can handle remediation without Cursor Cloud.

## Conversation 1: Crash After Choosing Fix It

### What happened

- The app successfully fetched PR metadata, analyzed the diff, and posted review threads.
- The crash happened only after selecting `Fix It [f]` for a review comment.
- The terminal then showed:
  - `[Remediation Agent] Spawning fix for issue 1/2...`
  - `[Fatal] Missing required environment variable: CURSOR_API_KEY`

### Root cause

- The remediation path is still hardwired to Cursor Cloud.
- When the user selects `f`, the orchestrator calls `runRemediationAgent(...)`.
- That path creates a Cursor provider with `provider: "cursor"`.
- If `CURSOR_API_KEY` is missing, the provider factory throws immediately.

### Relevant code

- [`src/orchestrator.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/orchestrator.ts#L99) starts remediation when the user chooses fix.
- [`src/orchestrator.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/orchestrator.ts#L246) defines the `Fix It [f] or Ignore [i]?` prompt.
- [`src/orchestrator.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/orchestrator.ts#L256) hardcodes remediation to the Cursor provider.
- [`src/llm/factory.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/llm/factory.ts#L58) throws the missing `CURSOR_API_KEY` error.

## Conversation 2: Can Claude Remediate Without Cursor Cloud?

### Short answer

- Not with the current implementation.
- Claude can run the review step, but remediation is still Cursor-only.

### Why

- The Claude provider currently accepts only `runtime.kind === "local"`.
- Its implementation explicitly rejects remediation-style runs and tells callers to use Cursor for remediation.
- The orchestrator does not select remediation providers dynamically; it always routes Fix It through Cursor.

### Relevant code

- [`src/llm/providers/claude.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/llm/providers/claude.ts#L24) rejects non-local runs.
- [`src/orchestrator.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/orchestrator.ts#L256) forces remediation to Cursor.
- [`src/agents/remediation-agent.ts`](file:///Users/koushiksadhukhan/projects/pr-review-agent/src/agents/remediation-agent.ts#L63) requests a cloud runtime for the fix flow.

## Current State

- Review can run with `cursor`, `claude`, `openai`, or `openrouter`.
- Remediation still requires Cursor Cloud and `CURSOR_API_KEY`.
- Choosing `Fix It` without that key fails before any code change is attempted.

## Deferred Fix

The code can be changed later to support local remediation with Claude, but that is a separate implementation task.

