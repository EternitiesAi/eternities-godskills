# A breakpoint exercise

## Reproduce a missing action

A toolbar loses “Save” at medium width. Suppose it changes layout at a container width of 640 CSS pixels. Keep the page viewport fixed and vary the toolbar’s parent so the test still works inside a sidebar.

| Parent width | Fixture | Observe |
| --- | --- | --- |
| 639 | Long translated title | Title wraps and Save remains reachable |
| 640 | Same title | No overlap at the exact rule boundary |
| 641 | Same title | Inline mode has enough room for both controls |
| 960 | Short title | Fix leaves the wide layout intact |

If Save exists in the DOM, compare its rectangle to the clipping ancestors and inspect which element receives a pointer at its center. A visible button underneath a transparent overlay still fails. Tab to it, activate it and check the result.

## Control noise

Take two baseline captures on the same machine. If only glyph edges vary, compare loaded fonts, device scale and rendering environment. If an avatar changes, use a stable fixture instead of hiding the whole row. Limit any pixel tolerance to demonstrated variability and retain a separate assertion for geometry or behavior.

## Keep the old reference until the decision is clear

A wider gap proposed in an approved redesign can be recorded as intentional. An off-screen action remains a failure even if the same image contains that wider gap. Save the failing screenshot, candidate image and explanation so a reviewer can evaluate each decision independently.
