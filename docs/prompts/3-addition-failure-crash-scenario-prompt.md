Update docs/app-knowledge/application-flow-and-review-guide.md.

Add a new section:

# Failure / Crash Scenarios

Analyze the current implementation and document possible failure scenarios.

Include cases like:
- Missing environment variables
- API key/provider configuration issues
- Network/API failure
- Invalid API response shape
- Missing/null/undefined data
- UI state mismatch
- Unhandled promise errors
- Runtime TypeScript/JavaScript errors
- Build/startup failure

Use this table:

| Scenario | Possible Cause | Impact | Existing Handling | Suggested Improvement |
|---|---|---|---|---|

Make the analysis specific to this repository.
Do not invent issues that are not possible from the code.
Mention uncertainty clearly.