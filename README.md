# PR Review Agent

Two Cursor SDK agents that review Azure DevOps pull requests and automatically fix flagged issues.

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
CURSOR_API_KEY=cursor_...          # From https://cursor.com/dashboard/cloud-agents
AZURE_DEVOPS_TOKEN=your_pat_here   # ADO PAT with Code (Read & Write) + PR Threads (Read & Write)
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
│   ├── ado/
│   │   └── client.ts            # Azure DevOps API wrapper (no MCP needed)
│   └── agents/
│       ├── review-agent.ts      # Agent.create — analyses diff, returns comments
│       └── remediation-agent.ts # Agent.prompt — clones branch, fixes, pushes
├── .env.example
├── package.json
└── tsconfig.json
```

## Notes

- The Review Agent runs on local runtime (no files accessed — just reasons on the diff text).
- The Remediation Agent runs on **Cursor cloud runtime**. It clones the ADO repo using the PAT-embedded URL, so your local workspace is never touched.
- The cloud VM needs outbound access to `dev.azure.com`. This works for public Azure DevOps. For on-premise ADO Server, use local runtime instead (update `remediation-agent.ts` to use `local: { cwd }` with the repo already checked out).
- Reviewed files are limited to 25 files and 12,000 chars per file to stay within model context limits.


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