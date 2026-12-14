# Caption timing examples

## Choose a correction

Define the offset as the target speech time minus the cue start.

| At 10 s | At 60 s | At 110 s | Likely next check |
| --- | --- | --- | --- |
| +0.4 s | +0.4 s | +0.4 s | Confirm a uniform shift on more anchors |
| +0.1 s | +0.6 s | +1.1 s | Inspect clock units, a speed change or frame-rate interpretation |
| 0 s | 0 s | −3 s | Find the removed interval between the last two anchors |

A cut removes source seconds 65 through 68. A 70–72 second cue now plays at 67–69. A 64–69 cue crosses the edit. Listen again and rebuild the surviving words. Subtracting three seconds from both ends would expose text too early.

## Minimal WebVTT fixture

```text
WEBVTT

00:00:01.000 --> 00:00:03.400
[Doorbell rings]

00:00:03.600 --> 00:00:05.800
Maya, the parcel is here.
```

Check that the player loads two cues in order. A file converted to SRT needs the target format’s numbering and timestamp punctuation. Verify the resulting file in the chosen player.

## Reading load

A cue with 42 visible characters over 2.1 seconds averages 20 characters per second under a simple counting convention. Compare this measurement with the stated target for the actual language and platform. If a cue is rushed, try an adjacent pause or a more natural split and play the entire exchange again.
