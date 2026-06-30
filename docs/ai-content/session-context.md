# Session Context

- Task: validate all configured providers and fix small integration issues if needed.
- Current provider boundary supports Cursor, Claude, OpenAI, and OpenRouter.
- Provider selection is now normalized to lowercase before lookup.
- Validation completed with `npm run build` and `npm test`.
- A minimal Node test file was added to cover provider selection and config errors.
