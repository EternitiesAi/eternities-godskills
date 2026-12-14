---
name: caption-timing-and-readability
description: "Convert a transcript into readable timed captions, repair sync and line breaks, and verify speech, speaker changes and important sounds during playback. Use when delivering or reviewing WebVTT, SRT, embedded or burned-in captions for an edited video."
---

# Time and review video captions

Work against the actual delivery cut and language. Confirm whether the user needs selectable captions, a burned-in version, translated subtitles or a combination. Identify the intended player, caption specification and any destination-specific timing or line limits.

1. Align several anchors near the start, middle, end and recent edits. Check timing units, frame rate, source trims and whether the transcript refers to the same version. Diagnose a fixed shift, gradual drift or a jump at a cut before applying corrections.
2. Listen to uncertain words, names, numbers and overlapping speakers. Preserve meaning and attribution. Include significant sounds and identify speakers where the picture alone does not establish who is speaking. Mark unresolved passages instead of inventing speech.
3. Group speech into coherent phrases with natural line breaks. Preserve names, quantities and negation. Compare cue duration and reading load with the intended audience and delivery rules. Avoid shortening required information solely to meet a generic character target.
4. Map cues into the output timeline. Handle removed intervals, rounding and split cues explicitly. Check monotonic starts where required, positive durations, out-of-bounds ends, accidental overlaps, encoding and allowed markup. Reparse the actual exported file.
5. Play representative passages in the target player with sound, then muted. Verify sync, reading time, placement, speaker identity and important non-speech information. Check the smallest supported display and any controls or baked-in graphics that could obscure text.

Deliver the requested track or rendered file, cut identifier, known uncertainties and checks performed. See [the timing examples](references/methods.md) for drift, a removed interval and a minimal selectable track.
