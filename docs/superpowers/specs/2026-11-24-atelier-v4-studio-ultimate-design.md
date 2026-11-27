# Atelier Studio v4: Ultimate Customizable Whiteboard & 20-Feature Suite — Design Spec

## 1. Intent & Why

Elevate **Atelier** (`C:\Users\MIKE\Documents\WHITEBOARD`) into an ultra-premium, deeply customizable, zero-lag collaborative design whiteboard and visual studio by delivering **20 new high-craft tools & customization capabilities** while optimizing runtime rendering and production bundle size.

## 2. The 20 New Features

1. **Spotlight Command Palette (`Ctrl/Cmd+P` / `Ctrl/Cmd+Shift+K`)**: Instant fuzzy launcher for every tool, studio theme, grid pattern, camera bookmark, action, and canvas element jump.
2. **Floating Properties Inspector (`PropertiesInspector`)**: Precision numeric `X / Y / W / H / Rot°`, opacity slider, corner radius, border style (`solid` / `dashed` / `dotted`), shadow presets (`none` / `soft` / `elevated` / `glow`), font size, connector routing, and end-caps.
3. **Pro Layout Engine (Align, Distribute, Match Size, Tidy Grid)**: 6-axis alignment, horizontal/vertical even distribution, width/height matching, and tidy auto-grid packing for multi-selections.
4. **Element Grouping (`Ctrl+G` / `Ctrl+Shift+G`) & Element Locking (`Ctrl+Shift+L`)**: Group selection expansion, lock badges, and protection against accidental drag/resize/delete.
5. **Z-Order Layer Controls (`[` / `]` / `Shift+[` / `Shift+]`)**: Bring to Front, Bring Forward, Send Backward, Send to Back across all canvas elements.
6. **Layers, Frames & Camera Bookmarks Outline (`Ctrl+Shift+O`)**: Collapsible left outline panel with live element search, click-to-focus, lock toggles, and named viewport bookmarks.
7. **8 Curated Studio Surface Themes**: `alabaster`, `obsidian`, `blueprint`, `parchment`, `sage`, `midnight`, `nordic`, and `champagne` with customizable studio accent color (`--atelier-accent`).
8. **5 Customizable Canvas Grid Patterns + Precision Pixel Rulers (`Shift+R`)**: `dots`, `graph`, `isometric`, `ruled`, `blank` with configurable spacing (`16 / 24 / 32 / 48px`), opacity, and viewport-synced top/left pixel rulers with live cursor hairlines.
9. **Customizable Floating Dock**: Pin/hide individual tools, switch between `bottom` / `left` dock placement and `comfortable` / `compact` density.
10. **Custom Brand Color Palettes**: Create, edit, and delete named custom palettes that appear directly inside the contextual style bar and inspector.
11. **Style Eyedropper & Format Painter (`Y` / `Alt+C` / `Alt+V`)**: Sample color, stroke, fill, opacity, border style, corner radius, shadow preset, and connector routing from any element and apply it to others.
12. **Laser Pointer Presentation Tool (`K`)**: Ephemeral glowing SVG laser trail with ~900ms decay for live walkthroughs without polluting undo history.
13. **Orthogonal Elbow & Straight Connector Routing + End Caps**: Switch connectors between `curved` (Bezier), `elbow` (90° orthogonal), and `straight` with `arrow`, `diamond`, `dot`, or `none` start/end caps.
14. **Interactive Rotation Handle**: Top-center rotation grip on selected elements with live degree badge and 15° `Shift`-snap.
15. **Mind-Map Tree Node (`X`) & 1-Click Tidy Tree**: Hierarchical root/branch/leaf nodes with `Tab` child spawning, `Enter` sibling spawning, and deterministic cycle-safe BFS layout.
16. **Syntax-Highlighted Code Block Card (`J`)**: Multi-language (`typescript`, `python`, `html`, `sql`, `json`, `mermaid`) code card with line numbers, light/dark toggle, inline editor, and one-click copy.
17. **Rich Web Embed & Link Bookmark Card (`U`)**: HTTPS-sanitized link card with strict allowlisted iframe preview (`youtube.com`, `youtu.be`, `figma.com`, `loom.com`, `codepen.io`, `vimeo.com`) and editable title/notes.
18. **Vector Stamp & Reaction Stickers (`Alt+I`)**: 10 crisp studio vector stamps (`approved`, `priority-p0`, `question`, `idea`, `ship-it`, `blocked`, `perfect-100`, `star`, `fire`, `heart`).
19. **Find & Replace on Canvas (`Ctrl+F`) + Right-Click Context Menu**: Live text search across stickies, shapes, frames, mind-maps, code blocks, and embeds with next/prev camera jump, replace/replace-all, and glassmorphic context menu.
20. **Zen Focus Mode (`Shift+Z`), Fit Board (`Shift+1` / `Shift+2`), Dynamic Auto-Fitting Minimap, Keyboard Shortcuts & Live Board Analytics (`?`)**: Distraction-free chrome toggle, smart zoom-to-fit, interactive pan-capable minimap, cheat sheet, and live board word/element telemetry.

## 3. Architecture & Performance Optimizations

- **Zero-Re-render Cursor Tracking**: Own-cursor badge and ruler crosshairs update via DOM `ref.style.transform` instead of React state on every `pointermove`.
- **Spatial Connector Culling**: Connectors whose source and target bounds lie outside the expanded camera frustum are skipped when `viewportCulling` is active.
- **Bundle Splitting**: Lazy-load all secondary modals/drawers via `React.lazy`, extract `BOARD_TEMPLATE_COUNT` into `src/data/templateMeta.ts` so `TopBar` never eagerly imports `templateCatalogPart1/2`, and configure `manualChunks` in `vite.config.ts`.
- **Debounced Local Persistence**: Debounce `localStorage` serialization alongside workspace index updates to prevent main-thread hitching on dense boards.
