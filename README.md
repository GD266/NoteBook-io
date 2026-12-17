# Notebook.io

A quiet, locally saved writing workspace for the browser and Windows 11, styled
like a premium writing browser. Notes save automatically on your device — there
are no accounts, no servers, and no sync.

## Features

- **Browser-inspired workspace** — a collapsible glass sidebar with Notebook.io
  branding, a New Note button, search, Favorites, Recent notes, and Settings,
  paired with a top navigation bar with note history (back/forward), the active
  note title, favorite toggle, save indicator, and theme toggle.
- **Focused writing canvas** — generous document typography, a floating
  formatting toolbar that animates in while you edit, subtle focus accents, and
  a status bar with word count, character count, last-saved state, copy, export,
  and shortcuts.
- **Liquid glass design** — deep charcoal dark theme and a light pearl theme,
  translucent surfaces, soft ambient gradient motion, fine borders, and smooth
  one-shot animations. Animation respects `prefers-reduced-motion`.
- **Instant startup** — no splash screen or intro animation on web or desktop;
  the window appears as soon as it is launched.
- **Light on resources** — blur is limited to a few floating glass surfaces, the
  editor stays blur-free, motion uses transforms/opacity, and word counts are
  deferred off the typing path.
- **Installable and offline-ready** — install the PWA in a browser, or run the
  native Windows app. Both work without a network connection.
- **Automatic local saves** after a short pause, when a note is blurred, and
  before the tab closes. The top bar and status bar both show the save state.
- **Complete note management** — create notes from the sidebar, switch with
  sidebar items or back/forward history, search titles and note text, star
  favorites, rename from the title or context menu, open a right-click context
  menu, and delete with a confirmation dialog.
- **Rich text** via the floating formatting toolbar and keyboard shortcuts:
  bold, italic, underline, H1/H2/paragraph styles, bulleted lists, and numbered
  lists.
- **Clickable links** — pasted http(s) or `www.` URLs become blue links that open
  in your default browser.
- **Live counts** for words and characters, plus relative edit times.
- **Copy** rich and plain text to the clipboard, or export a note as `.txt`, with
  animated toast feedback.
- **Open `.txt` files** by double-clicking them on Windows. The text opens in a
  new note, and an already-running Notebook.io window receives the file instead
  of opening a second copy.
- **Editor preferences** for typeface, text size, line spacing, and spellcheck,
  plus theme selection and a remembered sidebar state.
- **Responsive layout** — desktop sidebar collapses smoothly, tablet and mobile
  use an overlay drawer with scrim, and the editor, toolbar, and status bar adapt
  without horizontal overflow.
- **Accessible controls** with focus management, dialogs, context-menu keyboard
  navigation, reduced-motion support, and a skip link.

## Download for Windows

