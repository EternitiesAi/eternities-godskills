---
name: react-render-and-data-flow
description: "Profile React updates and request dependencies, remove avoidable waterfalls and fix stale responses without losing state or changing user-visible behavior. Use when a React or Next.js interaction is slow, renders repeatedly or displays data from an earlier request."
---

# Trace React rendering and data flow

Begin with one interaction, the expected state and one observed symptom. Reproduce it with a known data set and identify the installed React and framework versions. Keep development diagnostics and production timing evidence distinct.

1. Capture an interaction trace from input to useful paint. Align requests, script work, React commits, layout and the final screen. Record build mode, cache state, device and network conditions. Compare repeated runs before deciding whether rendering is the main cost.
2. Draw the data dependencies. Identify which requests require an earlier result and which wait merely because of component placement or sequential awaits. Start independent work earlier only when authorization, load, cancellation and error semantics permit. Retain scoped cache keys and invalidation behavior.
3. For an expensive update, inspect the committed subtree, the source of each changed input and which component owns state. Check context fan-out, unstable identities, redundant derived state and effects that launch further updates. Move state toward its consumers before adding caches with a maintenance cost.
4. Guard asynchronous results against a changed query, identity or unmounted view. Follow the framework’s ownership and cleanup model. Keep loading, errors, focus and prior valid content meaningful when a request is superseded.
5. Change one suspected cause and rerun the same interaction. Compare elapsed time, commit cost and network work separately. Test a slow first response, a fast replacement, empty results and failure. Check the user-visible state and any duplicate effects.

Deliver a trace-backed explanation, patch and before/after evidence with measurement limits. Use [the two experiments](references/methods.md) to distinguish unnecessary sequencing from a response-order defect.
