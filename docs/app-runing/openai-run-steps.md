# OpenAI Run Steps

Use this guide when you want the review agent to run with OpenAI.

## What to update

Edit your local `.env` file. Start from `.env.example` and keep the rest of the variables unchanged unless you need them.

Set these variables:

- `LLM_PROVIDER=openai`
- `OPENAI_API_KEY=...`
- `OPENAI_MODEL=...` if you want a specific OpenAI model
- `AZURE_DEVOPS_TOKEN=...`

Optional, but recommended if you want Fix It to work:

- `CURSOR_API_KEY=...`

Optional identity settings for remediation commits:

- `GIT_AUTHOR_NAME=...`
- `GIT_AUTHOR_EMAIL=...`

## Important behavior

- OpenAI is used only for the review run.
- Remediation still uses the Cursor provider for Fix It actions.
- There is no OpenAI effort-level environment variable in the current code.
- If you want effort-like tuning, you must change the provider implementation and thread the new setting through `src/config/env.ts`, `src/llm/factory.ts`, and `src/llm/providers/openai.ts`.

## Example `.env`

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-5.5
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

3. Update `.env` with the OpenAI values listed above.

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

- `LLM_PROVIDER` is case-insensitive, but the supported value should be `openai`.
- The app exits early if `AZURE_DEVOPS_TOKEN` or the OpenAI key is missing.
- If you choose OpenAI and still want remediation, keep `CURSOR_API_KEY` configured.
