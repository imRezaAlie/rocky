# Rocky Assistant for Obsidian

**A little companion for your big ideas.**

Rocky Assistant is an animated, offline-first companion for [Obsidian](https://obsidian.md/), inspired by the charm of classic Microsoft Office assistants. Rocky is a retro pixel-art dog that reacts to your workspace: he reads when you open a note, writes when you edit, celebrates completed tasks, and falls asleep when you take a break.

Rather than adding another chatbot to your vault, Rocky brings a small, expressive character into your everyday note-taking experience.

![Version](https://img.shields.io/badge/version-1.1.1-blue)
![Obsidian](https://img.shields.io/badge/Obsidian-1.5.0%2B-7C3AED)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Languages](https://img.shields.io/badge/languages-English%20%7C%20Persian-2D8659)
![Offline](https://img.shields.io/badge/runtime-offline-2D8659)

<p align="center">
  <img src="animation-preview.gif" alt="Preview of Rocky's animated pixel-art expressions and activities" width="560" />
</p>

> **Project status:** Early release (v1.1.1). Automated tests pass, but end-to-end testing in the Obsidian desktop and mobile apps is still pending. The minimum application version in the manifest is a compatibility target, not a verified support guarantee. Manual installation is currently required.

## Features

- **Reactive pixel-art companion** — 14 animation states with 384 transparent sprite frames, including blinking, tail wagging, breathing, reading, writing, and jumping.
- **Workspace-aware behavior** — reacts to note navigation, editing, search, note creation, task completion, and inactivity.
- **Interactive character** — click Rocky to open his menu, drag him to a preferred position, or trigger animations from the Command Palette.
- **Retro speech bubbles** — dismissible yellow message bubbles with an optional typewriter effect and right-to-left text support.
- **Dog-like sound effects** — seven optional local WAV clips, adjustable volume, and an audio preview button.
- **Multilingual interface** — English by default, with Persian (فارسی) and an extensible translation system.
- **Personalization** — adjustable size, position, animation speed, reaction frequency, idle timeout, reminders, sound, and reduced motion.
- **Offline help** — built-in, rule-based answers to common Obsidian questions without an API key or external AI service.
- **Privacy-first runtime** — local processing only, no telemetry, external requests, or cloud dependency.

## Meet Rocky

| State | Behavior | Trigger |
| --- | --- | --- |
| Idle | Blinks, breathes, and wags his tail | Default state |
| Greeting | Waves a paw | Plugin startup or showing Rocky again |
| Thinking | Tilts his head and thinks | Asking a question or requesting a tip |
| Reading | Reads and turns a book's pages | Opening a Markdown note |
| Writing | Writes with a pencil | Editing the active note |
| Searching | Looks through a magnifying glass | Using Obsidian's built-in Search pane |
| Happy | Wags his tail enthusiastically | Creating a Markdown note |
| Celebrating | Jumps twice with stars | Checking off an existing Markdown task |
| Confused | Displays a question mark | Unrecognized question or manual command |
| Sad | Lowers his head and ears | Manual command |
| Sleeping | Sleeps and displays animated Zs | Configurable inactivity timeout |
| Reminder | Raises a paw to get your attention | Manual or periodic reminder |
| Error | Reacts with surprise | Relevant internal plugin error or manual command |
| Goodbye | Waves and leaves the frame | Hiding Rocky or manual command |

All 14 animations can also be triggered manually. A priority-based finite state machine prevents routine reactions from interrupting important ones, such as a task celebration.

[View the sprite sheet overview](sprite-preview.png)

## Installation

### Manual installation (no Node.js required)

1. Download the **`Rocky-Assistant-v1.1.1-install.zip`** installation package from the project's release assets, if available. If no release package has been published, obtain the distribution files from the maintainer or build them using the instructions below.
2. Extract the archive. It contains a folder named `rocky-assistant`.
3. Copy that folder into your vault's `.obsidian/plugins/` directory. Create the `plugins` directory if necessary. If you use a custom Obsidian configuration folder, use that folder instead.
4. Restart Obsidian and open **Settings → Community plugins**.
5. If necessary, turn off Restricted mode after reviewing the plugin. Enable **Rocky Assistant** in the installed plugins list.

The final directory layout should look like this:

```text
YourVault/
└── .obsidian/
    └── plugins/
        └── rocky-assistant/
            ├── main.js
            ├── manifest.json
            ├── styles.css
            └── assets/
                ├── animations/
                │   ├── sprites.json
                │   └── ... (14 PNG sprite sheets)
                └── sounds/
                    └── ... (7 WAV files)
```

> Keep the entire `assets/` directory. Copying only the three standard Obsidian plugin files will leave Rocky without his animation and audio assets. Do not create an extra nested `rocky-assistant` directory.

### Updating an existing installation

Disable Rocky Assistant, replace the existing plugin files and `assets/` directory with the new version, and enable it again. Preserve your existing `data.json` file to retain your preferences. To uninstall, disable the plugin and remove its directory from your vault's plugin folder.

## Getting started

Rocky appears in the bottom-right corner of the main Obsidian window after activation.

- **Click** Rocky to open his interactive menu.
- **Drag** Rocky to move him; his position is saved locally.
- **Open or edit a note** to see context-sensitive reactions.
- **Complete a task** to see a celebration. Try creating `- [ ] Say hello to Rocky`, allow Obsidian to index the note, and then check it off.
- **Open Settings → Rocky Assistant** to customize behavior.

Open the Command Palette (`Ctrl+P` on Windows/Linux or `Cmd+P` on macOS) and search for `Rocky Assistant`. Available actions include **Show or hide**, **Ask Rocky (offline help)**, **Show a tip**, individual animations, and language-switching commands. Most command labels follow the selected interface language.

### Settings

| Setting | Default | Options |
| --- | --- | --- |
| Show Rocky | On | Enable or disable the companion |
| Language | English | English, Persian |
| Character size | 144 px | 72–240 px |
| Position | Bottom right | Drag to reposition; reset to default |
| Animation speed | 1× | 0.5×–2× |
| Routine reaction frequency | 100% | 0–100%; reading, writing, and search |
| Automatic reactions | On | Enable or disable event-driven reactions |
| Sleep timeout | 5 minutes | 1–60 minutes |
| Periodic reminders | Off | Off or 5–120 minutes while active |
| Dog sounds | Off | Enable optional sound effects |
| Sound volume | 40% | 0–100% |
| Speech bubbles | On | Show or hide messages |
| Typewriter effect | On | Progressive text display |
| Reduced motion | Off | Limit motion; respects system preference |

Reminders are general prompts to review tasks or take a break. They do not parse due dates or schedule task-specific notifications.

## Languages and localization

| Language | Code | Direction |
| --- | --- | --- |
| English (default and fallback) | `en` | LTR |
| فارسی (Persian) | `fa` | RTL |

Change the language in **Settings → Rocky Assistant → Language**. Menus and messages update immediately; reload the plugin to refresh localized Command Palette labels.

If you are upgrading from an older version that saved Persian as your preference, v1.1.1 preserves that choice. To switch quickly, use one of these commands, available under stable bilingual names in either interface language:

```text
Rocky Assistant: Switch language to English / تغییر زبان به انگلیسی
Rocky Assistant: Switch language to Persian / تغییر زبان به فارسی
```

### Adding a new language

Localization is separate from the animation and event systems. Language packs are stored in `locales/` and registered in `i18n.ts`.

1. Use [`locales/en.ts`](locales/en.ts) as the template for a new locale, for example `locales/de.ts`.
2. Set its display name and text direction (`ltr` or `rtl`), translate all `ui`, `states`, and `messages` entries, and define local question-matching `intents` as regular expressions (without global or sticky flags).
3. Export the translated pack using the `Locale` type and add it to the `LOCALES` registry in [`i18n.ts`](i18n.ts). For example:

   ```ts
   import { de } from './locales/de';

   export const LOCALES = { en, fa, de } satisfies Record<string, Locale>;
   ```

4. Update any locale-count expectations in the tests, rebuild, and reload the plugin.

The settings menu derives its language list from the registry, so a new locale does not require rewriting the UI or animation engine. Translation contributions are welcome.

## Sound effects

Enable **Dog sounds** in the plugin settings and use **Preview bark** to test playback. The volume is adjustable independently of the animation speed.

| Audio file | Associated reactions |
| --- | --- |
| `bark.wav` | Greeting and reminder |
| `happy.wav` | Happy |
| `celebrate.wav` | Celebrating |
| `whine.wav` | Sad |
| `snore.wav` | Sleeping (once on entry) |
| `yip.wav` | Confused and error |
| `pant.wav` | Goodbye |

The clips are synthesized canine-style effects, not recordings of a real dog or audio extracted from Microsoft Office. They play locally, with a cooldown to avoid repeated or overlapping sounds. The first automatic playback may be blocked until user interaction by the app's audio policy.

To customize the sound pack, replace the matching WAV files in `assets/sounds/` with recordings you have permission to use, then reload the plugin.

## Build from source

### Requirements

- Node.js 20 or newer and npm
- An Obsidian test vault for manual verification

From the root of the downloaded or cloned repository:

```bash
npm install
npm run build
```

The build runs TypeScript validation and bundles the plugin with esbuild. Deploy `main.js`, `manifest.json`, `styles.css`, and the complete `assets/` directory to `.obsidian/plugins/rocky-assistant/` in your test vault.

For watch-mode development:

```bash
npm run dev
```

For an offline development environment with TypeScript 5.8 or a compatible version already installed:

```bash
npm run build:offline
npm test
```

The offline build uses minimal local Obsidian API declarations and a CommonJS bundler. It is useful for development without npm registry access, but it does not replace validation against the official API or testing inside Obsidian.

## Project structure

```text
rocky-assistant/
├── main.ts                 # Plugin lifecycle, UI, interaction and commands
├── main.js                 # Generated plugin bundle (not hand-edited)
├── manifest.json           # Obsidian plugin metadata
├── styles.css              # Character and speech bubble styling
├── settings.ts             # Settings, defaults and validation
├── animation-controller.ts # Sprite loading and frame playback
├── state-machine.ts        # State priorities and transition policies
├── event-manager.ts        # Obsidian events and inactivity tracking
├── sound-controller.ts     # Audio playback, caching and volume
├── tasks.ts                # Markdown task completion detection
├── messages.ts             # Rule-based local help
├── i18n.ts                 # Translation registry and helpers
├── locales/
│   ├── en.ts
│   └── fa.ts
├── assets/
│   ├── animations/         # Sprite sheets and sprites.json
│   └── sounds/             # WAV sound effects
├── scripts/                # Asset generation and offline build tools
├── tests/                  # Automated regression tests
├── esbuild.config.mjs
├── package.json
├── tsconfig.json
├── CHANGELOG.md
├── TEST-REPORT.md
└── README.md
```

### How it works

Obsidian workspace and vault events flow into the event manager. Relevant events request animation states from the finite state machine; its priorities determine which requests are accepted. The animation controller draws the appropriate frames to a small canvas, while the sound controller plays an optional clip on state entry. Settings and the locale registry configure behavior and messages without coupling the animation engine to a specific language.

### Custom animation assets

Each animation is an independent transparent PNG sprite sheet. A sheet contains one horizontal row of equally sized frames, described in `assets/animations/sprites.json`.

An example descriptor:

```json
{
  "idle": {
    "file": "idle.png",
    "frames": 32,
    "frameWidth": 96,
    "frameHeight": 96,
    "fps": 10
  }
}
```

Replace the corresponding PNG and update its metadata to match the new frame count, dimensions, and playback rate. An optional `frameMs` array specifies per-frame durations. Reload Rocky Assistant to clear cached sprites. The complete metadata file must retain all 14 state definitions.

The bundled artwork uses original substitute pixel sprites inspired by retro desktop assistants. It is not the original Microsoft Rocky animation set. The current asset generators can also recreate the bundled artwork and synthesized audio (optional Python dependencies required):

```bash
python -m pip install Pillow numpy scipy
python scripts/generate-sprites.py
python scripts/generate-sounds.py
```

## Privacy and performance

Rocky Assistant does not require an account, API key, external AI model, internet access, or cloud service at runtime. The plugin contains no telemetry or network calls. It processes relevant active-note task changes locally, retaining a bounded task snapshot in memory; user preferences are persisted in the plugin's `data.json` file. Note contents and questions are not sent to external services or stored in plugin settings.

The animation engine uses a small canvas, low frame rates, lazy asset loading, and throttled event handling. Playback pauses when Rocky or the document is hidden, and timers, audio, and cached resources are released on unload. Actual CPU and memory usage have not yet been benchmarked in Obsidian.

**Ask Rocky** provides predefined, rule-based help for creating notes, links, tasks, and search. It is not a large language model and does not semantically analyze your vault.

## Testing and known limitations

The v1.1.1 release passed **21 automated tests** covering state transitions, task detection, language switching, settings migration, sprite and audio metadata, playback timing, and resource cleanup. See [TEST-REPORT.md](TEST-REPORT.md) for the verification scope.

Before using the plugin in a primary vault or publishing a production release, verify it in an Obsidian test vault. Recommended checks include greeting and idle behavior, note and search reactions, task celebrations, drag and position persistence, language switching and RTL text, sound playback, sleep/wake behavior, and clean unloading.

Known limitations:

- The official npm dependency build and desktop/mobile end-to-end tests have not yet been completed. The offline build and mock-host tests have been validated.
- Search detection relies in part on the built-in Search pane's DOM; changes to Obsidian's UI may require updates.
- Task celebrations detect existing unchecked tasks becoming checked. Simultaneous changes to task text and checkbox state or unusual task syntax may not be detected.
- The companion is designed for the main window. Separate pop-out windows do not have independent companions, and mobile compatibility remains unverified.
- The operating system may close Obsidian before the Goodbye animation finishes.
- The dog-like sounds are synthesized; in-app playback and subjective audio quality still need verification.
- No official Microsoft character assets are included.

## Roadmap

Ideas for future releases (not implemented or committed to a release schedule):

- [ ] Petting and more expressive character interactions
- [ ] Cursor tracking and walking animations
- [ ] Context-sensitive personality and mood system
- [ ] Custom animation and sound packs
- [ ] Additional language packs
- [ ] Desktop and mobile compatibility testing and performance benchmarks
- [ ] Preparation for submission to the Obsidian Community Plugins directory

## Contributing

Bug reports, translations, animation improvements, accessible interactions, and code contributions are welcome. When contributing, please keep changes compatible with the offline-first architecture and include tests for behavioral changes.

For bug reports, include the Rocky Assistant version, Obsidian version, operating system, steps to reproduce, and relevant console errors. Please remove private note content, vault paths, and other sensitive information from logs or screenshots.

## License and acknowledgments

Rocky Assistant is an independent project inspired by classic desktop assistants and the nostalgic visual language of 1990s software. It is not affiliated with, endorsed by, or sponsored by Microsoft or Obsidian.

Microsoft, Microsoft Office, and their respective character names and branding belong to their respective rights holders. Obsidian is a product of its respective rights holder. The bundled substitute pixel artwork and synthesized audio are not official Microsoft assets.

A project license has not yet been specified. The maintainer should add a `LICENSE` file and clarify the terms for code and assets before public distribution or reuse. Only add replacement artwork or recordings for which you have appropriate rights.

### Developer resources

- [Obsidian Developer Documentation](https://docs.obsidian.md/)
- [Obsidian Plugin API](https://github.com/obsidianmd/obsidian-api)
- [Official sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin)
- [TypeScript](https://www.typescriptlang.org/)

---

<p align="center"><strong>Make your vault feel a little more alive.</strong></p>
