# Important Files

## Core

- `src/orchestrator.ts` - CLI entry point and end-to-end control loop.
- `src/ado/client.ts` - Azure DevOps API wrapper, PR parsing, diff generation, and thread updates.
- `src/agents/review-agent.ts` - Cursor review agent prompt, execution, and JSON parsing.
- `src/agents/remediation-agent.ts` - Cursor remediation agent prompt and cloud execution.
- `src/types.ts` - Shared types for PR metadata, review comments, and changed files.

## Configuration

- `package.json` - npm scripts, dependencies, and the direct `@cursor/sdk` dependency.
- `tsconfig.json` - TypeScript compiler settings.
- `.env.example` - required runtime environment variables.
- `README.md` - setup, workflow, and provider assumptions.

## AI Context

- `docs/ai-content/manifest.yaml` - startup file list and context rule.
- `docs/ai-content/session-context.md` - current session notes.
- `docs/ai-content/current-task.md` - current task tracking.
- `docs/ai-content/project-map.md` - architecture summary.
- `docs/ai-content/feature-map.md` - feature and flow map.
- `docs/ai-content/provider-map.md` - provider coupling map.
- `docs/ai-content/decision-log.md` - notable decisions and migration notes.

