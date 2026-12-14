---
name: figma-component-implementation
description: "Translate a selected Figma component into reusable code by mapping variants, layout constraints, assets and tokens to the existing project. Use for design-to-code handoff, component property mapping or investigating a mismatch between design and implementation."
---

# Implement a Figma component in code

Identify the design node, revision and intended target in the codebase. Choose a representative instance with real content. Obtain the frame render and relevant property, layout and token metadata through authorized access or supplied exports. If only a screenshot is available, label layout behavior and variant choices as inferences.

1. Inspect the implementation first. Locate the existing component library, available fonts, icon assets, token conventions and any design-to-code mappings. Compare their versions with the design. Use established controls when they already implement the necessary semantics.
2. Map each design property to an existing prop, slot, state or layout rule. Separate structural variants from preview-only overrides. Trace which elements grow, wrap, shrink, align or remain fixed as the parent changes width. Record missing behaviors explicitly.
3. Implement the component at the project’s normal extension point. Preserve native keyboard behavior, focus visibility and accessible names. Keep authored text as text and use approved image or vector assets. Avoid exporting the entire control as a bitmap.
4. Verify the reference instance at its source dimensions, then exercise another variant, narrow and wide parents, long labels, empty values and the relevant interaction states. Compare the rendered result after fonts and images are ready. Diagnose the first wrong ancestor before changing child offsets.
5. Resolve differences that affect layout, hierarchy or use. Where the static design omits a state, follow the product’s documented behavior and identify the decision. Keep design-file edits and mapping publication within the requested scope.

Return the implementation, variant map and matched observations with outstanding differences. Use [the component exercise](references/methods.md) to separate visual resemblance from interaction coverage.
