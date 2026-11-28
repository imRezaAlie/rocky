# Rocky Assistant 1.1.1 — Build and verification

- `npm test`: 21 passed, 0 failed (Node.js v22; local compile-only Obsidian declarations and CommonJS bundle).
- `node --check main.js`: passed.
- Regression coverage: 14 FSM policies, task diffs, old settings, bilingual local answers, plugin export, event handlers, frame clock, expiry, pause, goodbye and cleanup.
- New coverage: locale key parity, RTL/LTR and unknown locale fallback; volume migration/clamping; 384 frames and per-frame timing; one-shot policies; seven non-empty mono PCM WAV files; mocked sound decoding/cache, mute, preview, volume, stop and dispose.
- Visual/asset QA: sprite overview inspected; 14 separate RGBA sheets; 24–32 frames per state; every frame nonempty except intentional final Goodbye frame; no artwork touches the top or bottom image boundary. Animated GIF preview generated from sprites (not runtime asset). Repeated frames are intentional holds/poses.
- Sound clips are synthesized original canine-style effects, not real dog recordings or Microsoft audio. WAV headers, duration and sample data verified; actual subjective audio realism and in-Obsidian playback are not validated here.
- Official npm dependency install/build and desktop/mobile GUI tests were not run (network/Obsidian unavailable). CPU and memory were not benchmarked. Use the README manual acceptance checklist in a test vault.
- All assets are local; no network runtime calls are required. Release package includes generated main.js, manifest, styles, README, sprite sheets and seven WAV effects. Existing data.json is not shipped.

- 1.1.1: English default/fallback and language selector order verified. Mock-host regression test verifies both stable language commands save correctly while preserving previous size and sound settings.
