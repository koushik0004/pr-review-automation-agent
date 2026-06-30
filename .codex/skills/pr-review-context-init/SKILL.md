---
name: pr-review-context-init
description: Initialize AI context files for the AI PR review TypeScript application.
---

# PR Review Context Init

Create this folder if missing:

- docs/ai-content/

Create these files if missing:

- docs/ai-content/manifest.yaml
- docs/ai-content/session-context.md
- docs/ai-content/current-task.md
- docs/ai-content/project-map.md
- docs/ai-content/feature-map.md
- docs/ai-content/important-files.md
- docs/ai-content/provider-map.md
- docs/ai-content/decision-log.md

Do not overwrite existing content.

Initialize manifest.yaml with:

context_directory: docs/ai-content
startup_files:
  - session-context.md
  - current-task.md
  - important-files.md
  - feature-map.md
  - provider-map.md
optional_files:
  - project-map.md
  - decision-log.md
rule: Read summaries first. Read source files only when required.

Final output:
- files created
- files already existed
- next recommended skill