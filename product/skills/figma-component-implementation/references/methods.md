# A notification row

## Decode a component set

The supplied frame shows a narrow unread notification with an avatar, wrapping summary, date and dismiss action. An instance override changes the summary but the component set owns whether the action appears.

| Design property | Implementation | Verification |
| --- | --- | --- |
| Unread | Read state from the model | State label survives a color change |
| Show action | Conditional button slot | No empty focus stop if hidden |
| Avatar | Image with fallback initials | Failed image leaves alignment intact |
| Summary | Flexible text column | Long words wrap without pushing the action away |
| Dismiss hover | Existing button interaction | Keyboard focus has an equivalent visible treatment |

The design may show the entire row as clickable. If it opens details and includes dismiss, use separate native interactive elements with distinct names. Avoid nested buttons. After dismissal, move focus to a sensible remaining item or the list’s empty-state action.

## Diagnose visual drift

Capture the node bounds, target viewport, device scale, typography and actual loaded font. Align the captures using the same parent rectangle. If all inner elements shift together, inspect the parent padding and alignment. If the date moves only on a second line, check line-height, intrinsic text width and wrapping. A consistent two-pixel baseline change after a font replacement calls for a font check before any positional correction.

An absent design permission narrows the evidence. Implement the visible states from supplied material, record the missing property definitions and avoid claiming exact parity with unseen variants.
