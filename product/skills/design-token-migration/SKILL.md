---
name: design-token-migration
description: "Move hard-coded styles or legacy tokens to semantic names across themes and platforms with alias validation and visual comparisons. Use when changing a design system, replacing a palette or synchronizing design variables with implementation tokens."
---

# Migrate a design token system

Name the source of truth, affected themes and consumers. Establish whether the goal is a behavior-preserving move, a visible redesign or both. For a redesign record exactly which rendered differences are intended.

1. Inventory the values that ship. For each literal or old token record type, unit, use, state, source file, theme override and final computed result. Include interaction states, icons and charts. Determine where generated files come from before editing.
2. Group by role. Distinguish shared primitives from the meaning of a foreground, surface, border or focus indicator. Two components that share a color today may need different dark-mode behavior. Keep component-specific aliases only when a real variation needs them.
3. Build an old-to-new map with ownership, fallback and removal conditions. Resolve each alias chain per theme and target. Detect cycles, undefined references, incompatible types and name collisions after platform normalization. Check units, rounding and opacity when a target format transforms values.
4. Introduce the new source values and a temporary compatibility layer for existing consumers. Migrate one representative component and compare actual computed styles and rendered states before widening the change. Regenerate derived artifacts through the existing toolchain.
5. Check coverage using both static references and runtime theme switching. Verify focused, disabled, hover and error states in every supported mode. Retire a legacy name only once the agreed compatibility window and use checks are satisfied.

Deliver the mapping, changed components, unresolved uses and a comparison showing intentional and unexpected changes separately. Read [the migration example](references/methods.md) when one value serves several roles or a mode falls back silently.
