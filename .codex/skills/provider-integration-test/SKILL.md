---
name: provider-integration-test
description: Validate all LLM providers in the AI PR review app with typecheck, tests, config checks, and optional dry-run review.
---

# Provider Integration Test

Read:
- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md
- docs/ai-content/important-files.md

Validate:
- Cursor provider still works
- Claude provider is selectable
- OpenAI provider is selectable
- OpenRouter provider is selectable
- missing API key errors are clear
- invalid provider value errors are clear
- review output shape is normalized
- prompt formatting is unchanged unless intentionally changed

Run available commands:
- typecheck
- lint
- test
- build

If no test exists:
- create minimal provider tests if project structure supports tests
- otherwise document manual test commands

Update:
- docs/ai-content/current-task.md
- docs/ai-content/provider-map.md
- docs/ai-content/session-context.md

Final output:
- validation results
- commands run
- failures found
- next fixes if any