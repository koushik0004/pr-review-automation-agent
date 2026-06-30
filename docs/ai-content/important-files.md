# Important Files

## Core

- `src/orchestrator.ts` - CLI entry point and end-to-end control loop.
- `src/ado/client.ts` - Azure DevOps API wrapper, PR parsing, diff generation, and thread updates.
- `src/config/env.ts` - environment loading and provider selection.
- `src/llm/factory.ts` - provider registry and construction.
- `src/llm/providers/cursor.ts` - Cursor-specific SDK adapter.
- `src/llm/providers/claude.ts` - Anthropic Claude SDK adapter.
- `src/llm/providers/openai.ts` - OpenAI SDK adapter.
- `src/llm/providers/openrouter.ts` - OpenRouter SDK adapter.
- `src/agents/review-agent.ts` - review prompt, provider call, and JSON parsing.
- `src/agents/remediation-agent.ts` - remediation prompt, provider call, and cloud execution.
- `src/types.ts` - Shared types for PR metadata, review comments, and changed files.
- `src/llm/types.ts` - normalized provider request, response, and error types.

## Configuration

- `package.json` - npm scripts, dependencies, and the direct `@cursor/sdk` dependency.
- `tsconfig.json` - TypeScript compiler settings.
- `.env.example` - required runtime environment variables and provider selection.
- `README.md` - setup, workflow, and provider assumptions.

## AI Context

- `docs/ai-content/manifest.yaml` - startup file list and context rule.
- `docs/ai-content/session-context.md` - current session notes.
- `docs/ai-content/current-task.md` - current task tracking.
- `docs/ai-content/project-map.md` - architecture summary.
- `docs/ai-content/feature-map.md` - feature and flow map.
- `docs/ai-content/provider-map.md` - provider coupling map.
- `docs/ai-content/decision-log.md` - notable decisions and migration notes.
