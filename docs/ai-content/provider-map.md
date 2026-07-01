# Provider Map

## Current Provider

- Cursor SDK via `@cursor/sdk`, isolated behind the `src/llm/` provider boundary.
- Anthropic Claude via `@anthropic-ai/sdk`, also isolated behind the same provider boundary.
- OpenAI via `openai`, also isolated behind the same provider boundary.
- OpenRouter via the OpenAI-compatible `openai` SDK, also isolated behind the same provider boundary.
- The review path now runs through whichever provider is selected in `LLM_PROVIDER`.
- The remediation path still uses a Cursor cloud agent with `cloud: { repos, autoCreatePR: false, skipReviewerRequest: true }`.
- The current implementation is still mixed-capability:
  - review can run through Cursor, Claude, or OpenAI
  - review can also run through OpenRouter
  - remediation still runs in Cursor cloud and performs git clone / commit / push inside that runtime

## Cursor-Specific Files

- `src/config/env.ts` for loading provider selection and credentials.
- `src/llm/factory.ts` for provider registry and construction.
- `src/llm/providers/cursor.ts` for the Cursor-specific SDK integration.
- `src/llm/providers/claude.ts` for the Anthropic SDK integration.
- `src/llm/providers/openai.ts` for the OpenAI SDK integration.
- `src/llm/providers/openrouter.ts` for the OpenRouter SDK integration.
- `src/orchestrator.ts` for loading config and passing the provider into both agents.
- `package.json` for the direct `@cursor/sdk` dependency.
- `README.md` and `.env.example` for Cursor-specific setup text.
- Provider selection is normalized to lowercase before registry lookup so `LLM_PROVIDER` values are case-insensitive.

## Provider Call Sites

- `src/agents/review-agent.ts` sends the PR diff through the provider and parses structured JSON comments.
- `src/agents/remediation-agent.ts` sends one comment at a time through the provider and interprets the run result.
- `src/orchestrator.ts` wires the agent calls together and now receives a provider instance from the factory.

## Provider Assumptions

- A single provider API key is sufficient for all LLM work.
- The Cursor provider accepts Cursor model ids directly.
- Claude review runs against local runtime with only diff text.
- OpenAI review runs against local runtime with only diff text.
- Remediation requires cloud execution plus repo cloning from Azure DevOps.
- Provider runtime errors are normalized as `LlmProviderError`.
- The app currently assumes the provider can also execute repository changes, commit, and push. That is not a portable provider concern and must be separated from provider selection.

## Audit Findings

### Hardcoded Cursor Usage

- Direct `@cursor/sdk` import is confined to `src/llm/providers/cursor.ts`.
- Cursor-specific error handling is confined to the Cursor provider.
- `Agent.create` configuration objects are still Cursor-shaped inside the Cursor provider, which is expected for the adapter.

### Model and Prompt Coupling

- Review agent pins `claude-sonnet-4-6` directly in code.
- Review output is parsed from a raw JSON array embedded in free-form assistant text.
- Remediation prompt assumes the agent can edit files, run formatter, `git add`, `git commit`, and `git push` by itself.

### Streaming / Retry / Timeout / Usage

- Streaming is optional and only used as progress dots.
- There is no retry policy around provider failures.
- There is no timeout handling around agent runs.
- Token usage is not parsed or recorded anywhere.
- No provider-level rate limit or backoff handling is present.

### CLI / UX Assumptions

- CLI flags are provider-agnostic today.
- There is no CLI selector for provider choice or model choice.
- Provider configuration is only implicit through environment variables.

## Environment Variables

- `LLM_PROVIDER`
- `CURSOR_API_KEY`
- `CLAUDE_API_KEY` or `ANTHROPIC_API_KEY`
- `CLAUDE_MODEL` or `ANTHROPIC_MODEL`
- `CLAUDE_THINKING_TYPE`
- `CLAUDE_THINKING_BUDGET_TOKENS`
- `CLAUDE_THINKING_DISPLAY`
- `OPENAI_API_KEY`
- `OPENROUTER_API_KEY`
- `AZURE_DEVOPS_TOKEN`
- `LLM_MODEL`
- `CLAUDE_MODEL`
- `OPENAI_MODEL`
- `OPENROUTER_MODEL`
- `OPENROUTER_BASE_URL`
- Optional:
  - `GIT_AUTHOR_NAME`
  - `GIT_AUTHOR_EMAIL`

## Places That Must Change for Claude/OpenAI/OpenRouter

- Replace direct `@cursor/sdk` usage in `src/agents/review-agent.ts` and `src/agents/remediation-agent.ts`.
- Keep provider selection in the shared config loader and provider factory.
- Remove any remaining Cursor-specific runtime assumptions from callers outside `src/llm/providers/cursor.ts`.
- Update `package.json` dependencies when provider clients are added.
- Update `README.md`, `.env.example`, and AI context docs to describe selectable providers.

## Proposed Provider Interface

Introduce a provider-neutral interface that separates caller code from provider-specific runtimes:

```ts
interface LlmProvider {
  id: string;
  run(request: LlmTaskRequest): Promise<LlmTaskResponse>;
}

interface LlmTaskRequest {
  kind: "review" | "remediation";
  prompt: string;
  runtime:
    | { kind: "local"; cwd: string }
    | {
        kind: "cloud";
        repos: { url: string; startingRef: string }[];
        autoCreatePR: boolean;
        skipReviewerRequest: boolean;
      };
}
```

Normalized response/error shape:

```ts
interface LlmTaskResponse {
  kind: "review" | "remediation";
  status: "success" | "error";
  text: string;
  runId?: string;
  retryable?: boolean;
}

class LlmProviderError extends Error {
  provider: string;
  code: "unsupported-provider" | "agent-create-failed" | "agent-run-failed";
  retryable: boolean;
}
```

Current implementation:

- The review agent calls `provider.run(...)` with a local runtime and parses the returned text into `ReviewComment[]`.
- The remediation agent calls `provider.run(...)` with a cloud runtime and keeps the current Cursor side effects intact.
- The Cursor implementation is the only place that imports `@cursor/sdk`.

## Migration Plan

1. Add provider adapters one at a time behind the new registry.
2. Replace the remaining Cursor runtime assumptions in remediation once a non-Cursor provider can express the same output contract.
3. Add retry, timeout, and usage reporting around provider calls if the provider exposes them.
4. Update docs, examples, and dependency wiring as each provider lands.

## Recommended Env Vars

- `LLM_PROVIDER` with values like `cursor`, `claude`, `openai`, `openrouter`
- `CURSOR_API_KEY` for Cursor
- `ANTHROPIC_API_KEY` for Claude
- `OPENAI_API_KEY` for OpenAI
- `OPENROUTER_API_KEY` for OpenRouter
- Optional shared config:
  - `LLM_MODEL`
  - `LLM_TIMEOUT_MS`
  - `LLM_MAX_RETRIES`
  - `LLM_TEMPERATURE`

## Migration Risk

- Highest risk is still the remediation path, because it currently depends on Cursor cloud to edit code, commit, and push.
- Review parsing is still brittle because it depends on a JSON array hidden inside free-form model text.
- Different providers will vary on structured output, streaming, tool use, and rate-limit behavior.
- Without a second provider adapter, the abstraction is only a boundary, not a portability guarantee.

## Implementation Order

1. Keep the registry boundary as the stable seam.
2. Add the first non-Cursor provider adapter.
3. Move remediation off the Cursor cloud assumption once the next provider can satisfy the same contract.
4. Add retry/timeout policy and usage telemetry.
5. Update CLI/docs and remove any remaining Cursor-only assumptions from the remaining code.
