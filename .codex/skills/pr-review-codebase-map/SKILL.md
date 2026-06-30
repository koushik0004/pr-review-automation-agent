---
name: pr-review-codebase-map
description: Analyze the AI PR review TypeScript app and map architecture, Cursor-specific dependencies, and important files.
---

# PR Review Codebase Map

Read docs/ai-content/manifest.yaml first.

Analyze the codebase.

Focus on:
- package manager and scripts
- TypeScript config
- app entry points
- Cursor IDE/API integration
- PR review flow
- Git/GitHub/GitLab integration if present
- diff parsing
- prompt generation
- LLM API client usage
- environment variables
- error handling
- test setup

Ignore:
- node_modules
- dist
- build
- coverage
- .git
- .next
- generated files

Update:

- docs/ai-content/project-map.md
- docs/ai-content/feature-map.md
- docs/ai-content/important-files.md
- docs/ai-content/session-context.md

Also create/update:

- docs/ai-content/provider-map.md

provider-map.md must include:
- current provider
- Cursor-specific files
- API client files
- provider assumptions
- env variables
- places that must change to support Claude/OpenAI/OpenRouter

Do not change application code.

Final output:
- architecture summary
- Cursor coupling found
- important files
- risks
- next recommended skill