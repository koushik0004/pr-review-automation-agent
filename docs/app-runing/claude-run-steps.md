# Claude Run Steps

Use this guide when you want the review agent to run with Claude.

## What to update

Edit your local `.env` file. Start from `.env.example` and change only the values you need.

Set these variables:

- `LLM_PROVIDER=claude`
- `CLAUDE_API_KEY=...` or `ANTHROPIC_API_KEY=...`
- `CLAUDE_MODEL=...` or `ANTHROPIC_MODEL=...` if you want a specific Claude model
- `CLAUDE_THINKING_TYPE=enabled` to turn on Anthropic thinking
- `CLAUDE_THINKING_BUDGET_TOKENS=4000` to mirror the JSON example you shared
- `CLAUDE_THINKING_DISPLAY=summarized` unless you want omitted thinking blocks
- `ANTHROPIC_THINKING_TYPE`, `ANTHROPIC_THINKING_BUDGET_TOKENS`, and `ANTHROPIC_THINKING_DISPLAY` also work as aliases
- `AZURE_DEVOPS_TOKEN=...`

Optional, but recommended if you want Fix It to work:

- `CURSOR_API_KEY=...`

Optional identity settings for remediation commits:

- `GIT_AUTHOR_NAME=...`
- `GIT_AUTHOR_EMAIL=...`

## Important behavior

- Claude is used only for the review run.
- Remediation still uses the Cursor provider for Fix It actions.
- Claude thinking now maps to the Anthropic `thinking` request field.
- The app keeps `max_tokens` at 4096 for Claude runs, so the thinking budget must stay below that value and at least 1024.

## Example `.env`

```bash
LLM_PROVIDER=claude
CLAUDE_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-sonnet-4-6
CLAUDE_THINKING_TYPE=enabled
CLAUDE_THINKING_BUDGET_TOKENS=4000
CLAUDE_THINKING_DISPLAY=summarized
CURSOR_API_KEY=cursor_...
AZURE_DEVOPS_TOKEN=your_pat_here
GIT_AUTHOR_NAME=PR Review Bot
GIT_AUTHOR_EMAIL=pr-review-bot@yourorg.com
```

## Run steps

1. Install dependencies if this is a fresh checkout:

```bash
npm install
```

2. Copy the example env file:

```bash
cp .env.example .env
```

3. Update `.env` with the Claude values listed above.

4. Build the project:

```bash
npm run build
```

5. Start the app against an Azure DevOps PR:

```bash
npm start -- --pr https://dev.azure.com/{org}/{project}/_git/{repo}/pullrequest/{id}
```

6. If you prefer to run the compiled build instead of `ts-node`, use:

```bash
npm run build:run -- --pr https://dev.azure.com/{org}/{project}/_git/{repo}/pullrequest/{id}
```

## Notes

- `LLM_PROVIDER` is case-insensitive, but the supported value should be `claude`.
- The app exits early if `AZURE_DEVOPS_TOKEN` or the Claude key is missing.
- If you choose Claude and still want remediation, keep `CURSOR_API_KEY` configured.
- `ANTHROPIC_MODEL` works too if you want to follow Anthropic's own env naming.
