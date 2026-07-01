# OpenRouter Run Steps

Use this guide when you want the review agent to run with OpenRouter.

## What to update

Edit your local `.env` file. Start from `.env.example` and update the OpenRouter-specific values.

Set these variables:

- `LLM_PROVIDER=openrouter`
- `OPENROUTER_API_KEY=...`
- `OPENROUTER_MODEL=...` if you want a specific OpenRouter model
- `OPENROUTER_BASE_URL=...` if you want a different OpenRouter endpoint
- `AZURE_DEVOPS_TOKEN=...`

Optional, but recommended if you want Fix It to work:

- `CURSOR_API_KEY=...`

Optional identity settings for remediation commits:

- `GIT_AUTHOR_NAME=...`
- `GIT_AUTHOR_EMAIL=...`

## Important behavior

- OpenRouter is used only for the review run.
- Remediation still uses the Cursor provider for Fix It actions.
- `OPENROUTER_BASE_URL` defaults to `https://openrouter.ai/api/v1` if you do not set it.
- There is no OpenRouter effort-level environment variable in the current code.
- If you need effort control, you must add a new setting and wire it through `src/config/env.ts`, `src/llm/factory.ts`, and `src/llm/providers/openrouter.ts`.

## Example `.env`

```bash
LLM_PROVIDER=openrouter
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=openai/gpt-5.5
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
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

3. Update `.env` with the OpenRouter values listed above.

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

- `LLM_PROVIDER` is case-insensitive, but the supported value should be `openrouter`.
- The app exits early if `AZURE_DEVOPS_TOKEN` or the OpenRouter key is missing.
- If you choose OpenRouter and still want remediation, keep `CURSOR_API_KEY` configured.
