# Project Map

## Architecture

- TypeScript CLI application that reviews Azure DevOps pull requests and optionally remediates issues.
- Entry point: `src/orchestrator.ts`.
- LLM access goes through a provider-neutral `src/llm/` boundary, with Cursor, Claude, OpenAI, and OpenRouter implemented.
- ADO integration is handled directly through `azure-devops-node-api` plus a small `fetch`-based REST helper for file contents.

## Runtime Flow

1. Parse `--pr` and mode flags.
2. Load provider selection plus the configured API key(s) and `AZURE_DEVOPS_TOKEN`.
3. Read PR metadata and changed files from Azure DevOps.
4. Build a unified diff payload from ADO data.
5. Send the diff through the selected LLM provider.
6. Post structured review comments back to ADO threads.
7. For each comment, either ignore it or launch the provider-backed remediation flow.
8. Update thread status to `Fixed` or `WontFix`.

## Package and Build

- Package manager: npm.
- Scripts:
  - `npm start` runs `ts-node src/orchestrator.ts`.
  - `npm run build` runs `tsc`.
  - `npm run build:run` builds and then runs `dist/orchestrator.js`.
- TypeScript compiles from `src/` to `dist/`.

## Main Boundaries

- `src/orchestrator.ts` coordinates CLI parsing, ADO fetches, review posting, and remediation decisions.
- `src/ado/client.ts` owns PR URL parsing, PR metadata loading, diff construction, and thread updates.
- `src/llm/` owns provider selection, Cursor/Claude/OpenAI/OpenRouter SDK integration, and normalized request/response handling.
- `src/agents/review-agent.ts` sends the PR diff through the provider and parses JSON comments from the response.
- `src/agents/remediation-agent.ts` sends one comment at a time through the provider with repo access for fixes.
- `src/types.ts` holds shared PR, diff, and review comment types.

## Cursor Coupling Summary

- The Cursor implementation is isolated in `src/llm/providers/cursor.ts`.
- The Claude implementation is isolated in `src/llm/providers/claude.ts`.
- The OpenAI implementation is isolated in `src/llm/providers/openai.ts`.
- The OpenRouter implementation is isolated in `src/llm/providers/openrouter.ts`.
- The provider boundary still uses Cursor local/cloud execution shapes internally for remediation.
- Error handling is normalized through `LlmProviderError` at the boundary.
- The code still assumes the Cursor provider supports `local` and `cloud` execution shapes.

## Non-Cursor Dependencies

- Azure DevOps REST and Git APIs for PR metadata, iteration changes, thread creation, and thread status updates.
- `diff` for unified patch generation.
- `dotenv` for local environment loading.
