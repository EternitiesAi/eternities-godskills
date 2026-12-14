# Decide whether a crop works

## A 1920 × 1080 source for 1080 × 1920 delivery

Assume square pixels and no rotation. A full-height vertical window in the original source is 1080 × 9 ÷ 16 = 607.5 source pixels wide. The renderer may sample fractional coordinates. For a codec or filter requiring integer dimensions, choose supported dimensions and verify the resulting scale and aspect ratio.

A demo shows a button near source x = 340 and a chart near x = 1500. Even before allowing padding, their span is 1160 pixels. A single vertical crop cannot retain both. Recompose the editable button and result as stacked elements, or show the two moments in sequence with enough context to explain their relationship.

For a required interval from L to R and crop width W, a valid left edge must be at least R − W and at most L. Intersect that range with the legal source bounds and all sampled frames. If the intersection is empty, a single static crop is infeasible. Shrink the usable region further where destination controls cover the image.

## Compare the outputs

| Moment | Landscape master | Vertical version | Check |
| --- | --- | --- | --- |
| Action | Pointer clicks the button | Close view of the action | Pointer stays visible through release |
| Result | Chart changes beside it | Chart moves into the main area | Labels remain readable on phone |
| Closing | Caption and link share a row | Stacked lines inside safe region | Last spoken word and required text survive |

For a shorter cut, create an explicit source-to-output time map. Retest every cue crossing a removed interval and verify that the audio transition preserves the meaning of the edit.
