---
name: responsive-visual-regression
description: "Compare matched screenshots and layout measurements across breakpoints, content states and themes to identify and repair visual regressions. Use for screenshot test failures, a visual polish pass with a baseline or a layout that breaks at a particular width."
---

# Find and fix responsive visual regressions

Name the regression in terms of the user’s task. A hidden confirmation button or price that wraps into another column deserves attention even when the total number of changed pixels is tiny.

1. Identify an accepted baseline and a candidate revision. Record browser engine, OS, viewport, device scale, zoom, font files, theme, locale, test data and navigation state. If the reference is a mockup, distinguish design interpretation from a measured regression.
2. Reproduce the issue. Stabilize volatile fixtures, wait for fonts, image decoding and application readiness, then capture the same state twice. Investigate unstable regions before introducing masks. Freeze motion at a named point only if the transition itself is outside scope.
3. Sample immediately below, at and above the failing layout change. Include the parent container width wherever a component can appear in several contexts. Pair a typical case with long content, an edge state and the theme or writing direction relevant to the report.
4. Compare full-page hierarchy and focused crops. Inspect bounding rectangles, wrapping, scroll extents and hit targets. Locate the earliest divergent ancestor. Repair the responsible rule or state and test the same case plus adjacent sizes. Avoid approving a new baseline simply to silence a failure.
5. Separate an intended design update, a layout defect and environment noise. Preserve representative before/after evidence, document any narrow masks, and verify the user can complete the affected interaction.

Deliver a concise issue record with reproducible conditions, changed files and verified states. Leave untested engines and devices explicit. See [the breakpoint exercise](references/methods.md) for a compact matrix and acceptance rules.
