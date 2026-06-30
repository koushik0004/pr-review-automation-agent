# Provider Map

## Current Provider

- Cursor SDK via `@cursor/sdk`.
- The review path uses `Agent.create({ apiKey, model: { id: "claude-sonnet-4-6" }, local: { cwd } })`.
- The remediation path uses `Agent.create({ apiKey, cloud: { repos, autoCreatePR: false, skipReviewerRequest: true } })`.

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

