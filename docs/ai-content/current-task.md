# Current Task

- Provider-neutral LLM abstraction has been added around the existing Cursor runtime.
- The orchestrator now loads config/env once, creates a provider, and passes it into the review and remediation flows.
- Next step is to add additional providers behind the same `LlmProvider` interface.
- Keep Cursor as the default provider until a different provider is selected in env.
