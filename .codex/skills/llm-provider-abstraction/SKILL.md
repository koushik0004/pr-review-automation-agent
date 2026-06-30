---
name: llm-provider-abstraction
description: Refactor the AI PR review app to introduce a provider-neutral LLM abstraction.
---

# LLM Provider Abstraction

Read:
- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md
- docs/ai-content/important-files.md

Implement a provider-neutral abstraction.

Expected design:

- LlmProvider interface
- provider registry/factory
- normalized request type
- normalized response type
- normalized error type
- provider selection through config/env
- no Cursor-specific logic outside Cursor provider

Suggested files may include:
- src/llm/types.ts
- src/llm/provider.ts
- src/llm/factory.ts
- src/llm/providers/cursor.ts
- src/config/env.ts

Preserve existing Cursor behavior.

Do not add Claude/OpenAI/OpenRouter yet unless already trivial.

After implementation:
- update docs/ai-content/provider-map.md
- update docs/ai-content/current-task.md
- run available typecheck/tests

Final output:
- files changed
- abstraction added
- tests/typecheck result
- next provider to add