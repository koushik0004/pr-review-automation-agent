# Repository Guidelines

## Project Structure & Module Organization

- `src/orchestrator.ts` is the entry point and control loop.
- `src/agents/` contains the Cursor SDK agents:
  - `review-agent.ts` reviews PR diffs and emits structured comments.
  - `remediation-agent.ts` applies fixes and pushes them back to the PR branch.
- `src/ado/client.ts` wraps Azure DevOps API calls.
- `src/types.ts` holds shared TypeScript interfaces.
- Root files are minimal: `package.json`, `tsconfig.json`, `README.md`, and `.env.example`.

## Build, Test, and Development Commands

- `npm install` installs dependencies.
- `npm start -- --pr <pull-request-url>` runs the orchestrator against an Azure DevOps PR.
- `npm run build` compiles TypeScript to `dist/`.
- `npm run build:run` builds and then runs `dist/orchestrator.js`.

There is no dedicated test script in `package.json` yet, so validate changes with `npm run build` and a dry run against a known PR when possible.

## Coding Style & Naming Conventions

- Use TypeScript with the current project defaults in `tsconfig.json`.
- Prefer clear, descriptive filenames that match their role, such as `review-agent.ts` or `client.ts`.
- Keep modules small and focused; follow the existing split between orchestration, agent logic, ADO integration, and shared types.
- Use 2-space indentation and standard semicolon-terminated TypeScript syntax to match the current codebase.

## Testing Guidelines

- No automated test framework is configured yet.
- When adding tests, place them near the code they cover or in a dedicated `test/` directory if the repo grows.
- Prefer scenario-based checks for PR parsing, comment generation, and remediation flow. Name tests after the behavior they verify, such as `review-agent parses diff comments`.

## Commit & Pull Request Guidelines

- Git history is sparse, but current commits use short, descriptive subjects such as `Feature | ...` or `Initial commit`.
- Keep commit messages focused on one change.
- Pull requests should include a clear summary, any setup or credential changes, and evidence that the project still builds.
- If behavior changes affect PR output or Azure DevOps integration, include logs or screenshots of the updated flow.

## Security & Configuration Tips

- Never commit real credentials.
- Keep `.env` local and use `.env.example` as the template.
- Required Azure DevOps scopes are documented in `README.md`; verify them before debugging auth failures.

## LLM Provider Rule

The app must not depend directly on Cursor IDE/API outside the Cursor provider.
All LLM access must go through the provider abstraction.
Supported providers may include:

- cursor
- claude
- openai
- openrouter

Provider selection must be config/env driven.
