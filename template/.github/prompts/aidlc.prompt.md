---
description: "Start the AIDLC flow for a Jira ticket: /aidlc SEED-123"
argument-hint: "Jira ticket key"
agent: aidlc-requirements
---

Start AIDLC Step 1 (requirements analysis) for Jira ticket **${input:ticket:Jira ticket key, e.g. SEED-123}**.

If `aidlc-docs/<KEY>/aidlc-state.md` already exists, show its status table first and ask whether
to resume at the next phase or redo Step 1.
