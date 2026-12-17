# AGENTS.md

## Commands

- Use npm (`package-lock.json` is the lockfile). Node 20.19+ / 22.12+.
- `npm install` — install dependencies.
- `npm run dev` — Vite dev server on port 1420 (`strictPort: true`).
- `npm run build` — `tsc -b && vite build`; output to `dist/` (gitignored).
- `npm run preview` — serve `dist/`; use it to check production-only behavior such as the service worker.
- `npx tsc -b` — typecheck only; there is no `typecheck` script.
- `npm run lint` — oxlint (`react`, `typescript`, `oxc` plugins). There is no test runner, ESLint, or Prettier config; verify with `npm run lint` plus `npx tsc -b` (or `npm run build`).
- `npm run desktop:dev` — `tauri dev`, which runs `npm run dev` itself via `beforeDevCommand`. Do not also run `npm run dev` (both bind port 1420).
- `npm run desktop:build` — frontend build plus Rust release build and NSIS installer. Requires the Rust MSVC toolchain and Visual Studio C++ build tools; WebView2 ships with Windows 11.
- `npm run tauri -- <args>` — Tauri CLI (e.g. `npm run tauri -- icon public/icons/icon-512.png`).
- `vite.config.ts` uses port 1420/`strictPort: true` and `tauri.conf.json` `devUrl` is `http://localhost:1420`; change both together.
- `.github/workflows/release.yml` publishes a Windows x64 NSIS release on `v*` tag pushes via `tauri-apps/tauri-action@v1` (`windows-latest`, `x86_64-pc-windows-msvc`). The tag must match versions in `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `src-tauri/Cargo.lock`. It uses the workflow `GITHUB_TOKEN` (`contents: write`); no PAT needed.

## Architecture

- React 19 + TypeScript + Vite SPA, packaged as a Tauri v2 Windows app. `"type": "module"` (ESM). No backend, network calls, or accounts — notes and settings live in `localStorage` under `notebook.io/v1`.
- `src/App.tsx` owns UI state (sidebar open/mobile drawer, search query, note history, context menu, delete confirmation, dialogs, toasts, resolved theme) and global shortcuts. Note state and persistence live in `src/hooks/useNotebook.ts`; session back/forward history lives in `src/hooks/useNoteHistory.ts`; toast timers live in `src/hooks/useToasts.ts`.
- Layout: collapsible glass `Sidebar` (`src/components/Sidebar.tsx`) + browser-style `TopBar` (`src/components/TopBar.tsx`: sidebar toggle, back/forward, active note title, favorite, save indicator, theme toggle) + `Editor` panel with floating `FormattingToolbar` and status bar (`src/components/Editor.tsx`). On <1024px the sidebar becomes an overlay drawer with a scrim and is hidden from focus via `inert`. Sidebar shows Favorites and Recent sections, search, New Note, and Settings.
- `useNotebook` writes immediately for create/select/delete/settings/favorites. Title and content edits are debounced 600 ms (`SAVE_DELAY_MS`) and flushed on blur, `pagehide`, `beforeunload`, and `visibilitychange`. Its `dataRef` is the authoritative snapshot — route edits through its callbacks; calling only `setData` will not persist.
- Deleting a note opens a confirmation `Dialog` from the sidebar/context menu; confirming calls `deleteNote(id)`, clears it from history, and shows a toast. There is no undo.
- `src/lib/storage.ts` is the only TypeScript module touching `localStorage`. It defensively parses untrusted data and keeps corrupt payloads at `notebook.io/backup/<timestamp>`. `persistNotebook` deliberately lets storage/quota errors throw; callers translate them into save status and the save-error message. `parseSettings` is an allowlist and `persistNotebook` round-trips settings through it: a new `AppSettings` field not added to both `parseSettings` and `DEFAULT_SETTINGS` is silently dropped on the next save. `Note.favorite` is parsed with a `false` default so older payloads keep loading; `AppSettings.sidebarCollapsed` is persisted the same way.
- `src/lib/text.ts` sanitizes editor HTML against a tag allowlist and strips every attribute except validated http(s) links. `plainTextToHtml` escapes imported `.txt` text and preserves line breaks/spacing before sanitization. Sanitize any new HTML before storing or injecting; never render raw note HTML. URL validation lives in `src/lib/links.ts`.
- `index.html` owns the web startup chrome: an inline pre-paint theme script reads `notebook.io/v1` directly so the page never flashes the wrong theme. No splash screen or startup animation on web or desktop — keep it that way. Keep the storage key/shape in sync with `src/lib/storage.ts`.
- PWA files live in `public/` (`manifest.webmanifest`, `icons/`, `sw.js`). `src/main.tsx` registers the service worker in production web builds only and skips it in Tauri (`isTauri()`). The SW precaches the shell and hashed `/assets/` files; `CACHE_VERSION` (`v1`) is what evicts old caches — update `SHELL_URLS`/`CACHE_VERSION` when shell paths or caching change. `vercel.json` serves `sw.js`/`manifest.webmanifest` with `max-age=0`; any other host needs equivalent no-cache headers or clients stay stuck on an old worker.
- Desktop shell in `src-tauri/`: `tauri.conf.json` points at `../dist`, uses an NSIS per-user installer, starts the main window hidden (`visible: false`) so `tauri-plugin-window-state` restores saved size/position before the first frame, enables `useHttpsScheme` (desktop `localStorage` lives under `https://tauri.localhost` — separate from browser storage), and disables Tauri drag/drop so the editor's HTML5 text drop still works. Default window 1200x800, 720x500 minimum. Native window decorations/title bar are intentionally preserved (no duplicate in-app custom window controls); the glass top bar holds app-level controls only. Window `backgroundColor` is `#08090c` to match the dark backdrop.
- `src-tauri/src/lib.rs` registers `tauri-plugin-single-instance` first, then `tauri-plugin-opener`, then `tauri-plugin-window-state` (SIZE/POSITION/MAXIMIZED only — never VISIBLE), and saves state again on `CloseRequested`. The single-instance plugin forwards `.txt` paths from a second launch to the running window via a pending-file queue and the `open-text-file` event. `bundle.fileAssociations` registers `.txt` on Windows. `read_text_file` decodes UTF-8/UTF-16 BOMs and falls back to Windows-1252 (10 MB cap). The window-state file lives at `%APPDATA%\io.notebook.desktop\.window-state.json`; don't add `VISIBLE` to its flags. `capabilities/default.json` grants `core:default`, `core:window:allow-set-theme`, `window-state:default`, and `opener:default`.
- `App.tsx` syncs the resolved theme to the native title bar with `getCurrentWindow().setTheme`. `Editor.tsx` opens links via the Tauri opener on desktop, falling back to `window.open` in browsers. Guard Tauri API calls with `isTauri()` so the web/PWA build keeps working.

