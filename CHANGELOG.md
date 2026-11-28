# Changelog

## 1.1.4

### Fixed
- Guarded the modern settings refresh API with `requireApiVersion('1.13.0')` at the call site, preserving the minimum supported Obsidian version of 1.5.0 and the legacy settings fallback.
- Replaced generic `createEl('div')` calls with `createDiv()` and the legacy slider value element with `createSpan()`, addressing all five reported DOM-helper warnings.
- Updated offline API declarations and version metadata.

### Testing
- Added five regression tests for guarded language refresh, legacy settings, slider rendering, DOM helper usage, and embedded asset integrity.
- All 26 offline tests passed. Production CI and official Community Plugins review remain pending.

## 1.1.3

### Fixed
- Replaced direct CSS style assignments with Obsidian API helpers.
- Migrated DOM creation to the native createEl API.
- Replaced HTML settings headings with Setting.setHeading().
- Removed unnecessary TypeScript assertions.
- Documented intentional audio cleanup exception handling.
- Included generated asset type definitions for static analysis.

### Improved
- Implemented the Declarative Settings API.
- Added settings search support for Obsidian 1.13.0 and later.
- Retained legacy settings rendering for older versions.
- Removed deprecated dynamic tooltip usage.
- Preserved English and Persian localization and RTL support.

### Security and Distribution
- Added an automated GitHub Actions release workflow.
- Configured artifact provenance attestations.
- Added automated release version validation.
- Retained reproducible builds and embedded offline assets.

### Testing
- All 21 automated tests passed during development.
- TypeScript compilation and production build succeeded.
- Final runtime and release workflow verification remain pending.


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
