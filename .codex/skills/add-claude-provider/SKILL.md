---
name: add-claude-provider
description: Add Anthropic Claude API support to the AI PR review app using the existing LLM provider abstraction.
---

# Add Claude Provider

Read:
- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md
- docs/ai-content/important-files.md

Add Claude support using the existing provider abstraction.

Requirements:
- Do not break Cursor provider.
- Use env-based config.
- Add CLAUDE_API_KEY or ANTHROPIC_API_KEY.
- Add CLAUDE_MODEL with a sensible default only if the project already uses env defaults.
- Normalize Claude response into the app's internal review response format.
- Handle provider errors consistently.
- Keep provider-specific code isolated.

Expected file:
- src/llm/providers/claude.ts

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
- how to select Claude provider
- tests/typecheck result