## Editor

- `src/components/Editor.tsx` is a custom `contentEditable` using legacy `document.execCommand` (bold/italic/underline, `formatBlock`, lists) and `queryCommandState`/`queryCommandValue`; no rich-text library. The floating `FormattingToolbar` stays mounted and animates in/out via `data-visible` while the editor is focused; the editor itself has no large focus outline (focus is shown by the caret, top focus line, and animated title rule). The status bar shows deferred word/character counts, last-saved text, copy, export, and shortcuts.
- Initial HTML is injected once in `useLayoutEffect` through a ref, and `App` remounts the editor with `key={activeNote.id}` when switching notes. Don't bind `note.content` reactively to the DOM or the caret will jump; update via `onContentChange`/`syncFromDom`. `onInput` passes raw `innerHTML` up; sanitization happens on persist/load, so don't sanitize on every keystroke.
- Paste and drop insert plain text, except http(s)/`www.` URLs become links. Links are sanitized on save. Keep other pasted content plain text unless asked otherwise.
- Shortcuts are split across `App.tsx` (global), `Editor.tsx` (formatting), and `ShortcutsDialog.tsx` (reference). Update all three plus the README table when adding one. `Editor` defers word-count work (`STATS_DELAY_MS = 180`) off the keystroke path. Global extras: `Ctrl/Cmd+K` focuses search, `Ctrl/Cmd+\` toggles the sidebar, `Ctrl/Cmd+[`/`]` (and `Alt+←/→` outside macOS word navigation) step note history.

## Styling / UX

- Tailwind v4 is imported, but only a few responsive visibility utilities are used. Visual styling lives in `src/index.css` on CSS custom properties; surfaces share `.glass-panel` / `.glass-bar` / `.panel` classes in the liquid-glass token pattern (deep charcoal dark, pearl light, warm/iris accents). Add styles there in the existing token pattern.
- Motion rules: sidebar width/slide, editor page entrance, floating toolbar, dialogs, context menu, toasts, focus line, and theme cross-fade use transform/opacity/color transitions; keep them one-shot except the subtle ambient orb drift and the saving-dot pulse. Respect `prefers-reduced-motion` (ambient drift is disabled). Blur is limited to floating glass surfaces (sidebar, top bar, floating toolbar, dialog/context menu/toasts) — do not add backdrop-filter to the large editor panel or arbitrary elements. Avoid `mix-blend-mode` and large blurred shadows. Theme changes add a temporary `html.theme-transition` class for 420 ms so colors cross-fade without slowing normal hovers.
- Keep the UI cheap to render: `TopBar` is memoized on primitive props, `Sidebar` is memoized with a note-signature comparator that ignores the active note's content edits while not searching, context-menu items are only built when open, and `Editor` defers stats work. Keep new per-keystroke work near zero.
- Theme is `data-theme="dark|light"` on `<html>`, with tokens in `html[data-theme=...]` blocks. `App.tsx` also syncs `color-scheme`, the `theme-color` meta tag (`#08090c` / `#eef0f4`), and the native Tauri title-bar theme. Theme defaults live in `DEFAULT_SETTINGS`/`parseSettings`; the inline script in `index.html` duplicates them — keep consistent.
- Reuse `Dialog` (`src/components/Dialog.tsx`) for modals (portal, focus trap, Escape, scroll lock). Icons come from `lucide-react`.

## Conventions

- `verbatimModuleSyntax` is on: use `import type` for type-only imports.
- `erasableSyntaxOnly` is on: no enums, namespaces, or parameter properties.
- `strict` is not enabled; `noUnusedLocals` and `noUnusedParameters` are on, so unused code fails `tsc -b`. Don't flip `strict` on as a drive-by change.
- Components are named exports (`export function X`) except `App`. Imports are relative; no path aliases. Component files export components only (`react/only-export-components`); put shared contexts/constants in separate files.
- Style matches the existing source: no semicolons, single quotes, 2-space indent.
