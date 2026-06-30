# Project Map

## Architecture

- TypeScript CLI application that reviews Azure DevOps pull requests and optionally remediates issues.
- Entry point: `src/orchestrator.ts`.
- LLM access is currently Cursor-only through `@cursor/sdk`.
- ADO integration is handled directly through `azure-devops-node-api` plus a small `fetch`-based REST helper for file contents.

## Runtime Flow

1. Parse `--pr` and mode flags.
2. Load `CURSOR_API_KEY` and `AZURE_DEVOPS_TOKEN`.
3. Read PR metadata and changed files from Azure DevOps.
4. Build a unified diff payload from ADO data.
5. Send the diff to the Cursor review agent.
6. Post structured review comments back to ADO threads.
7. For each comment, either ignore it or launch the Cursor remediation agent.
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
- `src/agents/review-agent.ts` sends the PR diff to Cursor and parses JSON comments from the response.
- `src/agents/remediation-agent.ts` sends one comment at a time to Cursor cloud with repo access for fixes.
- `src/types.ts` holds shared PR, diff, and review comment types.

## Cursor Coupling Summary

- The review and remediation paths both instantiate `Agent.create` from `@cursor/sdk`.
- The review path pins a Cursor model id directly: `claude-sonnet-4-6`.
- The remediation path depends on Cursor cloud execution and repo cloning via the SDK.
- Error handling is Cursor-specific through `CursorAgentError`.
- The code assumes the agent API supports `local` and `cloud` execution shapes.

## Non-Cursor Dependencies

- Azure DevOps REST and Git APIs for PR metadata, iteration changes, thread creation, and thread status updates.
- `diff` for unified patch generation.
- `dotenv` for local environment loading.

