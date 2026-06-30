---
name: add-openai-provider
description: Add OpenAI API support to the AI PR review app using the existing LLM provider abstraction.
---

# Add OpenAI Provider

Read:
- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md
- docs/ai-content/important-files.md

Add OpenAI support using the existing provider abstraction.

Requirements:
- Do not break Cursor or Claude providers.
- Use env-based config.
- Add OPENAI_API_KEY.
- Add OPENAI_MODEL with a sensible default only if the project already uses env defaults.
- Normalize OpenAI response into the app's internal review response format.
- Handle provider errors consistently.
- Keep provider-specific code isolated.

Expected file:
- src/llm/providers/openai.ts

Also update:
- provider factory/registry
- env config
- README or .env.example if present
- docs/ai-content/provider-map.md
- docs/ai-content/current-task.md

Run tests/typecheck if available.

Final output:
- files changed
- env variables added
- how to select OpenAI provider
- tests/typecheck result