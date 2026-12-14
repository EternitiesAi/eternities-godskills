# Migrating a shared value

## A value with two meanings

In a sample dashboard, the accent link and an informational chart line both start as #2456CC. A bulk replacement gives them the same semantic name. The next high-contrast theme requires distinct treatment.

| Previous use | New role | Light | Dark |
| --- | --- | --- | --- |
| Clickable link text | text.link | blue.700 | blue.200 |
| Informational line | chart.info | blue.700 | cyan.300 |
| Link focus ring | focus.ring | violet.600 | amber.300 |

These are example mappings. Evaluate foreground contrast against the actual background and check whether the chart distinguishes series without depending on color alone. A previous generic token with multiple meanings cannot safely become an alias for just one of them. Preserve it temporarily while migrating individual sites.

## Resolve one mode at a time

For each target, apply the documented override order and walk from every exported role to its final value. Keep a recursion stack for the current chain and a completed cache keyed by target, mode and token. A name already on that stack indicates a cycle. A cached value from another dark or light mode cannot prove this mode resolves correctly.

Check that names such as “button.primary” and “button-primary” do not emit the same platform symbol. If a transform flattens alpha against a background, check the composited value on every intended surface.

## Acceptance exercise

Toggle the theme while a dialog is open. Confirm the surface, link and focus ring update inside any portal. Trigger an error, then close and reopen. Record stale values, missing overrides and any intentionally changed pixels before retiring the old names.
