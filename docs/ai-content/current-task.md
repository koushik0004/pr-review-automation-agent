# Current Task

- Provider-neutral LLM abstraction has been added around the existing Cursor runtime.
- Claude support has been added behind the shared provider boundary.
- OpenAI support has been added behind the shared provider boundary.
- OpenRouter support has been added behind the shared provider boundary.
- The orchestrator still uses the selected provider for review runs and keeps Cursor cloud available for remediation.
- Keep Cursor as the default provider until a different provider is selected in env.
