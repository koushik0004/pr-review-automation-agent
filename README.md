# PR Review Agent

An Azure DevOps PR review and remediation tool with a provider-neutral LLM boundary.

## Agents

**Review Agent** — receives the PR diff, analyses it, and posts inline review threads directly to the ADO PR (same as human reviewer comments).

**Remediation Agent** — spawned per comment when you choose "Fix It". Clones the PR source branch in a Cursor cloud VM, applies the fix, commits, and pushes back to the same branch — the PR updates automatically.

## Setup

### 1. Install dependencies

```bash
cd pr-review-agent
npm install
```

### 2. Configure credentials

```bash
cp .env.example .env
```

Edit `.env`:

```
LLM_PROVIDER=cursor               # Selects the provider implementation
CURSOR_API_KEY=cursor_...          # From https://cursor.com/dashboard/cloud-agents
CLAUDE_API_KEY=sk-ant-...          # Or set ANTHROPIC_API_KEY instead
ANTHROPIC_MODEL=claude-sonnet-4-6  # Optional Anthropic-style Claude model alias
CLAUDE_THINKING_TYPE=enabled        # Optional thinking mode for Claude
CLAUDE_THINKING_BUDGET_TOKENS=4000  # Optional thinking budget; must be < 4096
CLAUDE_THINKING_DISPLAY=summarized   # Optional thinking display mode
OPENAI_API_KEY=sk-proj-...         # OpenAI API key
OPENROUTER_API_KEY=sk-or-...       # OpenRouter API key
AZURE_DEVOPS_TOKEN=your_pat_here   # ADO PAT with Code (Read & Write) + PR Threads (Read & Write)
LLM_MODEL=claude-sonnet-4-6       # Optional override for the Cursor review model
CLAUDE_MODEL=claude-sonnet-4-6    # Optional override for the Claude review model
OPENAI_MODEL=gpt-5.5              # Optional override for the OpenAI review model
OPENROUTER_MODEL=openai/gpt-5.5   # Optional override for the OpenRouter review model
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1 # Optional OpenRouter API base URL
```

**Required PAT scopes in Azure DevOps:**
- Code → Read & Write
- Pull Request Threads → Read & Write

### 3. Run

```bash
npm start -- --pr https://dev.azure.com/{org}/{project}/_git/{repo}/pullrequest/{id}
```

## Workflow

```
1. Orchestrator fetches PR diff from ADO via PAT
2. Review Agent analyses the diff → outputs structured JSON comments
3. Each comment is posted as an inline thread on the PR (visible to all reviewers)
4. For each comment you are prompted: Fix It [f] or Ignore [i]
   - Fix It  → Remediation Agent clones the branch, applies fix, commits, pushes
                Thread status set to Fixed automatically
   - Ignore  → Thread status set to Won't Fix automatically
```

## Project Structure

```
pr-review-agent/
├── src/
│   ├── orchestrator.ts          # Entry point + decision loop
│   ├── types.ts                 # Shared interfaces
│   ├── config/
│   │   └── env.ts               # Env loading + provider selection
│   ├── llm/
│   │   ├── factory.ts           # Provider registry/factory
│   │   ├── provider.ts          # Provider interface
│   │   ├── types.ts             # Normalized request/response/error types
│   │   └── providers/
│   │       ├── cursor.ts        # Cursor SDK adapter
│   │       ├── claude.ts        # Claude SDK adapter
│   │       └── openai.ts        # OpenAI SDK adapter
│   ├── ado/
│   │   └── client.ts            # Azure DevOps API wrapper (no MCP needed)
│   └── agents/
│       ├── review-agent.ts      # Provider-backed diff analysis, returns comments
│       └── remediation-agent.ts # Provider-backed fix flow, returns status
├── .env.example
├── package.json
└── tsconfig.json
```

## Notes

- The Review Agent runs on local runtime (no files accessed — just reasons on the diff text).
- The Review Agent runs through the provider selected by `LLM_PROVIDER`.
- Supported review providers are `cursor`, `claude`, `openai`, and `openrouter`.
- The Remediation Agent still runs on **Cursor cloud runtime**. It clones the ADO repo using the PAT-embedded URL, so your local workspace is never touched.
- If you choose `LLM_PROVIDER=claude`, `LLM_PROVIDER=openai`, or `LLM_PROVIDER=openrouter` and still want to use Fix It, keep `CURSOR_API_KEY` configured so remediation can fall back to Cursor.
- The cloud VM needs outbound access to `dev.azure.com`. This works for public Azure DevOps. For on-premise ADO Server, use local runtime instead (update the Cursor provider to use `local: { cwd }` with the repo already checked out).
- Reviewed files are limited to 25 files and 12,000 chars per file to stay within model context limits.
- Claude thinking maps directly to Anthropic's `thinking` request field. Keep the budget below `max_tokens` and at or above 1024 when enabled.


## Skill Running Order

- $ pr-review-context-init
- $ pr-review-codebase-map
- $ llm-provider-audit
- $ llm-provider-abstraction
- $ add-claude-provider
- $ add-openai-provider
- $ add-openrouter-provider
- $ provider-integration-test

#### Example running skill

```
$ pr-review-context-init
Initialize AI context only. Do not analyze or change app code.
```

```
$ pr-review-codebase-map
Analyze the codebase and map Cursor-specific coupling. Do not change code.
```

```
$ llm-provider-audit
Audit current provider implementation and create a step-by-step migration plan. Do not edit app code.
```

```
$ llm-provider-abstraction
Refactor current Cursor-only LLM usage into a provider-neutral abstraction while preserving existing behavior.
```

```
$ add-claude-provider
Add Claude API as a selectable LLM provider using the existing provider abstraction.
```

```
$ add-openai-provider
Add OpenAI API as a selectable LLM provider using the existing provider abstraction.
```

```
$ add-openrouter-provider
Add OpenRouter as a selectable LLM provider using the existing provider abstraction.
```

```
$ provider-integration-test
Validate all configured providers and fix small integration issues if needed.
```
