# Provider Map

## Current Provider

- Cursor SDK via `@cursor/sdk`.
- The review path uses `Agent.create({ apiKey, model: { id: "claude-sonnet-4-6" }, local: { cwd } })`.
- The remediation path uses `Agent.create({ apiKey, cloud: { repos, autoCreatePR: false, skipReviewerRequest: true } })`.
- The current implementation is both provider-specific and runtime-specific:
  - review runs locally inside the Cursor SDK agent runtime
  - remediation runs in Cursor cloud and performs git clone / commit / push inside that runtime

## Cursor-Specific Files

- `src/agents/review-agent.ts`
- `src/agents/remediation-agent.ts`
- `src/orchestrator.ts` for loading `CURSOR_API_KEY` and passing it into both agents.
- `package.json` for the direct `@cursor/sdk` dependency.
- `README.md` and `.env.example` for Cursor-specific setup text.

## API Client Files

- `src/agents/review-agent.ts` uses the Cursor SDK to analyze diff text and return structured JSON.
- `src/agents/remediation-agent.ts` uses the Cursor SDK to edit the cloned repo in cloud execution.
- `src/orchestrator.ts` wires the agent calls together but does not abstract provider choice.

## Provider Assumptions

- A single provider API key is sufficient for all LLM work.
- The SDK accepts Cursor model ids directly.
- Review can run against local runtime with only diff text.
- Remediation requires cloud execution plus repo cloning from Azure DevOps.
- Errors are surfaced as `CursorAgentError`.
- The app currently assumes the provider can also execute repository changes, commit, and push. That is not a portable provider concern and must be separated from provider selection.

## Audit Findings

### Hardcoded Cursor Usage

- Direct `@cursor/sdk` imports in both agents.
- `CursorAgentError`-specific error handling.
- `Agent.create` configuration objects that are Cursor-shaped, not provider-neutral.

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

- `CURSOR_API_KEY`
- `AZURE_DEVOPS_TOKEN`
- Optional:
  - `GIT_AUTHOR_NAME`
  - `GIT_AUTHOR_EMAIL`

## Places That Must Change for Claude/OpenAI/OpenRouter

- Replace direct `@cursor/sdk` usage in `src/agents/review-agent.ts`.
- Replace direct `@cursor/sdk` usage in `src/agents/remediation-agent.ts`.
- Introduce provider selection and dispatch in `src/orchestrator.ts` or a shared provider layer.
- Replace `CURSOR_API_KEY`-only credential loading with provider-specific config.
- Remove model-id and runtime assumptions that are Cursor-specific.
- Update `package.json` dependencies when provider clients are added.
- Update `README.md`, `.env.example`, and AI context docs to describe selectable providers.

## Proposed Provider Interface

Introduce a provider-neutral interface that separates LLM generation from execution:

```ts
interface LlmProvider {
  id: "cursor" | "claude" | "openai" | "openrouter";
  review(diffText: string, options: ReviewOptions): Promise<ReviewComment[]>;
  summarizeRun?(...): Promise<ProviderRunInfo>;
}

interface RemediationStrategy {
  fix(comment: ReviewComment, meta: PrMetadata, provider: LlmProvider): Promise<RemediationResult>;
}
```

Preferred direction:

- keep review generation behind `LlmProvider.review(...)`
- move repository editing / git operations into a separate remediation executor
- have the provider supply text, structured output, or patches, but not own the git lifecycle

## Migration Plan

1. Define a provider-neutral interface for review generation and error normalization.
2. Split remediation into two layers: provider output generation and repo mutation / git execution.
3. Add provider selection in config/env, with Cursor as the default fallback.
4. Implement provider adapters one at a time behind the new interface.
5. Replace raw JSON parsing with validated structured output parsing and provider-specific guards.
6. Add timeout, retry, and backoff handling around provider calls.
7. Add token / usage extraction where the provider exposes it, but keep it optional.
8. Update docs, examples, and dependency wiring after the abstraction is stable.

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

- Highest risk is the remediation path, because it currently depends on Cursor cloud to edit code, commit, and push.
- Review parsing is brittle because it depends on a JSON array hidden inside free-form model text.
- Different providers will vary on structured output, streaming, tool use, and rate-limit behavior.
- Without an execution abstraction, provider swaps will break remediation even if review generation works.

## Implementation Order

1. Introduce provider config and a provider registry.
2. Create a normalized review result contract and move parsing/validation there.
3. Extract remediation execution out of the Cursor cloud agent assumption.
4. Add the first non-Cursor provider adapter.
5. Add retry/timeout policy and usage telemetry.
6. Update CLI/docs and remove Cursor-only assumptions from the remaining code.
