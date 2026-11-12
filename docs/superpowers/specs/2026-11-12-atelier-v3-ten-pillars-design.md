# Atelier Studio v3: Ten-Pillar Suite Design Spec

## 1. Intent & Why

Upgrade **Atelier** (`C:\Users\MIKE\Documents\WHITEBOARD`, Web + Tauri v2 Windows `.exe`) from a single-room collaborative whiteboard with generative AI visuals into a full end-to-end visual product studio spanning **all 10 capabilities**:

1. **Vision-Powered Photo / Screenshot → Editable Canvas Decompiler**
2. **Chained "AI Agent Nodes" on the Canvas (Visual AI Pipelines)**
3. **Clickable Multi-Screen Prototype Player**
4. **Multi-Board Workspace Home, Folders & Named Snapshots**
5. **Voice-to-Canvas ("Speak to Draw") & Live Room Audio Huddles**
6. **Smart Kanban Swimlanes, Auto-Layout Containers & Data Tables**
7. **2-Way Codebase & Design-System Sync (Full React + Tailwind Export & JSX Import)**
8. **Async Review Mode: Spatial Pin Comments, `@Mentions`, Emoji Stamps & Voice Notes**
9. **Time-Travel Replay Scrubber & Visual Canvas Branching**
10. **PDF / Slide Deck / Live URL Importer & Multi-Page PDF Deck Export**

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Every pillar works both **online** (with any of the 25 AI providers, Browser Sign-In, or WebSocket rooms) and **offline / zero-key** (deterministic local analyzers, BroadcastChannel sync, `localStorage` workspace persistence, and native Windows `.exe` support).
- New canvas primitives (`agent-node`, `swimlane`, `comment-pin`) integrate cleanly into the `CanvasElement` union so selection, undo/redo, `.atelier` export, SVG export, and WebSocket multiplayer sync work automatically.
- Keep zero heavy native/WASM binary dependencies so `npm test`, `tsc -b && vite build`, and `npx tauri build --no-sign` stay fast and reliable on Windows.

### Non-Goals
- Hosted multi-tenant cloud database authentication (boards persist locally in Indexed/structured storage + `.atelier` files and sync across live rooms via WebSockets).
- Full raster OCR neural network weights bundled in client JS (offline Vision Decompiler uses connected color/luminance region segmentation + caption/layout heuristics, upgrading seamlessly to multimodal Vision LLMs when an API key or session is active).

### Anti-Goals
- Never break backwards compatibility with v1/v2 `.atelier` files or `atelier_board_v2_*` local boards.
- Never allow SSRF requests to private, loopback, or non-`http(s)` targets in the server URL importer.
- Never allow cyclic `agent-node` graphs to loop infinitely.

## 3. Architectural Approaches Considered

1. **Approach A — External Heavy Libraries per Pillar** (`pdfjs-dist` + `jspdf` + `jszip` + `yjs` + `simple-peer` + `dagre`): Adds ~3.5 MB of bundle weight, worker path headaches inside Tauri NSIS builds, and frequent ESM/CJS Vite conflicts. *Rejected.*
2. **Approach B — Unified `CanvasElement` Architecture + Focused Domain Services (Selected)**: Extend `CanvasElement` in `src/types/whiteboard.ts` with three first-class element variants (`AgentNodeElement`, `SwimlaneElement`, `CommentPinElement`) + `hotspotTrigger` on `ConnectorElement`, backed by 9 focused, unit-tested service modules under `src/services/` and lightweight native browser APIs (`SpeechRecognition`, `MediaRecorder`, `RTCPeerConnection`, `CanvasRenderingContext2D`, pure PDF-1.4 serializer). *Selected for speed, testability, zero bundle bloat, and seamless Tauri `.exe` compatibility.*
3. **Approach C — Separate Sub-Apps / Routes per Feature**: Forces users out of the infinite canvas into isolated pages. *Rejected because Atelier's magic is doing ideation, AI chaining, prototyping, critique, and code sync on one shared canvas.*

## 4. Module & Data Model Decisions

- **Workspace & Snapshots (`src/services/workspaceStore.ts`)**: Stores `WorkspaceFolder[]` and `WorkspaceBoardMeta[]` under `atelier_workspace_index_v3`, keyed by `boardId`, with named `BoardSnapshot[]` checkpoints and auto-generated SVG mini-previews.
- **Time-Travel & Branching (`src/services/timeTravel.ts`)**: Captures `TimelineKeyframe[]` (capped at 100 frames per board), supports forking named `CanvasBranch`es from any keyframe, computes `BranchDiffSummary` (`addedIds`, `modifiedIds`, `removedIds`), and merges branches deterministically by `updatedAt`.
- **Vision Decompiler (`src/services/visionDecompiler.ts`)**: Segments `Uint8ClampedArray` RGBA buffers into bounding boxes + dominant hex colors and optionally enriches via Vision LLM (`openai`, `gemini`, `anthropic`, `openrouter`), emitting editable `ShapeElement`s, `StickyElement`s, and `ConnectorElement`s.
- **AI Agent Nodes (`src/services/agentPipelineRunner.ts`)**: Runs topological DAG execution (`topologicalSortAgentChain` with cycle detection) across `AgentNodeElement`s wired via `ConnectorElement`s, passing upstream sticky/shape/agent outputs into each node's selected provider (1 of 25) and model.
- **Smart Swimlanes & Tables (`src/services/autoLayoutEngine.ts`)**: `SwimlaneElement` (`kind: 'kanban' | 'table'`) auto-stacks overlapping cards into columns on drag-end, updates status prefixes, and round-trips CSV.
- **Prototype Player (`src/services/prototypeGraph.ts`)**: Traverses `ConnectorElement` transitions (`hotspotTrigger?: 'click' | 'primary-cta' | 'secondary-cta'`) between `FrameElement`, `UIPreviewElement`, and `ShapeElement` screens inside an interactive modal player with history breadcrumbs.
- **Async Pin Comments (`src/services/commentThreads.ts`)**: `CommentPinElement` stores threaded `CommentReply[]`, parsed `@mentions`, emoji `reactions`, `resolved` state, and optional short `audioDataUrl` voice notes.
- **Voice-to-Canvas & Audio Huddles (`src/services/voiceAndHuddle.ts`)**: Maps spoken push-to-talk transcripts into `AIAssistIntent` or tool switches, and signals WebRTC audio peer connections over `/ws-whiteboard` (`rtc-signal`, `huddle-state`).
- **2-Way Code Sync (`src/services/codebaseSync.ts`)**: Extracts live palette/typography/spacing widget tokens + screens into a multi-file React + Tailwind project (`package.json`, `src/tokens.css`, `src/App.tsx`, `src/components/*.tsx`), writes to disk via File System Access API or JSON bundle download, and parses `.tsx`/`.jsx` files back into editable canvas elements.
- **PDF / URL Importer & Multi-Page PDF Export (`src/services/documentDeckEngine.ts`)**: Safe `/api/import/url` HTML heading/CTA parser (blocking private/loopback IPs), client-side PDF page/text stream importer (`extractSlidesFromPdfBytes`), and pure vector PDF-1.4 multi-slide exporter (`generateMultiPagePdfBytes`).
