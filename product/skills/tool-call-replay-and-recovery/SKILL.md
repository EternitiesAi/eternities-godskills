---
name: tool-call-replay-and-recovery
description: "Resolve a timed-out or replayed tool call by checking the intended effect, durable receipts and the provider’s duplicate protection before retrying. Use when a write may have succeeded despite a lost response, restart or duplicate event."
---

# Recover an interrupted tool call

A missing response leaves the outcome unknown. Begin by naming the intended effect, target account, destination and scope. Pause competing retries of that same operation while continuing unrelated work.

1. Reconstruct the operation from durable, authorized records. Separate the user’s intent, the application operation ID, each transport attempt and any provider receipt. Compare the validated payload, destination and tenant. Redact secrets and minimize retained personal data.
2. Identify the provider’s guarantees. Determine which actions support idempotency, the key’s scope and retention, how repeated payloads are compared and whether status queries are authoritative. Bound how long eventual consistency could hide a committed result.
3. Read back the effect using a provider receipt, scoped status lookup or authoritative event history. Reconcile concurrent attempts. A matching title, local timeout or empty stale search cannot establish whether a write happened.
4. If confirmed, recover the result without repeating the write. If definitively rejected before any effect, fix the cause within scope. If uncertain, reuse the original operation key only under a verified duplicate-protection contract with unchanged intent and valid authorization. Otherwise preserve the unresolved record.
5. For an implementation, persist a pending operation before dispatch, coordinate competing workers, then record the provider receipt and observed result. Test an interruption at each boundary. Keep cancellation and reversal as separately authorized actions.

Deliver the recovered receipt or precise unresolved state, attempts reconciled, evidence used and any remaining duplicate risk. Use [the decision table](references/methods.md) to test restarts and late replies.