Download the latest Windows x64 installer from the
[GitHub Releases page](https://github.com/GD266/NoteBook-io/releases/latest).

The release includes a standard NSIS `.exe` setup installer. It installs
per-user and does not require administrator access. Builds are unsigned, so
Windows SmartScreen may show a warning.

## Prerequisites

For the browser version:

- Node.js 20.19+ (or 22.12+)
- npm 10+

For the Windows desktop version:

- Rust with the `x86_64-pc-windows-msvc` toolchain
- Visual Studio Build Tools with **Desktop development with C++**
- WebView2 Runtime (included with Windows 11)

## Development

```bash
npm install
npm run dev
```

Open the printed local URL in your browser. Vite runs on port `1420` so the
desktop shell can connect to the same URL.

## Production build

```bash
npm run build
npm run preview
```

The production assets are written to `dist/`.

## Windows desktop app

Notebook.io uses Tauri v2 for its Windows 11 build. The desktop app bundles the
same React interface and stores notes in its own local WebView2 profile.

```bash
npm run desktop:dev
```

For a release build and installer:

```bash
npm run desktop:build
```

Outputs:

- Executable: `src-tauri/target/release/notebook-io.exe`
- Installer: `src-tauri/target/release/bundle/nsis/Notebook.io_<version>_x64-setup.exe`

The installer is per-user and does not require administrator access. Release
builds are unsigned, so Windows SmartScreen may warn until the executable is
code-signed.

Desktop notes are separate from notes saved in a browser or installed PWA. The
desktop app opens links in the Windows default browser and does not register the
PWA service worker because its assets are already bundled.

## Releasing

Releases are built and published by
[`.github/workflows/release.yml`](.github/workflows/release.yml) when a `v*` tag
is pushed. The workflow builds the Windows x64 installer and attaches it to the
GitHub Release using the automatically provided `GITHUB_TOKEN`; no extra
secrets are required.

Keep the version in `package.json`, `src-tauri/tauri.conf.json`,
`src-tauri/Cargo.toml`, and `src-tauri/Cargo.lock` in sync. The workflow rejects
a tag that does not match the app version.

For the first release, commit the release workflow and tag `v1.0.0`:

```bash
git add .
git commit -m "Release v1.0.0"
git push origin main
git tag v1.0.0
git push origin v1.0.0
```

For later releases, bump the version, refresh `Cargo.lock`, and tag the release
commit:

```bash
npm version patch --no-git-tag-version
# Also update src-tauri/tauri.conf.json and src-tauri/Cargo.toml.
npm run desktop:build
git add package.json package-lock.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "Release v1.0.1"
git push origin main
git tag v1.0.1
git push origin v1.0.1
```

Watch the **Actions** tab for the workflow result. A successful run publishes
the release and its `*-setup.exe` asset at
`https://github.com/GD266/NoteBook-io/releases`.

## Install as a PWA

Notebook.io is also a PWA. Build and serve it over HTTPS (or `localhost`), open it
in a supported browser, and use the browser's **Install app** or **Add to Home
Screen** action.

The production web build registers a service worker that precaches the app shell
and assets after the first visit. The installed PWA can then open and edit notes
offline. All notes still live in that browser's local storage.

The service worker only runs in production web builds. `npm run dev` does not
enable offline caching, and the Tauri desktop build skips the service worker.

## Lint

```bash
npm run lint
```

## Keyboard shortcuts

| Action                    | Shortcut                                   |
| ------------------------- | ------------------------------------------ |
| Save now                  | `Ctrl/Cmd + S`                             |
| New note                  | `Ctrl/Cmd + Alt + N`                       |
| Search notes              | `Ctrl/Cmd + K`                             |
| Toggle sidebar            | `Ctrl/Cmd + \`                             |
| Back / forward note       | `Alt + ←` / `Alt + →` (`Cmd + [` / `]` on macOS) |
| Bold                      | `Ctrl/Cmd + B`                             |
| Italic                    | `Ctrl/Cmd + I`                             |
| Underline                 | `Ctrl/Cmd + U`                             |
| Heading 1 / 2             | `Ctrl/Cmd + Alt + 1` / `2`                 |
| Paragraph                 | `Ctrl/Cmd + Alt + 0`                       |
| Numbered / bulleted       | `Ctrl/Cmd + Shift + 7` / `8`               |
| Shortcut reference        | `Ctrl/Cmd + /`                             |

## Where notes live

Everything is stored under the `notebook.io/v1` key in `localStorage`. In a
browser or installed PWA, that is the site's storage. In the Windows app, it is
the app's own WebView2 profile. Each note keeps its favorite flag alongside its
id, title, sanitized content, and timestamps; the sidebar collapse preference
lives in settings. Older saved data loads unchanged with those values defaulted.
Notes are **not** synced across devices, browsers, or the desktop app, and
clearing the app's data removes them permanently. The Settings panel shows how
much local storage your notes use. Download important notes if you need a
separate copy.

If saved data is ever unreadable, Notebook.io keeps the original payload under a
`notebook.io/backup/…` key and starts with a fresh notebook.

## Tech stack

React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons, and Tauri v2 for the
Windows desktop shell.
