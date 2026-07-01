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

