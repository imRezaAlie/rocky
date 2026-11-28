# Changelog

## 1.1.2

### Fixed
- Corrected the plugin manifest description.
- Removed CSS compatibility warnings targeted by the review.
- Fixed asset packaging for Community Plugins distribution.

### Improved
- Embedded all 14 animation sprite sheets and 7 sound effects.
- Removed runtime dependency on external asset files.
- Automated asset generation during builds.
- Restored the complete TypeScript source code.
- Improved repository structure and documentation.

### Added
- MIT License.
- Version compatibility metadata.

### Testing
- All 21 automated tests passed.
- Production build completed successfully.
- Runtime validation remains pending.


## 1.1.1
- English is the default and fallback language; English appears first in the selector.
- Stable bilingual commands switch to English or Persian without editing data.json. Explicit language choices and other settings are preserved.

## 1.1.0
- Expanded 14 sprite sheets from 112 to 384 total frames; smoother tail/ear/head movement, blinking, page turning, pencil motion, two-jump celebration, breathing/sleep and exit.
- Per-frame holds for idle/sleep and one-shot animation durations scaled to animation speed.
- Separate typed locale packs for English and Persian; registry-driven language menu and RTL/LTR. Command labels refresh on reload.
- Seven synthesized canine-style offline WAV effects, volume slider, preview command/button, lazy audio decode and cleanup. Sound remains opt-in.
- Existing settings are preserved; new sound volume defaults to 40%.
