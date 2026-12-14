# Integration exercise

## Assign by state ownership

A user wants a live queue showing pending uploads and a retry action. The fixture has an upload ID, a status and an optional reason. Only failed uploads are eligible for retry.

| Assignment | Writes | Returns |
| --- | --- | --- |
| Queue API | Queue handler and unit tests | Status schema and one captured test response |
| Client | List view and component tests | Rendered pending, failed and recovered states |
| Integrator | Shared fixture, generated API types, end-to-end test | One build with retry behavior verified |

If agents share a development server, assign distinct test records. A separate port alone cannot isolate the database. Keep publication with one authorized owner.

## Catch a valid-looking merge

Both sides pass because one fixture uses “failed” and the service now emits “error”. Compare the actual response against the shared schema. Decide which status is canonical, update the producing or consuming side and rerun both affected tests.

With the integrated build, make an upload fail, trigger one retry and refresh the list. Verify one replacement job, no duplicate row and an accessible status update. Repeat with a delayed response. A green unit suite cannot establish that the client and service agree.

## Handle an interrupted assignment

Record the last acknowledged revision, inspect files and any service receipt, and reconcile possible external work before reassignment. Transfer the remaining owned scope explicitly. Preserve the old patch until the replacement passes and avoid deleting a checkout with unique work.
