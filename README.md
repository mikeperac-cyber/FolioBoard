# FolioBoard — Infinite Whiteboard for Design, Lessons & Meetings

A local-first, collaborative infinite canvas built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, **Tauri v2**, and a built-in **WebSocket + BroadcastChannel Multiplayer Engine**.

## Highlights

- **Infinite Canvas & Precision Tools**:
  - Smooth pan & cursor-anchored zoom, Magic Ink hand-drawn shape recognition, Redline spacing & distance measurements (`Alt+M`), Presentation Spotlight dimmer (`Alt+S`), Precision pixel rulers (`Shift+R`), Keyboard Arrow nudge (`1px`/`10px`), Flip H/V, and Smart Selection Filters.
- **18 Interactive Studio Widgets (Design · Lessons · Meetings)**:
  - **Design**: WCAG Contrast Lab, Color Harmony Studio, Modular Type Scale, Spatial 4/8pt Grid, Device Artboard Spawner, Design Critique Scorecard, Artboard & Ratio Sizer, Motion & Bezier Lab, UX Microcopy Deck, AI Co-Designer.
  - **Lessons**: Interactive Flashcards, Lesson Objectives & Rubric Checklist, Math & Equation Formula Renderer.
  - **Meetings**: Meeting Agenda & Timeboxer, Action Items & Owners, Confidence & Fist-of-Five Poll, Critique & Sprint Timer, Team Dot Voting Poll.
- **Reusable Component Library & 55 Templates**:
  - Save multi-element symbols with internal connectors, auto-cluster stickies by color, export to SVG, 2x PNG, Multi-Page PDF Deck, React/Tailwind code, Markdown minutes/study guides, or portable `.folio` board files.
- **Windows Desktop & Microsoft Store Ready**:
  - Includes hardened CSP, `.folio` / `.atelier` file associations, full workspace backup & privacy controls, NSIS installer, and MSIX Store packaging (`npm run store:msix`).

## Getting Started

```bash
npm install
npm run dev
```

Build the Windows desktop app and Microsoft Store MSIX package:

```bash
npm run desktop:build
npm run store:msix
```
