# Two controlled experiments

## Remove only an incidental dependency

An authenticated page loads a project and a list of regions. Both need the same verified tenant. A third endpoint needs a project ID returned by the first request.

In a simplified fixture, the project takes 300 ms, regions 200 ms and the dependent detail 100 ms. Starting all three in strict sequence costs 600 ms. Starting the first two together and beginning the detail as soon as the project returns puts the longest dependency chain at 400 ms. These are model values that ignore contention, cache state, hydration and paint. Measure the actual page separately.

Use an interaction trace to check the request order. If one optional request fails, the project should still behave according to the product’s partial-error policy. A combined promise that discards useful results on a single failure can regress that behavior.

## Reverse the responses

1. Issue a search for “north” and hold its response in a test double.
2. Change the query to “south” and return the matching records.
3. Release the earlier response, then repeat with an earlier error.
4. Check the visible query and results, loading indicator, selected row and announcements. Nothing stale should overwrite the newer state.

Include a tenant change in applications with scoped data. Reusing a cached result across accounts is a correctness failure even when faster. For rendering work, compare the same subtree and update phase. A component render duration measures only part of the interval from input to useful paint.
