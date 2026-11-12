import type { BoardTemplate } from '../types/whiteboard';
import {
  buildColumnsWorkshopBoard,
  buildDebateDecisionBoard,
  buildHierarchyTreeBoard,
  buildProcessFlowBoard,
  buildQuadrantMatrixBoard,
  buildRadialHubBoard,
} from './templateBuilders';

export const EXTRA_TEMPLATES_PART_1: BoardTemplate[] = [
  // ============================================================================
  // 1. BRAINSTORMING & IDEATION (4 new + 1 core = 5)
  // ============================================================================
  {
    id: 'crazy-8s-rapid-sketch',
    name: 'Crazy 8s Rapid Ideation Sprint',
    category: 'Brainstorming & Ideation',
    description:
      '8 rapid 1-minute concept lanes paired with an 8-minute Sprint Timer & live Team Dot Voting poll.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', '8 Rapid Slots', '8m Timer', 'Dot Voting'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Crazy 8s — 8 Concepts in 8 Minutes',
        mainFrameColor: '#6366f1',
        columns: [
          {
            header: 'Sketches 01 – 02',
            headerColor: '#6366f1',
            notes: [
              {
                text: '#1 · Command-K natural language canvas builder for instant wireframes.',
                color: '#fde047',
                author: 'Slot 1',
              },
              {
                text: '#2 · Spatial voice notes pinned directly onto UI frames.',
                color: '#93c5fd',
                author: 'Slot 2',
              },
            ],
          },
          {
            header: 'Sketches 03 – 04',
            headerColor: '#8b5cf6',
            notes: [
              {
                text: '#3 · One-click magic cluster by sentiment & product theme.',
                color: '#c4b5fd',
                author: 'Slot 3',
              },
              {
                text: '#4 · Split-screen before/after visual diff slider on mockups.',
                color: '#86efac',
                author: 'Slot 4',
              },
            ],
          },
          {
            header: 'Sketches 05 – 06',
            headerColor: '#ec4899',
            notes: [
              {
                text: '#5 · Mobile shake-to-send screenshot straight onto team board.',
                color: '#fda4af',
                author: 'Slot 5',
              },
              {
                text: '#6 · Live token inspector badge hovering over shapes.',
                color: '#fde047',
                author: 'Slot 6',
              },
            ],
          },
          {
            header: 'Sketches 07 – 08',
            headerColor: '#10b981',
            notes: [
              {
                text: '#7 · Interactive JSX component synthesis from rough boxes.',
                color: '#86efac',
                author: 'Slot 7',
              },
              {
                text: '#8 · Multiplayer laser trail & emoji burst reactions.',
                color: '#93c5fd',
                author: 'Slot 8',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Iterate', 'Remix', 'Converge'],
        sidecar: {
          frameTitle: '02 · 8-Min Timebox & Concept Vote',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 480,
                remainingSec: 480,
                running: false,
                presetLabel: 'Crazy 8s · 8m',
              },
            },
            {
              kind: 'dot-voting',
              color: '#10b981',
              height: 275,
              data: {
                question: 'Which Crazy-8 sketch advances to prototype?',
                options: [
                  { id: 'c1', label: '#7 Sketch → Live JSX Card', votes: 6 },
                  { id: 'c2', label: '#1 Command-K Spatial Builder', votes: 5 },
                  { id: 'c3', label: '#3 Sentiment Auto-Cluster', votes: 3 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'scamper-innovation-studio',
    name: 'SCAMPER Creative Innovation Matrix',
    category: 'Brainstorming & Ideation',
    description:
      'Radial SCAMPER lens hub (Substitute, Combine, Adapt, Modify, Eliminate, Reverse) with AI Co-Designer expansion.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', 'Radial Hub', '6 SCAMPER Lenses', 'AI Prompt'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · SCAMPER Product Reinvention Lenses',
        mainFrameColor: '#8b5cf6',
        centerHub: {
          title: 'Core Product:\nOnboarding Flow',
          color: '#8b5cf6',
          shape: 'rounded',
        },
        spokes: [
          {
            label: 'Substitute',
            text: 'SUBSTITUTE: Replace 6-field signup form with 1-click Google / GitHub session sign-in.',
            color: '#fde047',
            author: 'Lens S',
          },
          {
            label: 'Combine',
            text: 'COMBINE: Merge welcome tutorial directly into an interactive starter board.',
            color: '#86efac',
            author: 'Lens C',
          },
          {
            label: 'Adapt',
            text: 'ADAPT: Borrow multiplayer game lobby presence pills so users feel live energy.',
            color: '#93c5fd',
            author: 'Lens A',
          },
          {
            label: 'Eliminate',
            text: 'ELIMINATE: Remove workspace setup wizard — drop straight onto canvas in <1s.',
            color: '#fda4af',
            author: 'Lens E',
          },
          {
            label: 'Modify',
            text: 'MODIFY: Magnify first-action success with instant magnetic sticky branching.',
            color: '#c4b5fd',
            author: 'Lens M',
          },
          {
            label: 'Reverse',
            text: 'REVERSE: Let guests collaborate & export BEFORE asking them to name an account.',
            color: '#fdba74',
            author: 'Lens R',
          },
        ],
        sidecar: {
          frameTitle: '02 · AI SCAMPER Hypothesis Generator',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'ai-codesigner',
              color: '#6366f1',
              height: 275,
              data: {
                prompt: 'Apply SCAMPER lenses to mobile checkout retention',
                lastStatus: 'Ready — click Generate Stickies',
              },
            },
          ],
          stickies: [
            {
              text: 'Top Breakthrough:\nGuest-first canvas with zero-wall invite URLs lifts activation +38%.',
              color: '#86efac',
              author: 'Synthesis',
            },
          ],
        },
      }),
  },
  {
    id: 'mind-map-radial-tree',
    name: 'Radial Mind Map & Concept Tree',
    category: 'Brainstorming & Ideation',
    description:
      'Central product thesis radiating across Brand, Product UX, Growth Loops, and AI Moat branches.',
    accent: '#ec4899',
    previewBadges: ['2 Slide Frames', 'Mind Map', 'Magnetic Branches', 'Microcopy'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · Spatial Mind Map — Next-Gen Creative Suite',
        mainFrameColor: '#ec4899',
        centerHub: {
          title: '2026 Vision:\nSpatial Studio',
          color: '#ec4899',
          shape: 'ellipse',
        },
        spokes: [
          {
            label: 'Craft UX',
            text: 'Tactile 60fps canvas with Windows Ink pressure & spring physics.',
            color: '#fde047',
            author: 'Design',
          },
          {
            label: 'AI Native',
            text: 'Zero-key browser sign-in + Sketch-to-UI interactive JSX cards.',
            color: '#c4b5fd',
            author: 'AI Lab',
          },
          {
            label: 'Multiplayer',
            text: 'Instant ?room= links, Follow Avatar mode & "/" cursor chat.',
            color: '#86efac',
            author: 'Realtime',
          },
          {
            label: 'Desktop + Web',
            text: '1.97 MB native Windows .exe via Tauri v2 + universal browser access.',
            color: '#93c5fd',
            author: 'Platform',
          },
        ],
        sidecar: {
          frameTitle: '02 · Positioning & Tagline Lab',
          frameColor: '#f59e0b',
          widgets: [
            {
              kind: 'microcopy-gen',
              color: '#f59e0b',
              data: {
                category: 'headline',
                currentText: 'Think together at the speed of a sketch.',
              },
            },
          ],
          stickies: [
            {
              text: 'Tip: Select any branch sticky and press ⌘K → Branch Ideas to expand deeper sub-trees.',
              color: '#fde047',
              author: 'Facilitator',
            },
          ],
        },
      }),
  },
  {
    id: 'six-thinking-hats',
    name: 'Six Thinking Hats Parallel Ideation',
    category: 'Brainstorming & Ideation',
    description:
      'Edward de Bono’s 6 cognitive lenses (Facts, Emotion, Caution, Optimism, Creativity, Process) for balanced brainstorms.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', '6 Perspectives', 'Cognitive Balance', 'Timer'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · Six Thinking Hats — Feature Evaluation',
        mainFrameColor: '#0ea5e9',
        centerHub: {
          title: 'Proposal:\nAI Auto-Layout',
          color: '#0ea5e9',
          shape: 'rounded',
        },
        spokes: [
          {
            label: 'White · Facts',
            text: 'WHITE HAT (Data): 64% of boards exceed 35 stickies within 15 minutes of a workshop.',
            color: '#e4e4e7',
            author: 'Analytics',
          },
          {
            label: 'Green · Creative',
            text: 'GREEN HAT (Ideas): Animate stickies into tidy affinity columns with 1 undoable click.',
            color: '#86efac',
            author: 'Creative',
          },
          {
            label: 'Black · Risks',
            text: 'BLACK HAT (Caution): Never overwrite manual spatial arrangements without Ctrl+Z undo.',
            color: '#fda4af',
            author: 'Risk Review',
          },
          {
            label: 'Yellow · Upside',
            text: 'YELLOW HAT (Value): Saves facilitators 20 minutes of post-workshop cleanup.',
            color: '#fde047',
            author: 'Value',
          },
          {
            label: 'Red · Gut Feel',
            text: 'RED HAT (Intuition): Feels magical when messy chaos snaps into crisp order.',
            color: '#fdba74',
            author: 'Intuition',
          },
          {
            label: 'Blue · Process',
            text: 'BLUE HAT (Next Step): Ship behind AI Copilot "Auto-Cluster" button & test with 5 squads.',
            color: '#93c5fd',
            author: 'Moderator',
          },
        ],
        sidecar: {
          frameTitle: '02 · Hat Rotation Timer & Synthesis',
          frameColor: '#10b981',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#10b981',
              data: {
                durationSec: 300,
                remainingSec: 300,
                running: false,
                presetLabel: '5m Per Hat',
              },
            },
          ],
          stickies: [
            {
              text: 'Facilitator Rule:\nEveryone wears the SAME color hat simultaneously for 5 minutes to prevent premature debate.',
              color: '#c4b5fd',
              author: 'Blue Hat',
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 2. DIAGRAMS & PROCESS FLOWS (5 new = 5)
  // ============================================================================
  {
    id: 'system-architecture-blueprint',
    name: 'Cloud Microservices & API Architecture',
    category: 'Diagrams & Process Flows',
    description:
      'End-to-end distributed system topology from Edge CDN & API Gateway to Auth, Core Workers, and Postgres/Redis.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', 'System Topology', 'Animated Flows', 'SLA Specs'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · Edge-to-Database Distributed Request Topology',
        mainFrameColor: '#0ea5e9',
        steps: [
          {
            label: 'Web & Tauri\nClient Apps',
            shape: 'rounded',
            color: '#6366f1',
            edgeLabel: 'HTTPS / WSS',
            annotation: {
              text: 'Optimistic 60fps local state + WebSocket delta sync.',
              color: '#93c5fd',
              author: 'Client',
            },
          },
          {
            label: 'Edge CDN &\nAPI Gateway',
            shape: 'rect',
            color: '#0ea5e9',
            edgeLabel: 'JWT Verify',
            annotation: {
              text: 'Rate limiting (200 req/min) + PKCE token validation.',
              color: '#fde047',
              author: 'Infra',
            },
          },
          {
            label: 'Cache Hit?',
            shape: 'diamond',
            color: '#8b5cf6',
            edgeLabel: 'Cache Miss',
            annotation: {
              text: 'Redis room snapshot cache (<4ms p95 read latency).',
              color: '#c4b5fd',
              author: 'Cache',
            },
          },
          {
            label: 'Realtime Room &\nAI Workers',
            shape: 'rounded',
            color: '#10b981',
            edgeLabel: 'Persist WAL',
            annotation: {
              text: 'Streams LLM completions & broadcasts peer cursors.',
              color: '#86efac',
              author: 'Backend',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Reliability & Latency SLOs',
          frameColor: '#10b981',
          stickies: [
            {
              text: 'Target SLOs:\n• Cursor broadcast p99 < 35ms\n• Board snapshot load < 180ms\n• 99.95% room availability',
              color: '#86efac',
              author: 'SRE Lead',
            },
            {
              text: 'Failover:\nClients seamlessly degrade to BroadcastChannel + localStorage if offline.',
              color: '#fde047',
              author: 'Resilience',
            },
          ],
        },
      }),
  },
  {
    id: 'swimlane-cross-functional-flow',
    name: 'Cross-Functional Swimlane Process Flow',
    category: 'Diagrams & Process Flows',
    description:
      'Handoff map across Customer, Product Design, Frontend Engineering, and QA Release lanes.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', '4 Dept Lanes', 'Handoff Links', 'SLA Gates'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Cross-Department Feature Delivery Swimlanes',
        mainFrameColor: '#6366f1',
        columns: [
          {
            header: 'Lane 1 · Customer / PM',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: '1. Submit customer pain signal & jobs-to-be-done brief.',
                color: '#93c5fd',
                author: 'PM',
              },
              {
                text: '5. Validate staging build with 5 beta design partners.',
                color: '#fde047',
                author: 'PM',
              },
            ],
          },
          {
            header: 'Lane 2 · Product Design',
            headerColor: '#ec4899',
            notes: [
              {
                text: '2. Map user flow, WCAG tokens & interactive Live UI card.',
                color: '#fda4af',
                author: 'Design',
              },
              {
                text: '6. Run visual QA polish pass & motion curve sign-off.',
                color: '#c4b5fd',
                author: 'Design',
              },
            ],
          },
          {
            header: 'Lane 3 · Engineering',
            headerColor: '#6366f1',
            notes: [
              {
                text: '3. Implement typed state, WebSocket sync & Vitest suite.',
                color: '#c4b5fd',
                author: 'Eng',
              },
              {
                text: '7. Ship behind feature toggle & monitor FPS/telemetry.',
                color: '#86efac',
                author: 'Eng',
              },
            ],
          },
          {
            header: 'Lane 4 · QA & Release',
            headerColor: '#10b981',
            notes: [
              {
                text: '4. Automated e2e smoke + desktop Windows .exe build check.',
                color: '#86efac',
                author: 'QA',
              },
              {
                text: '8. Publish changelog & enable toggle for 100% of rooms.',
                color: '#fde047',
                author: 'Release',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Spec Ready', 'PR Open', 'Verified'],
        sidecar: {
          frameTitle: '02 · Handoff Bottleneck Audit',
          frameColor: '#f59e0b',
          stickies: [
            {
              text: 'Definition of Ready:\nEvery design handoff includes SVG/PNG export + copyable JSX snippet.',
              color: '#fde047',
              author: 'Design Ops',
            },
            {
              text: 'Cycle Time Goal:\nIdea to production in <= 5 business days.',
              color: '#86efac',
              author: 'Eng Lead',
            },
          ],
        },
      }),
  },
  {
    id: 'bpmn-order-fulfillment',
    name: 'Order-to-Cash & Payment Exception Flow',
    category: 'Diagrams & Process Flows',
    description:
      'BPMN-style checkout, fraud/3DS decision gate, webhook fulfillment, and dunning retry architecture.',
    accent: '#10b981',
    previewBadges: ['2 Slide Frames', 'Decision Gate', 'Retry Loop', 'Checkout UI'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · Checkout Authorization, Fulfillment & Retry Flow',
        mainFrameColor: '#10b981',
        steps: [
          {
            label: '1. Cart Lock &\nIdempotency Key',
            shape: 'rounded',
            color: '#0ea5e9',
            edgeLabel: 'Create Intent',
            annotation: {
              text: 'Prevent duplicate charges on double-click via UUID key.',
              color: '#93c5fd',
              author: 'Payments',
            },
          },
          {
            label: '3DS / Fraud\nApproved?',
            shape: 'diamond',
            color: '#f59e0b',
            edgeLabel: 'Authorized',
            annotation: {
              text: 'If declined: surface inline card recovery + Apple/Google Pay fallback.',
              color: '#fda4af',
              author: 'Risk',
            },
          },
          {
            label: '2. Provision\nPro Workspace',
            shape: 'rounded',
            color: '#10b981',
            edgeLabel: 'Emit Webhook',
            annotation: {
              text: 'Unlock unlimited rooms & 500 Studio AI credits instantly.',
              color: '#86efac',
              author: 'Billing',
            },
          },
          {
            label: '3. Receipt &\nLedger Sync',
            shape: 'ellipse',
            color: '#6366f1',
            annotation: {
              text: 'Send PDF invoice + sync ARR event to analytics warehouse.',
              color: '#fde047',
              author: 'Finance',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Live Checkout Component Spec',
          frameColor: '#6366f1',
          uiCard: {
            color: '#6366f1',
            title: 'Live UI · CHECKOUT',
            variant: 'checkout',
            headline: 'Upgrade to Atelier Studio Pro',
            subheadline: 'Instant team rooms, 2x vector exports & zero-key AI copilot.',
            primaryCta: 'Complete Upgrade →',
            secondaryCta: 'Retry Fallback',
            codeSnippet: `<CheckoutCard idempotent threeDSecure plan="studio-pro" />`,
          },
        },
      }),
  },
  {
    id: 'entity-relationship-schema',
    name: 'Database ERD & Domain Schema Model',
    category: 'Diagrams & Process Flows',
    description:
      'Relational entity hierarchy mapping Organizations, Rooms, CanvasElements, and AuthSessions with 1:N cardinality.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', 'ERD Schema', '1:N Relations', 'Indexing Notes'],
    buildElements: () =>
      buildHierarchyTreeBoard({
        mainFrameTitle: '01 · Core Relational Schema & Cardinality (1:N)',
        mainFrameColor: '#8b5cf6',
        rootNode: {
          label: 'organizations\n(id PK, slug, plan_tier)',
          color: '#6366f1',
        },
        branches: [
          {
            pillarLabel: 'users\n(id PK, org_id FK, email)',
            pillarColor: '#0ea5e9',
            edgeLabel: '1 : N',
            leafNote: {
              text: 'ai_auth_sessions\n• id (PK)\n• user_id (FK)\n• provider_badge\n• credits_remaining',
              color: '#93c5fd',
              author: 'Auth Table',
            },
          },
          {
            pillarLabel: 'rooms\n(id PK, org_id FK, title)',
            pillarColor: '#10b981',
            edgeLabel: '1 : N',
            leafNote: {
              text: 'canvas_elements\n• id (PK)\n• room_id (FK, idx)\n• type, x, y, w, h\n• payload JSONB',
              color: '#86efac',
              author: 'Hot Table',
            },
          },
          {
            pillarLabel: 'templates\n(id PK, category, accent)',
            pillarColor: '#ec4899',
            edgeLabel: '1 : N',
            leafNote: {
              text: 'snapshots\n• id (PK)\n• room_id (FK)\n• version_num\n• atelier_blob',
              color: '#c4b5fd',
              author: 'Versioning',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Query & Indexing Guardrails',
          frameColor: '#f59e0b',
          stickies: [
            {
              text: 'Composite Index:\nCREATE INDEX idx_elements_room_updated ON canvas_elements(room_id, updated_at DESC);',
              color: '#fde047',
              author: 'DBA',
            },
            {
              text: 'Row-Level Security:\nEnforce org_id membership on all room reads & WebSocket upgrades.',
              color: '#fda4af',
              author: 'Security',
            },
          ],
        },
      }),
  },
  {
    id: 'cicd-deployment-pipeline',
    name: 'CI/CD Release, Canary & Rollback Pipeline',
    category: 'Diagrams & Process Flows',
    description:
      'Automated build pipeline covering TypeScript/Vitest checks, Tauri Windows .exe packaging, Canary gate, and Rollback.',
    accent: '#f97316',
    previewBadges: ['2 Slide Frames', 'CI/CD Gates', 'Canary Check', 'Auto-Rollback'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · Commit-to-Production & Desktop Release Pipeline',
        mainFrameColor: '#f97316',
        steps: [
          {
            label: '1. PR Push\ntsc + Vitest',
            shape: 'rounded',
            color: '#6366f1',
            edgeLabel: 'All Green',
            annotation: {
              text: 'Runs unit, WebSocket room sync & SVG export round-trip tests in <2s.',
              color: '#c4b5fd',
              author: 'CI Runner',
            },
          },
          {
            label: '2. Vite Bundle +\nTauri NSIS .exe',
            shape: 'rect',
            color: '#0ea5e9',
            edgeLabel: 'Artifacts Ready',
            annotation: {
              text: 'Produces web dist/ + signed 1.97 MiB Windows setup .exe.',
              color: '#93c5fd',
              author: 'Build Matrix',
            },
          },
          {
            label: '5% Canary\nError < 0.1%?',
            shape: 'diamond',
            color: '#f97316',
            edgeLabel: 'Healthy',
            annotation: {
              text: 'Auto-abort & instant symlink rollback if error rate spikes.',
              color: '#fda4af',
              author: 'Canary Gate',
            },
          },
          {
            label: '3. Global Edge &\nGitHub Release',
            shape: 'rounded',
            color: '#10b981',
            annotation: {
              text: '100% traffic promoted + desktop updater manifest published.',
              color: '#86efac',
              author: 'Prod',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Release Checklist & DORA Targets',
          frameColor: '#10b981',
          stickies: [
            {
              text: 'DORA Elite Targets:\n• Deploy frequency: Daily\n• Lead time: < 2 hours\n• MTTR rollback: < 60 sec',
              color: '#86efac',
              author: 'DevEx',
            },
            {
              text: 'Pre-Flight Gate:\nZero console errors + WCAG AA contrast verified before tag push.',
              color: '#fde047',
              author: 'QA Gate',
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 3. STRATEGY & BUSINESS PLANNING (5 new = 5)
  // ============================================================================
  {
    id: 'business-model-canvas',
    name: 'Lean Business Model Canvas',
    category: 'Strategy & Business Planning',
    description:
      'Executive 4-pillar Lean Canvas covering Problem/Segments, UVP, Channels/Moat, and Revenue/Cost economics.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', 'Lean Canvas', 'Unit Economics', 'Pricing UI'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Lean Business Model & Unit Economics Canvas',
        mainFrameColor: '#6366f1',
        columns: [
          {
            header: 'Problem & ICP Segments',
            headerColor: '#f43f5e',
            notes: [
              {
                text: 'PROBLEM: Product teams juggle separate tools for whiteboarding, UI specs, timers & AI ideation.',
                color: '#fda4af',
                author: 'Market Pain',
              },
              {
                text: 'ICP: Product squads (5–250 seats), design agencies & university labs.',
                color: '#fde047',
                author: 'Segments',
              },
            ],
          },
          {
            header: 'Unique Value Proposition',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'UVP: One spatial studio uniting multiplayer sketching, 10 designer widgets & Live JSX synthesis.',
                color: '#c4b5fd',
                author: 'Core UVP',
              },
              {
                text: 'UNFAIR MOAT: Zero-key AI sign-in + ultra-light 2MB native Windows desktop app.',
                color: '#86efac',
                author: 'Defensibility',
              },
            ],
          },
          {
            header: 'Channels & Growth Loops',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: 'VIRAL LOOP: Every shared ?room= invite link turns guests into active creators in 1 click.',
                color: '#93c5fd',
                author: 'PLG Loop',
              },
              {
                text: 'GALLERY SEO: 55 shareable industry templates drive organic team signups.',
                color: '#fde047',
                author: 'Acquisition',
              },
            ],
          },
          {
            header: 'Revenue & Cost Structure',
            headerColor: '#10b981',
            notes: [
              {
                text: 'REVENUE: Free forever solo · $12/editor Pro · $28/seat Enterprise SSO.',
                color: '#86efac',
                author: 'Monetization',
              },
              {
                text: 'COSTS: Lightweight WebSocket rooms + BYOK option keeps gross margin >86%.',
                color: '#c4b5fd',
                author: 'Margins',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Solved By', 'Distributed Via', 'Monetizes'],
        sidecar: {
          frameTitle: '02 · Live SaaS Pricing Tier Preview',
          frameColor: '#8b5cf6',
          uiCard: {
            color: '#8b5cf6',
            title: 'Live UI · PRICING',
            variant: 'pricing',
            headline: 'Studio Pro · $12 / editor',
            subheadline: 'Unlimited rooms, 55 templates, AI copilot & vector exports.',
            primaryCta: 'Start 14-Day Trial →',
            secondaryCta: 'Compare Tiers',
            codeSnippet: `<PricingCard tier="Studio Pro" monthly={12} annual={10} />`,
          },
        },
      }),
  },
  {
    id: 'swot-to-action-matrix',
    name: 'SWOT Analysis & Strategic Bet Matrix',
    category: 'Strategy & Business Planning',
    description:
      '4-slide SWOT quadrants (Strengths, Weaknesses, Opportunities, Threats) wired directly into concrete Q3/Q4 bets.',
    accent: '#10b981',
    previewBadges: ['5 Slide Frames', '2×2 SWOT', 'Strategic Bets', 'Dot Voting'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · STRENGTHS (Internal Advantages)',
            color: '#10b981',
            notes: [
              {
                text: 'Sub-second startup on web & native Windows .exe with 60fps curves.',
                color: '#86efac',
                author: 'Product',
              },
              {
                text: 'Built-in WCAG, Type Scale & Motion labs unmatched by generic boards.',
                color: '#86efac',
                author: 'Craft',
              },
            ],
          },
          {
            title: '02 · WEAKNESSES (Internal Gaps)',
            color: '#f59e0b',
            notes: [
              {
                text: 'Enterprise SAML/SCIM directory sync still scheduled for next quarter.',
                color: '#fde047',
                author: 'Enterprise',
              },
              {
                text: 'Mobile iOS/Android companion app currently web-responsive only.',
                color: '#fde047',
                author: 'Mobile',
              },
            ],
          },
          {
            title: '03 · OPPORTUNITIES (Market Tailwinds)',
            color: '#6366f1',
            notes: [
              {
                text: 'PMs & designers want instant sketch-to-working-UI without prompt engineering.',
                color: '#c4b5fd',
                author: 'AI Trend',
              },
              {
                text: 'Teams consolidating 4 workshop SaaS subscriptions into 1 unified studio.',
                color: '#93c5fd',
                author: 'Consolidation',
              },
            ],
          },
          {
            title: '04 · THREATS & STRATEGIC COUNTER-BETS',
            color: '#f43f5e',
            notes: [
              {
                text: 'Incumbent suite bundling -> Counter with zero-friction guest links & speed.',
                color: '#fda4af',
                author: 'Competition',
              },
              {
                text: 'LLM API cost spikes -> Counter with 20-provider BYOK + OpenRouter PKCE.',
                color: '#fda4af',
                author: 'Economics',
              },
            ],
          },
        ],
        crossLinkLabel: 'Balances',
        sidecar: {
          frameTitle: '05 · Executive Bet Stack-Rank',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#6366f1',
              height: 280,
              data: {
                question: 'Top Strategic Bet for Next Quarter?',
                options: [
                  { id: 'sw1', label: 'Expand 55-Template PLG Funnel', votes: 8 },
                  { id: 'sw2', label: 'Enterprise SSO & Audit Logs', votes: 5 },
                  { id: 'sw3', label: 'iPad Pencil Companion App', votes: 4 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'okr-quarterly-cascade',
    name: 'Company-to-Squad OKR Cascade',
    category: 'Strategy & Business Planning',
    description:
      'North Star Objective cascading down into measurable Growth, Product Craft, and AI Adoption Key Results.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', 'OKR Tree', 'Measurable KRs', 'Confidence Poll'],
    buildElements: () =>
      buildHierarchyTreeBoard({
        mainFrameTitle: '01 · Q3 North Star Objective → Squad Key Results',
        mainFrameColor: '#8b5cf6',
        rootNode: {
          label: 'OBJECTIVE: Become the #1\nMultiplayer AI Design Studio',
          color: '#6366f1',
        },
        branches: [
          {
            pillarLabel: 'KR 1 · Viral Activation\n25% → 42% D7 Retention',
            pillarColor: '#10b981',
            edgeLabel: 'Growth Squad',
            leafNote: {
              text: 'Initiatives:\n• 55 instant-load templates\n• 1-click Google Sign-In\n• Zero-login guest collab',
              color: '#86efac',
              author: 'Owner: @Kai',
            },
          },
          {
            pillarLabel: 'KR 2 · Studio Craft\np95 Frame Time < 12ms',
            pillarColor: '#0ea5e9',
            edgeLabel: 'Core Canvas',
            leafNote: {
              text: 'Initiatives:\n• Viewport culling at 500+ nodes\n• Stylus pressure ribbons\n• Native Tauri .exe build',
              color: '#93c5fd',
              author: 'Owner: @Elena',
            },
          },
          {
            pillarLabel: 'KR 3 · AI Copilot Value\n60% Weekly Sketch→UI Use',
            pillarColor: '#ec4899',
            edgeLabel: 'AI Squad',
            leafNote: {
              text: 'Initiatives:\n• Live UI + JSX toggle card\n• Magnetic branch expand\n• 20-provider BYOK vault',
              color: '#c4b5fd',
              author: 'Owner: @Maya',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Friday OKR Confidence Check-In',
          frameColor: '#10b981',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#10b981',
              height: 275,
              data: {
                question: 'Confidence score (1–10 votes) per KR?',
                options: [
                  { id: 'kr1', label: 'KR 1 · D7 Retention (On Track)', votes: 8 },
                  { id: 'kr2', label: 'KR 2 · <12ms Frame Time (High)', votes: 9 },
                  { id: 'kr3', label: 'KR 3 · 60% AI Copilot Use (Stretch)', votes: 6 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'porter-five-forces-radar',
    name: 'Competitive Landscape & Five Forces',
    category: 'Strategy & Business Planning',
    description:
      'Michael Porter’s 5 Competitive Forces mapped radially around Market Rivalry with strategic moat takeaways.',
    accent: '#f43f5e',
    previewBadges: ['2 Slide Frames', '5 Forces Hub', 'Moat Strategy', 'Exec Ready'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · Porter’s Five Forces — Collaborative Design Market',
        mainFrameColor: '#f43f5e',
        centerHub: {
          title: 'Central Force:\nCompetitive Rivalry\n(HIGH)',
          color: '#f43f5e',
          shape: 'diamond',
        },
        spokes: [
          {
            label: 'Buyer Power',
            text: 'BUYER POWER (Medium): Low switching cost via SVG/PNG standards -> Win on daily UX joy.',
            color: '#fde047',
            author: 'Customers',
          },
          {
            label: 'Supplier Power',
            text: 'SUPPLIER POWER (Low): 20 interchangeable LLM providers prevent single-vendor lock-in.',
            color: '#86efac',
            author: 'AI Infra',
          },
          {
            label: 'Substitutes',
            text: 'THREAT OF SUBSTITUTES (Med): Docs + slides fragment context -> Beat with Present Mode.',
            color: '#93c5fd',
            author: 'Alternatives',
          },
          {
            label: 'New Entrants',
            text: 'NEW ENTRANTS (High): AI wrappers launch weekly -> Defend with deep multiplayer + craft.',
            color: '#fda4af',
            author: 'Entrants',
          },
        ],
        sidecar: {
          frameTitle: '02 · Strategic Moat Decisions',
          frameColor: '#6366f1',
          stickies: [
            {
              text: 'Moat #1 — Model Agnosticism:\nSupporting 20 AI providers + browser Sign-In neutralizes LLM supplier pricing power.',
              color: '#86efac',
              author: 'Strategy',
            },
            {
              text: 'Moat #2 — Workflow Gravity:\nCombining ideation + token math + live JSX + slides keeps squads in one tab.',
              color: '#c4b5fd',
              author: 'Product',
            },
          ],
        },
      }),
  },
  {
    id: 'go-to-market-launch-plan',
    name: 'Go-To-Market (GTM) Launch Playbook',
    category: 'Strategy & Business Planning',
    description:
      'Tier-1 product launch playbook spanning Narrative & Assets, Beta Seeding, Launch Day Channels, and Metrics.',
    accent: '#f97316',
    previewBadges: ['2 Slide Frames', 'GTM Phases', 'Dashboard UI', 'Copy Deck'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Tier-1 GTM Launch Phases (T-14 Days → Launch +7)',
        mainFrameColor: '#f97316',
        columns: [
          {
            header: 'T-14d · Narrative & Demo',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Record 45-sec hero reel: Sketch → Live UI card + Windows .exe speed.',
                color: '#c4b5fd',
                author: 'PMM',
              },
              {
                text: 'Publish interactive public demo board link with Present Mode.',
                color: '#fde047',
                author: 'Design',
              },
            ],
          },
          {
            header: 'T-7d · Champions & Press',
            headerColor: '#ec4899',
            notes: [
              {
                text: 'Seed 25 design community creators with custom template packs.',
                color: '#fda4af',
                author: 'Community',
              },
              {
                text: 'Brief newsletter partners & prepare Product Hunt gallery assets.',
                color: '#93c5fd',
                author: 'Comms',
              },
            ],
          },
          {
            header: 'Launch Day · Blitz',
            headerColor: '#10b981',
            notes: [
              {
                text: 'Go live 12:01am PT: Product Hunt, X/LinkedIn threads & HN Show post.',
                color: '#86efac',
                author: 'Growth',
              },
              {
                text: 'Host live multiplayer AMA room where visitors drop sticky questions.',
                color: '#fde047',
                author: 'Founders',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Arms', 'Ignites'],
        sidecar: {
          frameTitle: '02 · Live Launch KPI Dashboard Card',
          frameColor: '#10b981',
          uiCard: {
            color: '#10b981',
            title: 'Live UI · LAUNCH TELEMETRY',
            variant: 'dashboard',
            headline: 'Launch Day Conversion Funnel',
            subheadline: 'Real-time active multiplayer rooms, template clones & desktop downloads.',
            primaryCta: 'Export GTM Report →',
            secondaryCta: 'Refresh Live',
            codeSnippet: `<LaunchMetrics activeRooms={412} templateLoads="14.2k" />`,
          },
        },
      }),
  },

  // ============================================================================
  // 4. PROJECT MANAGEMENT & ROADMAPS (5 new = 5)
  // ============================================================================
  {
    id: 'now-next-later-roadmap',
    name: 'Now / Next / Later Product Roadmap',
    category: 'Project Management & Roadmaps',
    description:
      'Outcome-driven 3-horizon roadmap linking committed sprint deliverables to upcoming bets and long-term vision.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', '3 Horizons', 'Dependency Links', 'Stakeholder Vote'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Outcome Roadmap — Now · Next · Later',
        mainFrameColor: '#6366f1',
        columns: [
          {
            header: 'NOW · Committed (This Cycle)',
            headerColor: '#10b981',
            notes: [
              {
                text: '55 Slide-Ready Studio Templates with SVG schematics & instant search.',
                color: '#86efac',
                author: 'Shipping',
              },
              {
                text: 'Native Windows NSIS .exe installer + Zero-Key AI Sign-In.',
                color: '#86efac',
                author: 'Shipping',
              },
            ],
          },
          {
            header: 'NEXT · Validated (1–2 Cycles)',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Bidirectional GitHub Issue & Linear ticket sync on sticky cards.',
                color: '#c4b5fd',
                author: 'Discovery',
              },
              {
                text: 'Multi-page board tabs & version history time-scrubber.',
                color: '#93c5fd',
                author: 'Scoped',
              },
            ],
          },
          {
            header: 'LATER · Strategic Horizon',
            headerColor: '#f59e0b',
            notes: [
              {
                text: 'Voice-activated AI facilitator summarizing live workshops into PRDs.',
                color: '#fde047',
                author: 'Vision',
              },
              {
                text: 'Plugin SDK for custom community canvas widgets.',
                color: '#fdba74',
                author: 'Ecosystem',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Unlocks', 'Evolves Into'],
        sidecar: {
          frameTitle: '02 · Customer Advisory Vote',
          frameColor: '#ec4899',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#ec4899',
              height: 280,
              data: {
                question: 'Which NEXT horizon item matters most to your team?',
                options: [
                  { id: 'rm1', label: 'Linear / GitHub Two-Way Sync', votes: 9 },
                  { id: 'rm2', label: 'Version History Time-Scrubber', votes: 7 },
                  { id: 'rm3', label: 'Community Widget Plugin SDK', votes: 5 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'quarterly-gantt-milestones',
    name: 'Quarterly Milestone & Critical Path Plan',
    category: 'Project Management & Roadmaps',
    description:
      'Q1–Q4 milestone gates with critical-path connectors, launch checkpoints, and delivery risk buffer.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', 'Critical Path', '4 Milestone Gates', 'Buffer Spec'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · Critical Path Milestones (M1 Architecture → M4 GA)',
        mainFrameColor: '#0ea5e9',
        steps: [
          {
            label: 'M1 · Weeks 1–3\nCore Architecture',
            shape: 'rounded',
            color: '#6366f1',
            edgeLabel: 'API Frozen',
            annotation: {
              text: 'Deliverable: Schema locked, auth PKCE tested & design tokens approved.',
              color: '#c4b5fd',
              author: 'Lead Eng',
            },
          },
          {
            label: 'M2 · Weeks 4–6\nAlpha Feature Complete',
            shape: 'rounded',
            color: '#0ea5e9',
            edgeLabel: 'Internal Dogfood',
            annotation: {
              text: 'Deliverable: All core flows playable end-to-end by internal team.',
              color: '#93c5fd',
              author: 'Product',
            },
          },
          {
            label: 'Security & Perf\nSign-Off?',
            shape: 'diamond',
            color: '#f59e0b',
            edgeLabel: 'Gate Passed',
            annotation: {
              text: '2-week contingency buffer reserved for penetration & load testing.',
              color: '#fde047',
              author: 'TPM',
            },
          },
          {
            label: 'M4 · Week 10\nPublic GA Launch',
            shape: 'rounded',
            color: '#10b981',
            annotation: {
              text: 'Deliverable: Docs live, support trained & 100% customer rollout.',
              color: '#86efac',
              author: 'GTM',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Program Health & Cadence',
          frameColor: '#10b981',
          stickies: [
            {
              text: 'Status: GREEN\n• Critical path slack: +4 days\n• Open P0 blockers: 0\n• Next exec review: Thursday 10am',
              color: '#86efac',
              author: 'Program Lead',
            },
            {
              text: 'Scope Guardrail:\nAny post-M2 scope addition swaps 1:1 with an existing non-critical item.',
              color: '#fda4af',
              author: 'Change Control',
            },
          ],
        },
      }),
  },
  {
    id: 'raid-risk-log',
    name: 'RAID Log: Risks, Assumptions, Issues & Dependencies',
    category: 'Project Management & Roadmaps',
    description:
      'Structured 4-quadrant RAID governance board linking active project risks and dependencies to owners.',
    accent: '#f43f5e',
    previewBadges: ['5 Slide Frames', 'RAID 2×2', 'Mitigation Owners', 'PMO Ready'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · RISKS (Potential Future Impact)',
            color: '#f43f5e',
            notes: [
              {
                text: '[HIGH] Third-party OAuth rate limits during launch spike -> Add local session fallback.',
                color: '#fda4af',
                author: 'Owner: @Sora',
              },
              {
                text: '[MED] Large 1,000-element imports slow older laptops -> Enable viewport culling.',
                color: '#fde047',
                author: 'Owner: @Liam',
              },
            ],
          },
          {
            title: '02 · ASSUMPTIONS (To Validate Early)',
            color: '#8b5cf6',
            notes: [
              {
                text: '80% of workshop guests join on desktop Chrome/Edge or Windows app.',
                color: '#c4b5fd',
                author: 'Validated',
              },
              {
                text: 'Facilitators prefer pre-framed templates over blank canvases 3:1.',
                color: '#93c5fd',
                author: 'Testing',
              },
            ],
          },
          {
            title: '03 · ISSUES (Active Blockers Today)',
            color: '#f97316',
            notes: [
              {
                text: '[RESOLVED] Windows file watcher lock on target/ DLLs -> Excluded src-tauri in Vite.',
                color: '#86efac',
                author: 'Closed',
              },
              {
                text: '[OPEN] Finalize legal copy on Enterprise DPA appendix by Friday.',
                color: '#fde047',
                author: 'Owner: Legal',
              },
            ],
          },
          {
            title: '04 · DEPENDENCIES & MITIGATION ACTIONS',
            color: '#10b981',
            notes: [
              {
                text: 'Design System v2 tokens published before Marketing landing page freeze.',
                color: '#86efac',
                author: 'Synced',
              },
              {
                text: 'Weekly 15m cross-squad RAID triage every Tuesday at 9:30am.',
                color: '#93c5fd',
                author: 'PMO Ritual',
              },
            ],
          },
        ],
        crossLinkLabel: 'Tests',
        sidecar: {
          frameTitle: '05 · Triage Timebox',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 900,
                remainingSec: 900,
                running: false,
                presetLabel: 'RAID Sync 15m',
              },
            },
          ],
        },
      }),
  },
  {
    id: 'kanban-delivery-board',
    name: 'Kanban Flow: Backlog → In Progress → Review → Shipped',
    category: 'Project Management & Roadmaps',
    description:
      '4-column visual Kanban board with explicit WIP limits, pull signals, and a 25-minute deep-work Pomodoro timer.',
    accent: '#14b8a6',
    previewBadges: ['2 Slide Frames', '4 Kanban Lanes', 'WIP Limits', 'Focus Timer'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Sprint Kanban Board (WIP Limit: 3 Active)',
        mainFrameColor: '#14b8a6',
        columns: [
          {
            header: 'Backlog (Ready)',
            headerColor: '#64748b',
            notes: [
              {
                text: 'Add keyboard shortcut cheat-sheet overlay (?) for new users.',
                color: '#fde047',
                author: 'P2 · 2 pts',
              },
              {
                text: 'Support PDF multi-page slide deck export from Frames.',
                color: '#93c5fd',
                author: 'P2 · 5 pts',
              },
            ],
          },
          {
            header: 'In Progress (WIP 2/3)',
            headerColor: '#6366f1',
            notes: [
              {
                text: '55-Template Gallery with category pills & live search bar.',
                color: '#c4b5fd',
                author: '@Maya · Active',
              },
              {
                text: 'Expand automated Vitest coverage across all 11 template domains.',
                color: '#93c5fd',
                author: '@Kai · Active',
              },
            ],
          },
          {
            header: 'In Review / QA',
            headerColor: '#f59e0b',
            notes: [
              {
                text: 'Windows Ink pressure-sensitive calligraphic pen ribbons.',
                color: '#fde047',
                author: 'PR #142',
              },
            ],
          },
          {
            header: 'Shipped Done ✓',
            headerColor: '#10b981',
            notes: [
              {
                text: 'Tauri v2 Windows .exe NSIS installer (1.97 MiB) installed & verified.',
                color: '#86efac',
                author: 'v2.0.0',
              },
              {
                text: 'Zero-API-Key Browser Sign-In + OpenRouter OAuth PKCE.',
                color: '#86efac',
                author: 'v2.0.0',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Pull', 'Open PR', 'Merge'],
        sidecar: {
          frameTitle: '02 · Deep-Work Focus Sprint',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 1500,
                remainingSec: 1500,
                running: false,
                presetLabel: 'Deep Work 25m',
              },
            },
          ],
          stickies: [
            {
              text: 'Team Pull Rule:\nFinish or review an item in QA before pulling new work into In Progress.',
              color: '#fde047',
              author: 'Scrum Master',
            },
          ],
        },
      }),
  },
  {
    id: 'project-kickoff-charter',
    name: 'Project Charter & Stakeholder Alignment',
    category: 'Project Management & Roadmaps',
    description:
      'Single-source kickoff charter aligning Problem Statement, Scope In/Out boundaries, and Success KPIs.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', 'Scope In / Out', 'Success KPIs', 'Charter Sign-Off'],
    buildElements: () =>
      buildDebateDecisionBoard({
        mainFrameTitle: '01 · Project Kickoff Charter — Scope & Success Definition',
        mainFrameColor: '#8b5cf6',
        thesisBanner: {
          text: 'MISSION: Deliver Instant Multiplayer Design-to-Code Studio by Q4',
          color: '#6366f1',
        },
        leftTrack: {
          header: 'IN SCOPE (Must Ship)',
          color: '#10b981',
          stickyColor: '#86efac',
          author: 'Committed',
          notes: [
            'Infinite canvas, magnetic flows, Section Frames, 10 widgets & 55 templates.',
            'Zero-key Sign-In, Sketch-to-JSX synthesis, 2x PNG/SVG export & Windows .exe.',
          ],
        },
        rightTrack: {
          header: 'OUT OF SCOPE (Explicit Non-Goals)',
          color: '#f43f5e',
          stickyColor: '#fda4af',
          author: 'Non-Goal',
          notes: [
            'Full 3D modeling / CAD rendering engine (keep 2D vector canvas ultra-fast).',
            'Heavy video timeline editing inside the whiteboard.',
          ],
        },
        verdictSticky: {
          text: 'Success Metrics:\n• <30s time-to-first-sticky\n• >= 4.8/5 designer CSAT\n• 40%+ weekly multiplayer invite rate',
          color: '#fde047',
          author: 'Exec Sponsor',
        },
        sidecar: {
          frameTitle: '02 · Stakeholder Sign-Off Poll',
          frameColor: '#10b981',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#10b981',
              height: 275,
              data: {
                question: 'Charter Approved to Enter Build Phase?',
                options: [
                  { id: 'ch1', label: 'Product & Design — Approved ✓', votes: 5 },
                  { id: 'ch2', label: 'Engineering & QA — Approved ✓', votes: 5 },
                  { id: 'ch3', label: 'GTM & Support — Approved ✓', votes: 4 },
                ],
              },
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 5. USER RESEARCH & CUSTOMER EXPERIENCE (4 new + 1 core = 5)
  // ============================================================================
  {
    id: 'empathy-map-canvas',
    name: 'User Empathy Map (Says, Thinks, Does, Feels)',
    category: 'User Research & Customer Experience',
    description:
      '4-quadrant interview synthesis capturing verbatim quotes, unspoken thoughts, observed behaviors, and emotional drivers.',
    accent: '#ec4899',
    previewBadges: ['5 Slide Frames', 'Says/Thinks/Does/Feels', 'Interview Quotes', 'Persona'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · SAYS (Verbatim User Quotes)',
            color: '#0ea5e9',
            notes: [
              {
                text: '"I just want to send one link and start sketching without forcing 8 people to register."',
                color: '#93c5fd',
                author: 'P2 · Staff PM',
              },
              {
                text: '"Can I turn this rough sticky flow directly into a clean slide walkthrough for leadership?"',
                color: '#93c5fd',
                author: 'P5 · Design Lead',
              },
            ],
          },
          {
            title: '02 · THINKS (Unspoken Concerns)',
            color: '#8b5cf6',
            notes: [
              {
                text: 'Worries messy brainstorm boards make the team look unprepared in exec reviews.',
                color: '#c4b5fd',
                author: 'Insight',
              },
              {
                text: 'Hesitates to paste personal OpenAI API keys into shared browser tools.',
                color: '#c4b5fd',
                author: 'Security',
              },
            ],
          },
          {
            title: '03 · DOES (Observed Workflow)',
            color: '#10b981',
            notes: [
              {
                text: 'Screenshots Figma frames with Win+Shift+S and pastes onto canvas for rapid redlining.',
                color: '#86efac',
                author: 'Observation',
              },
              {
                text: 'Uses external contrast checker & timer tabs side-by-side during critiques.',
                color: '#86efac',
                author: 'Observation',
              },
            ],
          },
          {
            title: '04 · FEELS (Emotional Peaks & Valleys)',
            color: '#ec4899',
            notes: [
              {
                text: 'ENERGIZED when teammates’ named cursors & "/" chat bubbles light up together.',
                color: '#fda4af',
                author: 'Delight',
              },
              {
                text: 'RELIEVED when Browser Sign-In unlocks AI ideation with zero key setup.',
                color: '#fde047',
                author: 'Relief',
              },
            ],
          },
        ],
        crossLinkLabel: 'Reveals',
        sidecar: {
          frameTitle: '05 · Persona Archetype Deck',
          frameColor: '#f59e0b',
          widgets: [
            {
              kind: 'microcopy-gen',
              color: '#f59e0b',
              data: {
                category: 'persona',
                currentText:
                  'Elena, 29 · Staff Product Designer · Runs 3 async critiques/wk across timezones.',
              },
            },
          ],
        },
      }),
  },
  {
    id: 'service-blueprint-cx',
    name: 'End-to-End Service Blueprint (Frontstage & Backstage)',
    category: 'User Research & Customer Experience',
    description:
      'Maps Customer Journey steps alongside Frontstage UI touchpoints, Backstage automation, and Support recovery.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', 'Line of Visibility', 'Touchpoints', 'CX Audit'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Service Blueprint — Discovery → Onboarding → Support',
        mainFrameColor: '#0ea5e9',
        columns: [
          {
            header: 'Stage 1 · Discover & Try',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: 'FRONTSTAGE: Interactive template preview & instant guest board launch.',
                color: '#93c5fd',
                author: 'Touchpoint',
              },
              {
                text: 'BACKSTAGE: Pre-warmed edge bundle (<200ms) + local auto-save.',
                color: '#fde047',
                author: 'System',
              },
            ],
          },
          {
            header: 'Stage 2 · Team Invite',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'FRONTSTAGE: Copy ?room= URL + live collaborator avatars with Follow Mode.',
                color: '#c4b5fd',
                author: 'Touchpoint',
              },
              {
                text: 'BACKSTAGE: WebSocket room state hydration & peer cursor fanout.',
                color: '#fde047',
                author: 'System',
              },
            ],
          },
          {
            header: 'Stage 3 · AI & Export Value',
            headerColor: '#10b981',
            notes: [
              {
                text: 'FRONTSTAGE: 1-click Google Sign-In → Sketch-to-UI card → 2x PNG / SVG export.',
                color: '#86efac',
                author: 'Aha Moment',
              },
              {
                text: 'BACKSTAGE: /api/ai/assist credit metering + client-side vector serializer.',
                color: '#fde047',
                author: 'System',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Invites', 'Converts'],
        sidecar: {
          frameTitle: '02 · Moments of Truth & CX Fixes',
          frameColor: '#ec4899',
          stickies: [
            {
              text: 'Peak Moment:\nFirst time a teammate clicks an avatar and glides smoothly across Section Frames.',
              color: '#86efac',
              author: 'CX Win',
            },
            {
              text: 'Fail-Safe:\nIf corporate firewall blocks WebSockets, display clear local-sync indicator.',
              color: '#fda4af',
              author: 'Recovery',
            },
          ],
        },
      }),
  },
  {
    id: 'persona-archetype-studio',
    name: 'Customer Persona & Jobs-to-be-Done Profile',
    category: 'User Research & Customer Experience',
    description:
      'Deep JTBD customer profile connecting Core Job, Functional/Emotional Drivers, Triggers, and UX Microcopy.',
    accent: '#f59e0b',
    previewBadges: ['2 Slide Frames', 'JTBD Framework', 'Persona Hub', 'Microcopy Deck'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · Persona & Jobs-to-be-Done — "Elena, Staff Designer"',
        mainFrameColor: '#f59e0b',
        centerHub: {
          title: 'Elena, 29\nStaff Product Designer\n(Distributed Squad)',
          color: '#f59e0b',
          shape: 'rounded',
        },
        spokes: [
          {
            label: 'Functional Job',
            text: 'WHEN kicking off a feature, I WANT to align PMs & engineers visually in 30 mins SO we build the right spec.',
            color: '#fde047',
            author: 'Core JTBD',
          },
          {
            label: 'Emotional Job',
            text: 'Feel proud presenting crisp, interactive frames rather than chaotic sticky walls.',
            color: '#c4b5fd',
            author: 'Emotional',
          },
          {
            label: 'Switch Trigger',
            text: 'Hit paywalls & lag on bloated legacy whiteboards during a live client workshop.',
            color: '#fda4af',
            author: 'Push Trigger',
          },
          {
            label: 'Success Outcome',
            text: 'Walks out of critique with voted priorities, verified AA colors & copyable JSX.',
            color: '#86efac',
            author: 'Pull Outcome',
          },
        ],
        sidecar: {
          frameTitle: '02 · Voice-of-Customer Copy Lab',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'microcopy-gen',
              color: '#6366f1',
              data: {
                category: 'cta',
                currentText: 'Invite your team with a single instant link.',
              },
            },
          ],
          stickies: [
            {
              text: 'Quote to Remember:\n"Speed IS a design feature — every extra click loses half the room."',
              color: '#93c5fd',
              author: 'Interview #4',
            },
          ],
        },
      }),
  },
  {
    id: 'usability-test-synthesis',
    name: 'Usability Testing Rainbow Synthesis',
    category: 'User Research & Customer Experience',
    description:
      'Synthesizes P1–P5 moderated usability sessions into Task Success wins, Friction severity, and Sprint UI fixes.',
    accent: '#14b8a6',
    previewBadges: ['2 Slide Frames', 'P1–P5 Sessions', 'Severity Triage', 'Action Fixes'],
    buildElements: () =>
      buildDebateDecisionBoard({
        mainFrameTitle: '01 · Moderated Usability Study (N=5 Participants)',
        mainFrameColor: '#14b8a6',
        thesisBanner: {
          text: 'STUDY GOAL: Can new users connect stickies, sign in to AI & export SVG in <3 mins?',
          color: '#0ea5e9',
        },
        leftTrack: {
          header: 'Validated Wins (5/5 Succeeded)',
          color: '#10b981',
          stickyColor: '#86efac',
          author: '5/5 Pass',
          notes: [
            'All 5 participants discovered hover magnetic ports and quick-branched a new sticky within 20s.',
            'Present Mode HUD ("1 / 3") was rated 4.9/5 for intuitiveness.',
          ],
        },
        rightTrack: {
          header: 'Observed Friction (Severity P1/P2)',
          color: '#f43f5e',
          stickyColor: '#fda4af',
          author: 'Friction',
          notes: [
            '[P1] 3/5 users searched Templates by domain keyword ("SWOT", "Retro") -> Needed search bar.',
            '[P2] 2/5 wanted an Append option so templates don’t wipe existing notes.',
          ],
        },
        verdictSticky: {
          text: 'Shipped Fixes:\n✓ Added instant Search + 11 Category pills in Templates\n✓ Preserved both Load & Append buttons on every card!',
          color: '#fde047',
          author: 'UX Research',
        },
        sidecar: {
          frameTitle: '02 · Follow-Up AI Synthesis',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'ai-codesigner',
              color: '#6366f1',
              height: 275,
              data: {
                prompt: 'Usability test tasks for mobile gesture navigation',
                lastStatus: 'Ready — click Generate Stickies',
              },
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 6. AGILE WORKFLOWS & RETROSPECTIVES (4 new + 1 core = 5)
  // ============================================================================
  {
    id: 'sailboat-retrospective',
    name: 'Sailboat Sprint Retrospective',
    category: 'Agile Workflows & Retrospectives',
    description:
      'Visual Sailboat metaphor mapping Tailwinds (Propulsion), Anchors (Drag), Icebergs (Future Risks), and Island Goals.',
    accent: '#0ea5e9',
    previewBadges: ['5 Slide Frames', 'Sailboat 2×2', 'Risk Icebergs', 'Retro Timer'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · WIND IN SAILS (What Sped Us Up)',
            color: '#10b981',
            notes: [
              {
                text: 'Pairing designers & engineers live inside shared ?room= links cut handoff churn.',
                color: '#86efac',
                author: 'Aria',
              },
              {
                text: 'Vitest fast suite (<1s) gave high confidence during rapid refactors.',
                color: '#86efac',
                author: 'Kai',
              },
            ],
          },
          {
            title: '02 · ISLAND GOAL (Where We Are Heading)',
            color: '#0ea5e9',
            notes: [
              {
                text: 'Zero-friction collaborative studio loved by 10,000 daily product teams.',
                color: '#93c5fd',
                author: 'North Star',
              },
              {
                text: 'Seamless bridge from rough brainstorm sticky to production UI component.',
                color: '#c4b5fd',
                author: 'Vision',
              },
            ],
          },
          {
            title: '03 · ANCHORS (What Held Us Back)',
            color: '#f59e0b',
            notes: [
              {
                text: 'Late copy changes mid-sprint caused 2 layout rework cycles.',
                color: '#fde047',
                author: 'Liam',
              },
              {
                text: 'Too many ad-hoc Slack threads instead of pinning decisions on the board.',
                color: '#fde047',
                author: 'Elena',
              },
            ],
          },
          {
            title: '04 · ICEBERGS AHEAD & COMMITMENTS',
            color: '#f43f5e',
            notes: [
              {
                text: 'Holiday code freeze in 5 weeks -> Lock Q4 scope by next Monday.',
                color: '#fda4af',
                author: 'Action @PM',
              },
              {
                text: 'Commitment: Lock UX microcopy on board BEFORE sprint commitment.',
                color: '#86efac',
                author: 'Team Pact',
              },
            ],
          },
        ],
        crossLinkLabel: 'Propels Toward',
        sidecar: {
          frameTitle: '05 · Retro Timebox & Vote',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 600,
                remainingSec: 600,
                running: false,
                presetLabel: 'Retro 10m',
              },
            },
          ],
        },
      }),
  },
  {
    id: 'start-stop-continue-retro',
    name: 'Start · Stop · Continue Action Retro',
    category: 'Agile Workflows & Retrospectives',
    description:
      'Crisp 3-column behavioral retrospective turning habits to Start, Stop, and Continue into voted sprint commitments.',
    accent: '#10b981',
    previewBadges: ['2 Slide Frames', '3 Action Lanes', 'Dot Voting', 'Fast 30m Retro'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Start · Stop · Continue Team Habits',
        mainFrameColor: '#10b981',
        columns: [
          {
            header: 'START Doing (Experiments)',
            headerColor: '#10b981',
            notes: [
              {
                text: 'Start 5-min silent board walkthrough in Present Mode before every sprint demo.',
                color: '#86efac',
                author: 'Maya',
              },
              {
                text: 'Start attaching @2x PNG / SVG snapshots to every merged frontend PR.',
                color: '#86efac',
                author: 'Julian',
              },
            ],
          },
          {
            header: 'STOP Doing (Friction)',
            headerColor: '#f43f5e',
            notes: [
              {
                text: 'Stop scheduling 60-min status meetings when an async board update suffices.',
                color: '#fda4af',
                author: 'Sora',
              },
              {
                text: 'Stop merging UI components without checking WCAG AA contrast first.',
                color: '#fda4af',
                author: 'Elena',
              },
            ],
          },
          {
            header: 'CONTINUE Doing (Keepers)',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Continue Wednesday no-meeting maker afternoons for deep engineering & design.',
                color: '#c4b5fd',
                author: 'Whole Team',
              },
              {
                text: 'Continue rotating retro facilitator across eng, design & product.',
                color: '#93c5fd',
                author: 'Kai',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Replaces', 'Reinforces'],
        sidecar: {
          frameTitle: '02 · Top Habit Commitment Vote',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#6366f1',
              height: 275,
              data: {
                question: 'Which #1 habit change do we commit to in Sprint 24?',
                options: [
                  { id: 'ss1', label: 'Present Mode Demo Kickoff', votes: 7 },
                  { id: 'ss2', label: 'Mandatory WCAG Contrast Check', votes: 6 },
                  { id: 'ss3', label: 'Kill Status Meetings -> Async Board', votes: 8 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'pi-planning-program-board',
    name: 'PI Planning & Cross-Squad Dependency Board',
    category: 'Agile Workflows & Retrospectives',
    description:
      'Multi-iteration Program Increment board mapping Iteration 1–4 deliverables and cross-team dependency links.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', '4 Iterations', 'Dependency Strings', 'PI Objectives'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Program Increment (PI-3) Cross-Squad Delivery Grid',
        mainFrameColor: '#8b5cf6',
        columns: [
          {
            header: 'Iteration 1 · Foundation',
            headerColor: '#6366f1',
            notes: [
              {
                text: '[Platform] Auth PKCE & /api/auth/session token service.',
                color: '#93c5fd',
                author: 'Platform Squad',
              },
              {
                text: '[Design] Section Frame geometry & containment spec.',
                color: '#c4b5fd',
                author: 'Studio Squad',
              },
            ],
          },
          {
            header: 'Iteration 2 · Integration',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: '[AI Squad] Wire Zero-Key Sign-In into AI Copilot & 20-provider modal.',
                color: '#fde047',
                author: 'Depends on I1',
              },
              {
                text: '[Canvas] Follow Avatar viewport sync & Present HUD.',
                color: '#86efac',
                author: 'Studio Squad',
              },
            ],
          },
          {
            header: 'Iteration 3 · Expansion',
            headerColor: '#ec4899',
            notes: [
              {
                text: '[Growth] 55-Template Gallery across 11 business & design categories.',
                color: '#fda4af',
                author: 'Growth Squad',
              },
              {
                text: '[Desktop] Tauri v2 Windows .exe NSIS packaging.',
                color: '#93c5fd',
                author: 'Platform Squad',
              },
            ],
          },
          {
            header: 'Iteration 4 · Hardening & IP',
            headerColor: '#10b981',
            notes: [
              {
                text: '[All Squads] Innovation & Planning buffer + full regression polish.',
                color: '#86efac',
                author: 'Release Train',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Unblocks', 'Enables', 'Hardens'],
        sidecar: {
          frameTitle: '02 · PI Roam Risks & Fist-of-Five',
          frameColor: '#f43f5e',
          stickies: [
            {
              text: 'PI Objective (BV 10/10):\nShip unified Web + Windows Desktop Studio v2 with 55 templates.',
              color: '#86efac',
              author: 'RTE',
            },
            {
              text: 'Fist of Five Confidence: 4.6 / 5.0 across all 3 squads.',
              color: '#fde047',
              author: 'Consensus',
            },
          ],
        },
      }),
  },
  {
    id: 'user-story-mapping-grid',
    name: 'User Story Mapping (Backbone → Walking Skeleton)',
    category: 'Agile Workflows & Retrospectives',
    description:
      'Jeff Patton-style Story Map slicing the horizontal User Activity Backbone into MVP Release 1 vs Release 2.',
    accent: '#f97316',
    previewBadges: ['2 Slide Frames', 'Story Backbone', 'MVP Slice Line', 'Release Scope'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · User Story Map — Backbone Activities × Release Slices',
        mainFrameColor: '#f97316',
        columns: [
          {
            header: 'Activity 1 · Enter Canvas',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'MVP R1: Instant open board + pick from 55 templates.',
                color: '#86efac',
                author: 'Walking Skeleton',
              },
              {
                text: 'R2 Enhancement: Custom team brand kit defaults on new boards.',
                color: '#fde047',
                author: 'Release 2',
              },
            ],
          },
          {
            header: 'Activity 2 · Ideate & Sketch',
            headerColor: '#8b5cf6',
            notes: [
              {
                text: 'MVP R1: Pen pressure, stickies, 7 shapes & magnetic connectors.',
                color: '#86efac',
                author: 'Walking Skeleton',
              },
              {
                text: 'R2 Enhancement: AI Copilot mind-map branch + Sketch-to-UI card.',
                color: '#c4b5fd',
                author: 'Release 2',
              },
            ],
          },
          {
            header: 'Activity 3 · Collaborate Live',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: 'MVP R1: Share ?room= link, named cursors & "/" chat.',
                color: '#86efac',
                author: 'Walking Skeleton',
              },
              {
                text: 'R2 Enhancement: Click Avatar to Follow + Frame Present Mode.',
                color: '#93c5fd',
                author: 'Release 2',
              },
            ],
          },
          {
            header: 'Activity 4 · Handoff & Ship',
            headerColor: '#10b981',
            notes: [
              {
                text: 'MVP R1: 2x Retina PNG, Vector SVG & .atelier file save.',
                color: '#86efac',
                author: 'Walking Skeleton',
              },
              {
                text: 'R2 Enhancement: Copyable React JSX snippet + Windows .exe.',
                color: '#fde047',
                author: 'Release 2',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Then', 'Then', 'Finally'],
        sidecar: {
          frameTitle: '02 · MVP Cutline Rule',
          frameColor: '#10b981',
          stickies: [
            {
              text: 'Walking Skeleton Test:\nTop green row MUST deliver a complete end-to-end user journey before any R2 polish.',
              color: '#86efac',
              author: 'Product Owner',
            },
          ],
        },
      }),
  },
];
