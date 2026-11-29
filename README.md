<div align="center">

<img src="src-tauri/icons/128x128@2x.png" alt="FolioBoard logo" width="96" height="96" />

# FolioBoard

**A fast, local-first infinite whiteboard for design, lessons, and meetings.**

[![Release](https://img.shields.io/github/v/release/mikeperac-cyber/FolioBoard?style=flat-square&color=6366f1&label=Release)](https://github.com/mikeperac-cyber/FolioBoard/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20%7C%20Web-8b5cf6?style=flat-square)](https://github.com/mikeperac-cyber/FolioBoard/releases/latest)
[![Stack](https://img.shields.io/badge/Built%20with-Tauri%20v2%20%C2%B7%20React%2019%20%C2%B7%20TypeScript-d946ef?style=flat-square)](#tech-stack)
[![Tests](https://img.shields.io/badge/Tests-46%20passing-10b981?style=flat-square)](#development)
[![Privacy](https://img.shields.io/badge/Privacy-Offline--First%20%C2%B7%20Zero%20Telemetry-0ea5e9?style=flat-square)](PRIVACY.md)

[Download for Windows](https://github.com/mikeperac-cyber/FolioBoard/releases/latest) · [Features](#why-folioboard) · [18 Widgets](#18-interactive-studio-widgets) · [Shortcuts](#keyboard-shortcuts) · [Development](#development) · [Privacy](PRIVACY.md)

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/04-folioboard-dark-mode-canvas.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/01-folioboard-studio-canvas.png" />
  <img src="docs/screenshots/01-folioboard-studio-canvas.png" alt="FolioBoard Infinite Whiteboard Canvas" width="100%" />
</picture>

</div>

---

## Visual Tour

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/04-folioboard-dark-mode-canvas.png" alt="Obsidian Dark Theme" />
      <p align="center"><strong>8 Surface Themes &amp; Obsidian Dark</strong><br /><sub>WCAG Contrast Lab, Color Harmony Studio, magnetic connectors &amp; live minimap.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/02-folioboard-widgets-drawer.png" alt="18 Interactive Studio Widgets" />
      <p align="center"><strong>18 Interactive Studio Widgets</strong><br /><sub>Filterable across Design, Lessons, and Meetings—dropped directly onto the canvas.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/03-folioboard-templates-gallery.png" alt="55 Studio Templates" />
      <p align="center"><strong>55 Slide-Ready Templates</strong><br /><sub>11 disciplines with numbered Section Frames, connectors, and domain tools.</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/05-folioboard-export-and-formats.png" alt="Export & Project File Studio" />
      <p align="center"><strong>Export &amp; Code Sync Studio</strong><br /><sub>2x PNG, Vector SVG, Multi-Page PDF Deck, <code>.folio</code> files, and React + Tailwind sync.</sub></p>
    </td>
  </tr>
</table>

---

## Download & Install (Windows)

Grab the latest native desktop build from [**GitHub Releases**](https://github.com/mikeperac-cyber/FolioBoard/releases/latest):

| Package | Best For | File |
| :--- | :--- | :--- |
| **Windows Installer (NSIS)** | Direct install on Windows 10/11 (x64), Start Menu shortcut, `.folio` & `.atelier` file associations | [`FolioBoard-Setup-5.0.0-x64.exe`](https://github.com/mikeperac-cyber/FolioBoard/releases/latest) |
| **Microsoft Store Package (MSIX)** | Packaged Desktop Bridge build with unified PRI icon assets | [`FolioBoard-5.0.0-x64.msix`](https://github.com/mikeperac-cyber/FolioBoard/releases/latest) |

> **Offline-First & Private:** FolioBoard runs 100% locally with zero mandatory sign-in, zero subscriptions, and zero analytics or tracking. See [PRIVACY.md](PRIVACY.md).

---

## Why FolioBoard?

### For Designers & Product Teams
- **Infinite Precision Canvas** — Smooth cursor-anchored zoom, snap guides, pixel rulers (`Shift+R`), **Redline spacing measurements (`Alt+M`)**, arrow-key nudge (`1px` / `10px`), and instant Flip H/V.
- **Magic Ink** — Sketch rough circles, rectangles, diamonds, triangles, lines, or arrows with mouse or stylus and snap them into crisp geometric vectors.
- **Device Artboards & Handoff** — 1-click Desktop, Tablet, Mobile, Slide 16:9, and OG frames plus live CSS/Tailwind token inspection and 2-way React + Tailwind code sync.
- **Reusable Component Library** — Save multi-element selections (preserving internal connectors) as reusable symbols across boards.
- **8 Curated Studio Themes** — Switch instantly between *Alabaster Paper*, *Obsidian Dark*, *Blueprint Architect*, *Warm Parchment*, *Botanical Sage*, *Midnight Velvet*, *Nordic Slate*, and *Rose Champagne*.

### For Educators & Lessons
- **Interactive Learning Widgets** — Flip Q&A **Flashcards** with mastery tracking, **Lesson Objectives & Rubric** checklists, and a **Math & Equation Renderer** with LaTeX pretty-printing.
- **Presentation & Teaching Controls** — **Spotlight Dimmer (`Alt+S`)** to focus attention on selected elements, live laser pointer, frame-by-frame presentation deck mode, and camera bookmarks.
- **One-Click Study Guide Export** — Turn lesson frames, objectives, flashcards, and formulas into a clean Markdown study guide.

### For Meetings & Live Workshops
- **Facilitation Toolkit** — Live **Meeting Agenda & Timeboxer**, **Action Items & Owners**, **Confidence / Fist-of-Five Pulse Meter**, **Team Dot Voting**, and **Critique & Sprint Timer**.
- **Instant Organization** — Auto-cluster sticky notes by color, build radial mind maps, run Kanban boards, and export structured **Markdown Meeting Minutes** in one click.
- **Optional Real-Time Collaboration & AI** — Built-in WebSocket + BroadcastChannel multiplayer rooms, WebRTC audio huddles, and an optional BYOK (Bring Your Own Key) AI Co-Designer & Agent Pipeline.

---

## 18 Interactive Studio Widgets

| Design (10) | Lessons (3) | Meetings (5) |
| :--- | :--- | :--- |
| WCAG Contrast Lab | Interactive Flashcards | Meeting Agenda & Timeboxer |
| Color Harmony Studio | Lesson Objectives & Rubric | Action Items & Owners |
| Modular Type Scale | Math & Equation Renderer | Confidence & Fist-of-Five |
| Spatial 4/8pt Grid | | Critique & Sprint Timer |
| Device Artboard Spawner | | Team Dot Voting Poll |
| Design Critique Scorecard | | |
| Artboard & Ratio Sizer | | |
| Motion & Bezier Lab | | |
| UX Microcopy Deck | | |
| AI Co-Designer | | |

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl/Cmd + K` | Open AI Design Copilot |
| `Ctrl/Cmd + Shift + P` | Open Command Palette |
| `Alt + M` | Toggle Redline Distance & Spacing Measurements |
| `Alt + S` | Toggle Presentation Spotlight Dimmer |
| `Shift + R` | Toggle Precision Pixel Rulers |
| `Arrow` / `Shift + Arrow` | Nudge selected elements by `1px` / `10px` |
| `Ctrl/Cmd + F` | Find & Replace across canvas text |
| `Ctrl/Cmd + Z` / `Shift + Z` | Undo / Redo |
| `Space + Drag` | Pan infinite canvas |

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Desktop Runtime:** Tauri v2 (Rust) + Microsoft Edge WebView2
- **Realtime Server:** Built-in Node.js WebSocket + BroadcastChannel multiplayer relay (`server.mjs`)
- **Testing:** Vitest + jsdom (46 unit & integration tests across 5 suites)
- **Packaging:** NSIS Windows Installer + Windows SDK `makeappx.exe` / `makepri.exe` MSIX Store pipeline

---

## Development

### Prerequisites
- **Node.js 20+**
- **Rust toolchain** (for Tauri desktop builds)
- **Windows 10/11 SDK** (optional, for `npm run store:msix`)

### Run Locally

```bash
# Install dependencies
npm install

# Start web dev server (with multiplayer Vite plugin)
npm run dev

# Run TypeScript check and full test suite
npx tsc --noEmit
npm test
```

### Build Desktop & Store Packages

```bash
# Run native Tauri desktop app in dev mode
npm run desktop:dev

# Build production Windows binary & NSIS installer
npm run desktop:build

# Generate all Store PNG/ICO assets and build FolioBoard MSIX package
npm run store:msix
```

### Project Structure

```text
├── src/
│   ├── components/        # CanvasStage, TopBar, BottomDock, Inspector, Widgets & Modals
│   ├── services/          # Premium studio engine, workflows, multiplayer, voice/huddle, AI
│   ├── data/              # 18 widgets, 55 templates, settings & AI provider registries
│   ├── utils/             # Geometry, viewport culling, SVG/PNG/PDF/.folio export
│   └── __tests__/         # 46 Vitest tests covering core, v3, v4, bugfixes & v5 features
├── src-tauri/             # Rust/Tauri v2 host, CSP config, icons & MSIX manifest/assets
├── scripts/               # Automated Store icon generator & MSIX/PRI packager
├── server.mjs             # Standalone production web + WebSocket collaboration server
├── docs/                  # Screenshots & Microsoft Store submission guide
└── PRIVACY.md             # Local-first privacy policy
```

---

## Documentation & Policies

- [Privacy Policy](PRIVACY.md)
- [Microsoft Store Submission Guide](docs/MICROSOFT_STORE_SUBMISSION.md)

<div align="center">
  <br />
  <sub>Crafted with care for visual thinkers, designers, educators, and teams.</sub>
</div>
