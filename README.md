<div align="center">

<img src="image.png" alt="Clipboard Manager Screenshot" width="680" style="border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,0.5);" />

<br/>
<br/>

# Clipboard Manager

**A modern, cross-platform clipboard manager built with Tauri v2, React, and Rust.**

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

- **Real-time capture** — monitors your clipboard every 500 ms using native OS APIs (no external tools required)
- **Text, URLs, code, HTML and images** — automatically classifies every item by content type
- **Smart deduplication** — SHA-256 hashing ensures the same content is never stored twice
- **Full-text search** — debounced search across all stored items
- **Favorites** — star items to pin them and protect them from pruning
- **One-click re-copy** — hover any card and click **Copy** to restore it to the clipboard instantly
- **System tray** — lives in your tray, always out of your way
- **Global shortcut** — <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> (configurable) to summon the window from anywhere
- **Glassmorphism UI** — translucent dark interface with platform-native blur effects
- **Platform-aware title bar** — traffic lights on the left for macOS, slim controls on the right for Windows/Linux
- **Persistent history** — SQLite database survives restarts, stores up to 2 000 items (configurable)

---

## Platform Support

| Feature | Windows 10/11 | macOS 12+ | Linux (X11) | Linux (Wayland) |
|---|:---:|:---:|:---:|:---:|
| Clipboard monitoring | ✅ | ✅ | ✅ | ✅ |
| Image capture | ✅ | ✅ | ✅ | ✅ |
| System tray | ✅ | ✅ | ✅ | ✅ |
| Global shortcut | ✅ | ✅ | ✅ | ✅ |
| Window blur / vibrancy | ✅ Acrylic | ✅ NSVisualEffect | CSS fallback | CSS fallback |
| Native title bar layout | Right-side controls | Left-side traffic lights | Right-side controls | Right-side controls |

> **Linux note:** The app uses `arboard` which communicates directly with X11 or Wayland — no `xclip`, `xsel`, or `wl-clipboard` installation required.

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
| **Open / close** | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> from anywhere, or click the tray icon |
| **Search** | Type in the search bar — results update as you type |
| **Filter by type** | Click a category in the left sidebar |
| **Copy an item** | Hover a card → click **Copy** |
| **Favorite an item** | Hover a card → click the ⭐ button |
| **Delete an item** | Hover a card → click the 🗑 button |
| **Settings** | Click ⚙ in the title bar |
| **Quit** | Right-click the tray icon → Quit |

---

## Configuration

Open **Settings** (⚙ in the title bar) to configure:

| Setting | Default | Description |
|---|---|---|
| Max items stored | `500` | History size before oldest items are pruned (50–2000) |
| Global shortcut | `Ctrl+Shift+V` | Keyboard combination to toggle the window |
| Start minimized | off | Launch silently into the tray on login |
| Sound on capture | off | Play a click sound when a new item is saved |

**Database location:**

| Platform | Path |
|---|---|
| Linux | `~/.local/share/clipboard-manager/history.db` |
| macOS | `~/Library/Application Support/clipboard-manager/history.db` |
| Windows | `%APPDATA%\clipboard-manager\history.db` |

---

## Architecture

```
clipboard-manager/
├── src/                            # React + TypeScript frontend
│   ├── components/
│   │   ├── TitleBar.tsx            # Platform-aware title bar
│   │   ├── Sidebar.tsx             # Category filter navigation
│   │   ├── SearchBar.tsx           # Debounced search input
│   │   ├── ClipboardList.tsx       # Scrollable item list
│   │   ├── ClipboardCard.tsx       # Item card with hover actions
│   │   └── SettingsPanel.tsx       # Settings modal
│   ├── hooks/
│   │   ├── useClipboardHistory.ts  # Tauri event listener + CRUD
│   │   └── useSearch.ts            # Debounced search state
│   ├── styles/
│   │   ├── globals.css             # CSS custom properties + Inter font
│   │   └── glass.css               # Glassmorphism utility classes
│   └── types/clipboard.ts          # Shared TypeScript types
└── src-tauri/                      # Rust backend
    └── src/
        ├── main.rs                 # Entry point
        ├── lib.rs                  # Tauri setup: tray, shortcuts, vibrancy
        ├── clipboard_monitor.rs    # 500 ms polling → Tauri events
        ├── storage.rs              # SQLite CRUD (fully parameterized)
        └── commands.rs             # IPC commands exposed to frontend
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop runtime | [Tauri v2](https://tauri.app) |
| Frontend | [React 19](https://react.dev) + [TypeScript 5](https://www.typescriptlang.org) |
| Build tool | [Vite 7](https://vite.dev) |
| Package manager | [pnpm](https://pnpm.io) |
| Styling | CSS Modules + custom glassmorphism design system |
| Icons | [Lucide React](https://lucide.dev) |
| Font | [Inter](https://rsms.me/inter/) via @fontsource |
| Clipboard access | [arboard](https://github.com/1Password/arboard) — native X11 / Wayland / AppKit / WinAPI |
| Database | SQLite via [rusqlite](https://github.com/rusqlite/rusqlite) (bundled) |
| Hashing | SHA-256 via [sha2](https://github.com/RustCrypto/hashes) |
| Image encoding | [image](https://github.com/image-rs/image) crate |
| Window effects | [window-vibrancy](https://github.com/tauri-apps/window-vibrancy) |

---

## License

GPL-3.0 — see [LICENSE](LICENSE) for details. © TheHolyOneZ

---

<div align="center">
  <sub>Built with Tauri, React, and Rust</sub>
</div>
