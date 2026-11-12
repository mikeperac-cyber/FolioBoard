# Atelier — Collaborative Design Whiteboard

A slick, minimal, collaborative whiteboarding & product design space built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, and a built-in **WebSocket + BroadcastChannel Multiplayer Room Engine**.

## Highlights

- **Open Infinite Canvas & Floating Bottom Toolbox**:
  - Smooth pan & cursor-anchored zoom, Select (`V`), Hand (`H`), Freehand Bezier Pen (`P`), Highlighter (`M`), Eraser (`E`), Sticky Notes (`S`), and 7 Resizable Shapes (`Rect`, `Rounded Card`, `Ellipse`, `Decision Diamond`, `Triangle`, `Connector Arrow`, `Display Text`).
  - **Unified Color & Style Bar**: Recolor strokes, sticky notes, shapes, and widget accents at any time via studio swatches or custom color wheel, with 8-way resize handles and live `W × H` dimension pills.
- **Real Multiplayer Session Links (`?room=<sessionId>`)**:
  - Shareable room invite URLs powered by `/ws-whiteboard` WebSocket sync + instant `BroadcastChannel` multi-tab sync.
  - Named cursor pills (both your own customizable cursor and remote collaborators' spring-animated cursors) + live `/` Slash Cursor Chat bubbles.
- **10 Interactive Designer Widgets**:
  1. WCAG Contrast Lab (AA/AAA)
  2. Color Harmony Studio
  3. Modular Type Scale Calculator
  4. Spatial 4/8pt Grid Tokens
  5. Critique & Sprint Pomodoro Timer
  6. Team Dot Voting Poll
  7. Artboard & Aspect Ratio Sizer (spawns frames onto canvas)
  8. Motion & Cubic-Bezier Lab
  9. UX Microcopy Deck (drops stickies onto canvas)
  10. AI Co-Designer Prompt Widget
- **20 AI Provider API Key Integrations**:
  - Local key vault supporting OpenAI, Anthropic, Google Gemini, xAI Grok, Mistral, DeepSeek, Groq, Cohere, Perplexity, Together AI, Fireworks AI, OpenRouter, Hugging Face, Replicate, Cerebras, SambaNova, AI21 Labs, NVIDIA NIM, Cloudflare Workers AI, and Ollama (Local).
- **20 Functional Feature Toggles in Settings**:
  - Across **Performance** (5), **Style** (5), **Control** (5), and **Collaboration & HUD** (5).
- **5 Starter Design Templates**:
  - Product Brainstorm & Affinity Map, Design System Foundation Board, User Journey & Onboarding Flow, Sprint Retro (4Ls), and Wireframe & Motion Handoff Sheet.

## Getting Started

```bash
npm install
npm run dev
```

For a standalone production build + WebSocket room server:

```bash
npm run build
npm start
```
