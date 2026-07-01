# Current Task

- Provider-neutral LLM abstraction has been added around the existing Cursor runtime.
- Claude support has been added behind the shared provider boundary.
- Claude thinking support is now wired through the Anthropic `thinking` request field.
- OpenAI support has been added behind the shared provider boundary.
- OpenRouter support has been added behind the shared provider boundary.
- The orchestrator still uses the selected provider for review runs and keeps Cursor cloud available for remediation.
- Keep Cursor as the default provider until a different provider is selected in env.
- Provider selection is normalized to lowercase before lookup so env values are case-insensitive.
- Provider integration validation passes with `npm run build` and `npm test`.
