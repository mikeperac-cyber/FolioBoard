# Atelier Studio v4: Ultimate Customizable Whiteboard & 20-Feature Suite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build 20 high-craft tools and deep customization features into Atelier Whiteboard while optimizing pointer-move rendering performance and production Vite bundle size.

**Architecture:** Extend `CanvasElement` in `src/types/whiteboard.ts` with 4 new primitives (`mindmap`, `code-block`, `embed-card`, `stamp`), pro styling/grouping/locking metadata on `BaseElement`, and connector routing/caps. Pair pure, unit-tested TypeScript services (`studioCustomization`, `layoutOperations`, `mindMapEngine`, `embedAndCodeEngine`, `commandAndSearch`) with focused UI components, DOM-ref pointer tracking, and lazy-loaded modals.

**Tech Stack:** React 19, TypeScript 5.7, Tailwind CSS 4, Framer Motion 12, Lucide React, Vitest 3, Vite 6.

**Spec:** `C:\Users\MIKE\Documents\WHITEBOARD\docs\superpowers\specs\2026-11-24-atelier-v4-studio-ultimate-design.md`

## Global Constraints

- Preserve all 21 existing tests (`FEATURE_TOGGLES` = 20, `DESIGNER_WIDGETS` = 10, `AI_PROVIDERS` = 25, `BOARD_TEMPLATES` = 55 across 11 categories, `atelier-whiteboard-v1` and `atelier_board_v2_*` compatibility).
- Zero new npm dependencies.
- All new elements, rotation, opacity, and connector routing/caps serialize cleanly in `exportCanvasToSvg` and sync via `MultiplayerSessionClient`.
- Enforce strict `https:` + allowlisted iframe host validation in `sanitizeEmbedUrl`.
- Initial Vite JS entry chunk < 500 kB with zero chunk-size warnings.

## Review Focus

- **XSS / unsafe URL in `EmbedCardElement`:** `sanitizeEmbedUrl` rejects `javascript:`, `data:`, `http://127.0.0.1`, returning `{ safeUrl: null, embedUrl: null, provider: 'invalid' }` (pinned in `v4-ultimate.test.ts`).
- **Locked element protection:** `alignElements`, `distributeElements`, `matchElementSizes`, `tidyGridElements`, and `filterDeletableIds` never move or delete `locked: true` elements (pinned in `v4-ultimate.test.ts`).
- **Cyclic/orphan Mind-Map graphs:** `tidyMindMapTree` handles cycles (`A -> B -> A`) and disconnected nodes without infinite loops or `NaN` coordinates (pinned in `v4-ultimate.test.ts`).
- **Empty/degenerate bounds:** `fitBoundsToViewport` and `computeDynamicMinimapBounds` return finite clamped viewports and non-zero minimap spans (pinned in `v4-ultimate.test.ts`).
- **Overlapping elbow/straight connectors:** `computeConnectorCurve` produces valid SVG paths without `NaN` when elements share exact coordinates (pinned in `v4-ultimate.test.ts`).

---

### Task 1: Foundation Types & Customization Studio Service
- **Files:** `src/types/whiteboard.ts`, `src/services/studioCustomization.ts`
- **Interfaces:** `StudioThemeId`, `CanvasGridPattern`, `StudioCustomizationConfig`, `STUDIO_THEMES`, `extractElementStyle`, `applyElementStyle`, `loadCustomizationConfig`, `saveCustomizationConfig`.

### Task 2: Geometry, Connector Routing, Viewport Fit & Dynamic Minimap
- **Files:** `src/utils/geometry.ts`
- **Interfaces:** `computeConnectorCurve(..., routing?)`, `buildCurveBetweenPortAndPoint(..., routing?)`, `isConnectorInViewport`, `fitBoundsToViewport`, `computeDynamicMinimapBounds`, `snapRotationAngle`.

### Task 3: Pro Layout Engine & Mind-Map Tree Engine
- **Files:** `src/services/layoutOperations.ts`, `src/services/mindMapEngine.ts`
- **Interfaces:** `alignElements`, `distributeElements`, `matchElementSizes`, `tidyGridElements`, `groupElements`, `ungroupElements`, `expandSelectionWithGroups`, `toggleLockElements`, `filterDeletableIds`, `reorderElementsZ`, `createMindMapChild`, `createMindMapSibling`, `tidyMindMapTree`.

### Task 4: Embed Sanitizer, Code Tokenizer, Stamps, Command Search & Analytics
- **Files:** `src/services/embedAndCodeEngine.ts`, `src/services/commandAndSearch.ts`
- **Interfaces:** `sanitizeEmbedUrl`, `tokenizeCodeLines`, `STUDIO_STAMPS`, `searchCanvasElements`, `replaceCanvasText`, `computeBoardAnalytics`, `fuzzyFilterCommands`.

### Task 5: SVG Export Upgrade & Full v4 Test Suite
- **Files:** `src/utils/exportBoard.ts`, `src/__tests__/v4-ultimate.test.ts`
- **Verify:** `npm test` passes all existing + new v4 tests.

### Task 6: Canvas Element Cards, Rulers, Context Menu & Optimized `CanvasStage`
- **Files:** `src/components/canvas/MindMapNodeCard.tsx`, `CodeBlockCard.tsx`, `EmbedCard.tsx`, `StampBadgeCard.tsx`, `CanvasRulers.tsx`, `CanvasContextMenu.tsx`, `MinimapAndHud.tsx`, `CanvasStage.tsx`.

### Task 7: Studio Inspector, Layers/Bookmarks, Customization Modal, Spotlight, Find/Replace & Stats
- **Files:** `src/components/inspector/PropertiesInspector.tsx`, `LayersOutlinePanel.tsx`, `CustomizationStudioModal.tsx`, `src/components/modals/CommandPaletteModal.tsx`, `FindReplaceBar.tsx`, `ShortcutsAndStatsModal.tsx`.

### Task 8: App Integration, Code-Splitting & Polish
- **Files:** `vite.config.ts`, `src/data/templateMeta.ts`, `src/components/topbar/TopBar.tsx`, `src/components/toolbar/BottomDock.tsx`, `src/App.tsx`, `src/index.css`.

### Task 9: Final Tests, Build Check & Live Browser Audit
- **Verify:** `npm test`, `npm run build`, and live browser check against running preview/dev server.
