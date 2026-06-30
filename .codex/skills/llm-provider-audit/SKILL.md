---
name: llm-provider-audit
description: Audit the AI PR review app to identify all changes needed to support Claude, OpenAI, and OpenRouter providers outside Cursor.
---

# LLM Provider Audit

Read:
- docs/ai-content/session-context.md
- docs/ai-content/provider-map.md
- docs/ai-content/important-files.md

Then inspect only relevant source files.

Find:
- hardcoded Cursor API usage
- Cursor IDE assumptions
- provider-specific request/response shapes
- model names
- API key env variables
- streaming logic
- retry logic
- timeout logic
- token usage parsing
- prompt formatting
- review result parsing
- CLI/UI settings if present

Produce an implementation plan in:

- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md

Do not change application code yet.

Final output:
- files that need updates
- proposed provider interface
- env variables needed
- migration risk
- implementation order