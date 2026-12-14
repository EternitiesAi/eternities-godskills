# Recovery matrix

## Worked export example

A user requests one archive export. The application records operation E7, the server queues job J2, and the network drops before the response is saved. A second worker receives E7.

| Observation | Action |
| --- | --- |
| A scoped status query links E7 to J2 | Resume watching J2 and save the receipt |
| The service confirms rejection before enqueue | Correct the input and apply the provider’s documented key policy |
| A lagging replica reports no job | Wait for a reliable read or use valid duplicate protection |
| The original key expired and no authoritative query exists | Keep the outcome unknown and describe the possible duplicate |
| Another event uses E7 with a different destination | Reject the collision and reconcile the intended target |

A local lock prevents concurrent local work while held. A restart after remote success can still create an extra job unless the service deduplicates or exposes trustworthy reconciliation.

## Fault injection on a test double

Use a fake service that records jobs independently of the caller. Interrupt before dispatch, after enqueue, after receipt persistence and during response delivery. Introduce a duplicate delivery and a delayed success after a timeout. Assert one job for a supported replay, no new job for an unresolved unsupported replay, and no overwriting a confirmed success with a late timeout.

The application may store a keyed digest of canonical non-secret request fields when retaining a full payload is inappropriate. Define how omitted fields, units and defaults are normalized. A hash alone cannot recover lost inputs or authorize another effect.
