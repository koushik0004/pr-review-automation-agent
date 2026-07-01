Update docs/app-knowledge/application-flow-and-review-guide.md.

Add a new section:

# PR Review Comment Structure Guide

Define the standard comment format contributors should follow.

Every review comment should contain:

- Problem
- Why this matters
- Suggested solution
- Optional code example
- Severity

Use this format in the document:

```md
**Problem**
Explain the exact issue.

**Why this matters**
Explain the risk, bug, maintainability issue, performance issue, security issue, or UX issue.

**Suggested solution**
Give a clear fix direction.

**Example**
```ts
// optional code example
```

**Severity**
Low / Medium / High / Critical
```

Also add rules:
- Do not leave only criticism.
- Every issue comment must include an actionable fix.
- If exact code is unknown, suggest a safe direction.
- If multiple solutions exist, recommend the simplest one first.
- Avoid vague comments like “fix this”, “bad code”, or “not scalable”.