---
name: parallel-agent-integration
description: "Coordinate independent agent assignments using explicit file ownership, versioned interfaces and integration tests on the combined changes. Use for authorized parallel implementation or reconciling contributions that were developed independently."
---

# Integrate parallel agent work

Start from one acceptance test for the whole deliverable. Use delegation only where the user and host allow it. The same procedure works for work that other people or agents have already produced.

1. Draw the dependency order. For each proposed assignment identify the information it consumes, files it may edit, external state it can touch and artifact another assignment expects. Combine work that depends on an unsettled decision. Keep an owner for shared files, generated outputs and integration.
2. Agree on the smallest interface that permits independent progress. Include example values, error behavior, version and who can change it. Publish a small fixture or schema for the other assignments. Record the common base revision and preserve existing work.
3. Hand off the outcome, owned surface, constraints, done check and stop condition. Share only the evidence the recipient needs. Separate worktrees can still collide through a database, port, service, cache or publication target.
4. Review each return against the current shared contract. Inspect the actual diff and evidence, including uncommitted work. If the interface changed, identify all consumers of the old version and retest them. A quiet worker or expired wait leaves its effects unresolved.
5. Integrate dependencies first. Regenerate shared outputs once from the accepted inputs. Run the end-to-end test plus a cross-boundary failure case on the combined revision. Preserve unrelated edits when isolating a regression.

Return one integrated result with contributing revisions, checks actually rerun and remaining conflicts. If a branch must stay separate, identify the blocking interface and preserve its work. See [an integration exercise](references/methods.md) for a failure that isolated tests miss.
