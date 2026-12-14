# Capacity and recall

## A concrete allocation

Suppose a host shares 32,000 tokens between input and output, reports 18,500 used and permits a 4,000-token response. Reserve 4,000 for the answer, 3,000 for verification output and 1,500 for measurement error. At most 5,000 remain for the next retrieval.

A proposed 12,000-token build log exceeds that allowance. Request the failing assertion, command, exit status, relevant stack frames and a count of omitted failures. If the failures are independent, page by test group. Save the log’s revision or run ID and report truncation. If the host counts generation separately, use its actual accounting and avoid subtracting the same reserve twice.

## A recall test

Original request — “Move preview to a local port, leave production alone and prove sign-in still works.”

| Keep visible | Fetch on demand |
| --- | --- |
| Preview target and production exclusion | Full deployment history |
| Sign-in success condition | Unrelated integration logs |
| Active change and revision | Older abandoned patches |
| Unresolved redirect failure | Full browser trace for that failure |

After compression, recover the target, excluded action, latest failed assertion and its evidence location. If the summary only says “fix deployment”, it lost a consequential distinction. Restore it from the original request. If a locator points to a changed file, compare versions before reusing the earlier conclusion.
