<div align="center">

<img src="image.png" alt="Clipboard Manager: the history list with a code snippet, a screenshot and a link" width="680" />

<br/>
<br/>

# Clipboard Manager

**A keyboard-first clipboard history for Windows, macOS and Linux, built with Tauri v2, React and Rust.**

<br/>

[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-brightgreen?style=flat-square)](https://github.com/TheHolyOneZ/ZClipboardManager)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square&logo=tauri)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Rust](https://img.shields.io/badge/Rust-stable-CE422B?style=flat-square&logo=rust)](https://www.rust-lang.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue?style=flat-square)](LICENSE)

</div>

---

## Features

- **Captures what you copy**: text, links, code, HTML and images, checked every 500 ms with native clipboard APIs (no `xclip`, `xsel` or `wl-clipboard` needed)
- **Sorted by type**: every item is classified as text, link, code, HTML or image, with live counts per type in the sidebar
- **Keyboard first**: open it with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>, move with the arrow keys, press <kbd>Enter</kbd> to copy, start typing to search
- **Search**: a plain substring search over the full text of every item (images are found by their size, not their pixel data)
- **No duplicates**: an item is stored once, by its SHA-256 hash over the full text or every pixel of the image. Copying it again moves it back to the top
- **Favourites**: keep items for good; favourites are never pruned and survive "Clear history"
- **Undo**: deleting an item or clearing the history can be undone for a few seconds
- **Images**: small thumbnails with their size; the full image is only loaded when you copy it back
- **Password managers respected**: items marked as secret by a password manager are not saved (see Privacy)
- **Pause capture** from the tray menu or the sidebar, for when you copy something you do not want kept
- **Configurable shortcut**: record a new one in Settings; it is checked and registered right away
- **System tray**: closing the window hides it, capture keeps running; Quit is in the tray menu
- **Light and dark themes**, or follow the system
- **History size**: keep between 50 and 2 000 items; the whole history can be scrolled and searched

---

## Platform Support

| Feature | Windows 10/11 | macOS 12+ | Linux (X11) | Linux (Wayland) |
|---|:---:|:---:|:---:|:---:|
| Clipboard monitoring | ✅ | ✅ | ✅ | ⚠️ needs data-control (see below) |
| Image capture | ✅ | ✅ | ✅ | ⚠️ same as above |
| System tray | ✅ | ✅ | ✅ | ✅ with an AppIndicator host |
| Global shortcut | ✅ | ✅ | ✅ | ⚠️ only while an X11/XWayland app has focus |
| Skips password-manager secrets | ✅ | ✅ | ✅ KDE hint | ✅ KDE hint |
| Title bar layout | Right-side controls | Left-side traffic lights | Right-side controls | Right-side controls |

> **Wayland:** reading the clipboard in the background needs a compositor with the `wlr-data-control` or `ext-data-control` protocol (KDE Plasma, Sway, Hyprland and other wlroots compositors have it; GNOME does not). Without it the app falls back to the XWayland clipboard, which only sees copies made in X11 apps. The global shortcut uses X11 key grabs, so on Wayland it only fires while an XWayland window has focus; bind a desktop shortcut that runs the app instead, or use the tray icon.

---

## Getting Started

### Prerequisites

<details>
<summary><strong>Windows</strong></summary>

- [Node.js 20+](https://nodejs.org)
- [pnpm](https://pnpm.io) — `npm install -g pnpm`
- [Rust stable](https://rustup.rs)
- [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (pre-installed on Windows 11; installer available for Windows 10)

</details>

<details>
<summary><strong>macOS</strong></summary>

```bash
# Xcode Command Line Tools
xcode-select --install

# Homebrew (if needed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Node.js and pnpm
brew install node
npm install -g pnpm

# Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

</details>

<details>
<summary><strong>Linux — Debian / Ubuntu</strong></summary>

```bash
sudo apt update
sudo apt install -y \
  libwebkit2gtk-4.1-dev build-essential curl wget \
  libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev

# Node.js via fnm
curl -fsSL https://fnm.vercel.app/install | bash
fnm use --install-if-missing 20
npm install -g pnpm

# Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

</details>

<details>
<summary><strong>Linux — Arch / EndeavourOS / Manjaro</strong></summary>

```bash
sudo pacman -S --needed \
  webkit2gtk-4.1 base-devel curl wget openssl \
  gtk3 libayatana-appindicator librsvg appmenu-gtk-module

sudo pacman -S nodejs npm
npm install -g pnpm

curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

</details>

<details>
<summary><strong>Linux — Fedora / RHEL</strong></summary>

```bash
sudo dnf install -y \
  webkit2gtk4.1-devel openssl-devel curl wget \
  libappindicator-gtk3-devel librsvg2-devel

sudo dnf install nodejs
npm install -g pnpm

curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

</details>

---

### Build from Source

```bash
# 1 — Clone
git clone https://github.com/TheHolyOneZ/ZClipboardManager.git
cd ZClipboardManager

# 2 — Install JS dependencies  (pnpm — NOT npm)
pnpm install

# 3 — Development mode  (hot-reload frontend + Rust rebuild on change)
pnpm tauri dev

# 4 — Production build
pnpm tauri build
```

> **Output locations after `pnpm tauri build`:**
> | Platform | Location | Format |
> |---|---|---|
> | Linux | `src-tauri/target/release/bundle/` | `.deb` `.rpm` `.AppImage` |
> | macOS | `src-tauri/target/release/bundle/` | `.dmg` `.app` |
> | Windows | `src-tauri/target/release/bundle/` | `.exe` (NSIS) `.msi` |

---

## Usage

| Action | How |
|---|---|
| **Show or hide** | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> from anywhere (or the shortcut you set), or click the tray icon |
| **Move** | <kbd>↑</kbd> <kbd>↓</kbd>, <kbd>Page Up</kbd> <kbd>Page Down</kbd>, <kbd>Home</kbd> <kbd>End</kbd> |
| **Copy** | <kbd>Enter</kbd> copies the selected item. Double-click or the copy button work too. The window stays open unless you turn on **Hide after copying with Enter** |
| **Search** | Just start typing, or <kbd>Ctrl</kbd>+<kbd>F</kbd>. <kbd>Esc</kbd> clears the search |
| **Filter by type** | Click a type in the sidebar |
| **Favourite** | <kbd>Ctrl</kbd>+<kbd>D</kbd>, or the star button on a row |
| **Delete** | <kbd>Del</kbd>, or the bin button on a row. <kbd>Ctrl</kbd>+<kbd>Z</kbd> or **Undo** brings it back |
| **Hide** | <kbd>Esc</kbd> (with an empty search) or the close button. Capture keeps running |
| **Pause capture** | **Pause capture** in the sidebar or the tray menu |
| **Settings** | <kbd>Ctrl</kbd>+<kbd>,</kbd> or the gear in the title bar |
| **Quit** | Tray icon menu, **Quit** |

On macOS use <kbd>Cmd</kbd> where the table says <kbd>Ctrl</kbd>.

---

## Configuration

Open **Settings** (<kbd>Ctrl</kbd>+<kbd>,</kbd>) to change:

| Setting | Default | What it does |
|---|---|---|
| Keep up to | `500` | How many items are kept (50 to 2 000). Older ones drop off at the next copy; favourites always stay |
| Show and hide this window | `Ctrl+Shift+V` | Click the keys and press a new combination. It needs Ctrl, Alt, Shift or Super (function keys work alone). If another app already uses it, you are told and the old one stays |
| Hide after copying with Enter | off | <kbd>Enter</kbd> copies and hides the window; <kbd>Shift</kbd>+<kbd>Enter</kbd>, double-click and the copy button still keep it open. On Wayland the shortcut may not bring the window back, so use the tray icon |
| Start hidden | off | The app starts in the tray without opening the window |
| Theme | System | System, Light or Dark |

Settings also has **Clear history** (favourites stay) and **Clear everything**. Both ask first and can be undone for a few seconds.

---

## Privacy

Your history stays on your computer and is never sent anywhere. It is stored **as plain text** (images as PNG data) in an SQLite database:

| Platform | Path |
|---|---|
| Linux | `~/.local/share/clipboard-manager/history.db` |
| macOS | `~/Library/Application Support/clipboard-manager/history.db` |
| Windows | `%APPDATA%\clipboard-manager\history.db` |

On Linux and macOS the folder is created readable only by you (`0700`) and the database file as `0600`. The file is not encrypted, so anyone who can read your user files can read your history. Deleted items are overwritten in the database file (`secure_delete`).

Items a password manager marks as secret are not saved: `org.nspasteboard.ConcealedType` and `TransientType` on macOS, `ExcludeClipboardContentFromMonitorProcessing`, `Clipboard Viewer Ignore` and `CanIncludeInClipboardHistory = 0` on Windows, and `x-kde-passwordManagerHint` on Linux (set by KeePassXC and KDE apps). A password manager that sets none of these is captured like any other app, so use **Pause capture** when in doubt.

---

## Architecture

```
ZClipboardManager/
├── src/                            # React + TypeScript frontend
│   ├── App.tsx                     # Layout, keyboard model, actions
│   ├── components/
│   │   ├── TitleBar.tsx            # Custom title bar, window buttons
│   │   ├── Sidebar.tsx             # Type filters with counts, pause capture
│   │   ├── SearchField.tsx         # Search input
│   │   ├── HistoryList.tsx         # Rows, selection, empty and loading states
│   │   ├── KeyStrip.tsx            # Keyboard hints under the list
│   │   ├── SettingsDialog.tsx      # Settings, shortcut recorder, clear history
│   │   ├── AboutDialog.tsx         # Version, data location, keyboard reference
│   │   └── ui/                     # Buttons, switch, segmented control, dialog, toasts
│   ├── hooks/                      # History paging and live updates, search debounce
│   ├── lib/                        # IPC wrappers, formatting, motion (GSAP)
│   ├── styles/                     # Design tokens and base styles
│   └── dev/mock.ts                 # Browser mock backend (dev server only)
└── src-tauri/src/                  # Rust backend
    ├── lib.rs                      # Tauri setup, tray, window toggle, pause
    ├── hotkey.rs                   # Global shortcut parsing and registration
    ├── clipboard_monitor.rs        # 500 ms polling, change detection
    ├── concealed.rs                # Password-manager secret markers per platform
    ├── media.rs                    # Previews, hashing, PNG and thumbnails
    ├── storage.rs                  # SQLite (parameterised), paging, undo trash
    └── commands.rs                 # IPC commands for the frontend
```

Run the frontend alone in a browser with `pnpm dev`: outside Tauri it loads a mock backend with sample data (`?empty`, `?loading`, `?error`, `?paused` and `?hide` switch states). `cargo test` in `src-tauri` runs the Rust tests.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop runtime | [Tauri v2](https://tauri.app) |
| Frontend | [React 19](https://react.dev) + [TypeScript 5](https://www.typescriptlang.org) |
| Build tool | [Vite 7](https://vite.dev) |
| Package manager | [pnpm](https://pnpm.io) |
| Styling | CSS Modules on one token file (light and dark themes) |
| Motion | [GSAP](https://gsap.com) |
| Icons | [Lucide](https://lucide.dev) |
| Fonts | [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) and [Recursive Mono](https://www.recursive.design), self-hosted via Fontsource |
| Clipboard access | [arboard](https://github.com/1Password/arboard), native X11 / Wayland / AppKit / WinAPI |
| Database | SQLite via [rusqlite](https://github.com/rusqlite/rusqlite) (bundled) |
| Hashing | SHA-256 via [sha2](https://github.com/RustCrypto/hashes) |
| Image encoding | [image](https://github.com/image-rs/image) crate |

---

## License

GPL-3.0, see [LICENSE](LICENSE). © TheHolyOneZ

---

<div align="center">
  <sub>Built with Tauri, React, and Rust</sub>
</div>
