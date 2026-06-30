---
name: add-openrouter-provider
description: Add OpenRouter provider support to the AI PR review app using the existing LLM provider abstraction.
---

# Add OpenRouter Provider

Read:
- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md
- docs/ai-content/important-files.md

Add OpenRouter support using the existing provider abstraction.

Requirements:
- Do not break Cursor, Claude, or OpenAI providers.
- Use env-based config.
- Add OPENROUTER_API_KEY.
- Add OPENROUTER_MODEL.
- Add optional OPENROUTER_BASE_URL if the app supports base URLs.
- Normalize OpenRouter response into the app's internal review response format.
- Handle provider errors consistently.
- Keep provider-specific code isolated.

Expected file:
- src/llm/providers/openrouter.ts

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
- how to select OpenRouter provider
- tests/typecheck result