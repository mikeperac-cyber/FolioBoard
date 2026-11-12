import type { BoardTemplate, CanvasElement } from '../types/whiteboard';
import {
  buildColumnsWorkshopBoard,
  buildDebateDecisionBoard,
  buildHierarchyTreeBoard,
  buildProcessFlowBoard,
  buildQuadrantMatrixBoard,
  buildRadialHubBoard,
  tplUid,
} from './templateBuilders';

export const EXTRA_TEMPLATES_PART_2: BoardTemplate[] = [
  // ============================================================================
  // 7. MEETINGS & WORKSHOPS (5 new = 5)
  // ============================================================================
  {
    id: 'lightning-decision-jam',
    name: 'Lightning Decision Jam (LDJ) 45-Min Workshop',
    category: 'Meetings & Workshops',
    description:
      'AJ&Smart’s structured 4-step silent workshop: Wins → Friction → How Might We → Voted Solutions.',
    accent: '#f97316',
    previewBadges: ['2 Slide Frames', 'Silent 45m Flow', 'HMW Reframe', 'Timer + Vote'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Lightning Decision Jam (Silent Note-and-Vote)',
        mainFrameColor: '#f97316',
        columns: [
          {
            header: '1 · What Is Working',
            headerColor: '#10b981',
            notes: [
              {
                text: 'Design & engineering ship weekly without handoff meetings.',
                color: '#86efac',
                author: '7m Silent',
              },
              {
                text: 'Customer NPS jumped +14 after shipping instant room links.',
                color: '#86efac',
                author: '7m Silent',
              },
            ],
          },
          {
            header: '2 · Friction Reframed (HMW)',
            headerColor: '#f59e0b',
            notes: [
              {
                text: 'HMW help first-time facilitators run structured workshops in 60 seconds?',
                color: '#fde047',
                author: 'Voted #1 HMW',
              },
              {
                text: 'HMW summarize 50 brainstorm stickies into 3 executive takeaways?',
                color: '#fde047',
                author: 'Voted #2 HMW',
              },
            ],
          },
          {
            header: '3 · Concrete Solutions',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Ship 55 category-indexed templates with built-in timers & polls.',
                color: '#c4b5fd',
                author: 'Selected Bet',
              },
              {
                text: 'Add 1-click AI Copilot Critique & Auto-Cluster actions.',
                color: '#93c5fd',
                author: 'Selected Bet',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Reframes To', 'Solved By'],
        sidecar: {
          frameTitle: '02 · LDJ Facilitator Timer & Poll',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 420,
                remainingSec: 420,
                running: false,
                presetLabel: 'LDJ Step · 7m',
              },
            },
            {
              kind: 'dot-voting',
              color: '#10b981',
              height: 270,
              data: {
                question: 'Vote on top HMW to solve today',
                options: [
                  { id: 'ldj1', label: '60-Sec Facilitator Templates', votes: 9 },
                  { id: 'ldj2', label: '1-Click Executive Summary', votes: 6 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'weekly-team-sync-standup',
    name: 'Async & Live Weekly Team Standup',
    category: 'Meetings & Workshops',
    description:
      'High-signal weekly ritual board tracking Shipped Wins, This Week’s Focus, and Blockers needing swarm help.',
    accent: '#10b981',
    previewBadges: ['2 Slide Frames', 'Wins / Focus / Blockers', '15m Timebox', 'Async Ready'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Weekly Squad Sync — Shipped · Focus · Blockers',
        mainFrameColor: '#10b981',
        columns: [
          {
            header: 'Shipped Last Week 🎉',
            headerColor: '#10b981',
            notes: [
              {
                text: '@Elena: Shipped Live UI + JSX toggle card & Sketch-to-UI action.',
                color: '#86efac',
                author: 'Design',
              },
              {
                text: '@Kai: Packaged 1.97 MiB Windows NSIS setup .exe via Tauri v2.',
                color: '#86efac',
                author: 'Platform',
              },
            ],
          },
          {
            header: 'Top Focus This Week 🎯',
            headerColor: '#6366f1',
            notes: [
              {
                text: '@Maya: Launch 55-Template Gallery across 11 workshop categories.',
                color: '#c4b5fd',
                author: 'Product',
              },
              {
                text: '@Sora: Expand WebSocket load benchmarks to 50 concurrent peers.',
                color: '#93c5fd',
                author: 'Backend',
              },
            ],
          },
          {
            header: 'Blockers / Need Swarm 🚨',
            headerColor: '#f43f5e',
            notes: [
              {
                text: 'Need 15m design pair on compact mobile toolbar spacing at 375px.',
                color: '#fda4af',
                author: '@Julian -> @Elena',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Momentum', 'Unblock'],
        sidecar: {
          frameTitle: '02 · Standup 15m Timebox',
          frameColor: '#0ea5e9',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#0ea5e9',
              data: {
                durationSec: 900,
                remainingSec: 900,
                running: false,
                presetLabel: 'Standup 15m',
              },
            },
          ],
          stickies: [
            {
              text: 'Async First:\nDrop your stickies 10 mins before call so live time focuses strictly on blockers.',
              color: '#fde047',
              author: 'Team Norm',
            },
          ],
        },
      }),
  },
  {
    id: 'design-sprint-5day-hub',
    name: '5-Day GV Design Sprint Master War Room',
    category: 'Meetings & Workshops',
    description:
      'Complete Monday-to-Friday Design Sprint pipeline (Map, Sketch, Decide, Prototype, Test) ready for Present Mode.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', '5-Day Arc', 'GV Sprint', 'Prototype UI'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · 5-Day Design Sprint Arc (Monday Map → Friday User Test)',
        mainFrameColor: '#6366f1',
        steps: [
          {
            label: 'Mon · Map &\nSprint Target',
            shape: 'rounded',
            color: '#0ea5e9',
            edgeLabel: 'Tue Sketch',
            annotation: {
              text: 'Long-term goal + expert interviews + pick 1 critical target moment.',
              color: '#93c5fd',
              author: 'Day 1',
            },
          },
          {
            label: 'Tue–Wed · Sketch\n& Storyboard',
            shape: 'rounded',
            color: '#8b5cf6',
            edgeLabel: 'Decider Vote',
            annotation: {
              text: '4-step solution sketches + Art Museum heatmap voting + 8-panel storyboard.',
              color: '#c4b5fd',
              author: 'Days 2–3',
            },
          },
          {
            label: 'Thu · Realistic\nUI Prototype',
            shape: 'rect',
            color: '#ec4899',
            edgeLabel: '5 Customer Calls',
            annotation: {
              text: 'Synthesize interactive Goldilocks facade in 1 day using Live UI cards.',
              color: '#fda4af',
              author: 'Day 4',
            },
          },
          {
            label: 'Fri · 5-User Test\nValidated?',
            shape: 'diamond',
            color: '#10b981',
            annotation: {
              text: 'Watch 5 customers live -> Spot 85% of usability patterns before coding.',
              color: '#86efac',
              author: 'Day 5',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Thursday Prototype Facade Card',
          frameColor: '#ec4899',
          uiCard: {
            color: '#ec4899',
            title: 'Live UI · SPRINT PROTOTYPE',
            variant: 'onboarding',
            headline: 'Create Your First Team Room',
            subheadline: 'Share one magic URL — teammates join with named cursors in 1 click.',
            primaryCta: 'Open Live Room →',
            secondaryCta: 'Try Template',
            codeSnippet: `<SprintPrototypeCard step="day-4-test" />`,
          },
        },
      }),
  },
  {
    id: 'all-hands-townhall-qa',
    name: 'All-Hands Q&A & Live Team Pulse',
    category: 'Meetings & Workshops',
    description:
      'Interactive townhall board featuring Kudos & Celebrations, Strategic Updates, Open AMA Wall, and Live Upvoting.',
    accent: '#ec4899',
    previewBadges: ['2 Slide Frames', 'Kudos Wall', 'AMA Questions', 'Live Upvotes'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Monthly All-Hands — Kudos · Highlights · Open AMA',
        mainFrameColor: '#ec4899',
        columns: [
          {
            header: 'Team Kudos & Shoutouts 🌟',
            headerColor: '#f59e0b',
            notes: [
              {
                text: 'Huge shoutout to @Platform for trimming the Windows .exe installer under 2 MB!',
                color: '#fde047',
                author: 'From @Design',
              },
              {
                text: 'Props to @Support for 4-minute median response time during launch week.',
                color: '#86efac',
                author: 'From @Founders',
              },
            ],
          },
          {
            header: 'Company Highlights 📈',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Active collaborative rooms grew +62% MoM with zero paid ad spend.',
                color: '#c4b5fd',
                author: 'Metrics',
              },
              {
                text: '55-template studio library now covers 11 cross-functional disciplines.',
                color: '#93c5fd',
                author: 'Product',
              },
            ],
          },
          {
            header: 'Open AMA Questions 💬',
            headerColor: '#ec4899',
            notes: [
              {
                text: 'Q: Where are we hosting our next in-person engineering & design offsite?',
                color: '#fda4af',
                author: 'Anonymous',
              },
              {
                text: 'Q: Will we open-source our magnetic connector geometry engine?',
                color: '#fde047',
                author: 'Eng Guild',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Drives', 'Sparks'],
        sidecar: {
          frameTitle: '02 · Upvote Top AMA Question',
          frameColor: '#ec4899',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#ec4899',
              height: 280,
              data: {
                question: 'Which AMA question should leadership answer first?',
                options: [
                  { id: 'ama1', label: 'Next Team Offsite Location & Dates', votes: 14 },
                  { id: 'ama2', label: 'Open-Source Geometry Engine Plan', votes: 11 },
                  { id: 'ama3', label: '2027 Enterprise AI Roadmap', votes: 8 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'workshop-icebreaker-checkin',
    name: 'Team Kickoff Icebreaker & Working Agreements',
    category: 'Meetings & Workshops',
    description:
      'Warm-up kickoff hub combining Team Superpowers, Core Working Hours, Async Communication Norms, and Rituals.',
    accent: '#14b8a6',
    previewBadges: ['2 Slide Frames', 'Icebreaker Hub', 'Team Charter', '5m Warmup'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · Squad Kickoff — Superpowers & Working Agreements',
        mainFrameColor: '#14b8a6',
        centerHub: {
          title: 'Squad Charter:\nHow We Win Together',
          color: '#14b8a6',
          shape: 'rounded',
        },
        spokes: [
          {
            label: 'Superpowers',
            text: 'SUPERPOWERS: @Elena (Motion craft) · @Kai (Rust/Systems) · @Maya (Synthesis).',
            color: '#fde047',
            author: 'Intros',
          },
          {
            label: 'Async Norms',
            text: 'ASYNC DEFAULT: Share a ?room= board link + 2-min walkthrough before booking meetings.',
            color: '#86efac',
            author: 'Comms',
          },
          {
            label: 'Core Overlap',
            text: 'OVERLAP HOURS: 9:00am – 1:00pm PT protected for live pairing & critiques.',
            color: '#93c5fd',
            author: 'Schedule',
          },
          {
            label: 'Feedback Pact',
            text: 'CRITIQUE RULE: Critique the frame, never the creator — always propose 1 alternative.',
            color: '#c4b5fd',
            author: 'Culture',
          },
        ],
        sidecar: {
          frameTitle: '02 · 5-Minute Icebreaker Timer',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 300,
                remainingSec: 300,
                running: false,
                presetLabel: 'Icebreaker 5m',
              },
            },
          ],
          stickies: [
            {
              text: 'Icebreaker Prompt:\nPress "/" to open Cursor Chat and share your unpopular food opinion!',
              color: '#fda4af',
              author: 'Host',
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 8. DECISION-MAKING & PRIORITIZATION (5 new = 5)
  // ============================================================================
  {
    id: 'impact-effort-2x2',
    name: 'Impact vs. Effort Prioritization Matrix',
    category: 'Decision-Making & Prioritization',
    description:
      'Classic 2×2 prioritization grid separating High-Impact Quick Wins and Big Bets from Fill-Ins and Time Sinks.',
    accent: '#10b981',
    previewBadges: ['5 Slide Frames', 'Impact × Effort', 'Quick Wins', 'Dot Voting'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · QUICK WINS (High Impact · Low Effort)',
            color: '#10b981',
            notes: [
              {
                text: 'Add 1-click Copy Invite URL button directly in the TopBar.',
                color: '#86efac',
                author: 'Ship Today',
              },
              {
                text: 'Include search + category pills in the 55-Template modal.',
                color: '#86efac',
                author: 'Ship Today',
              },
            ],
          },
          {
            title: '02 · BIG STRATEGIC BETS (High Impact · High Effort)',
            color: '#6366f1',
            notes: [
              {
                text: 'Multimodal Sketch-to-JSX interactive component synthesizer.',
                color: '#c4b5fd',
                author: 'Q3 Flagship',
              },
              {
                text: 'Native Tauri v2 Windows .exe desktop studio with Windows Ink.',
                color: '#93c5fd',
                author: 'Q3 Flagship',
              },
            ],
          },
          {
            title: '03 · FILL-INS (Low Impact · Low Effort)',
            color: '#f59e0b',
            notes: [
              {
                text: 'Extra sound-effect theme pack for Pomodoro timer completion.',
                color: '#fde047',
                author: 'Friday Polish',
              },
              {
                text: ' seasonal confetti burst when a Kanban sticky hits Done.',
                color: '#fde047',
                author: 'Nice-to-Have',
              },
            ],
          },
          {
            title: '04 · TIME SINKS — DEFER (Low Impact · High Effort)',
            color: '#f43f5e',
            notes: [
              {
                text: 'Custom WebGL 3D shader graph editor inside 2D whiteboard -> Defer.',
                color: '#fda4af',
                author: 'Archive',
              },
              {
                text: 'Legacy IE11 polyfill support -> Explicitly dropped.',
                color: '#fda4af',
                author: 'Archive',
              },
            ],
          },
        ],
        crossLinkLabel: 'Graduates To',
        sidecar: {
          frameTitle: '05 · Final Sprint Tie-Breaker',
          frameColor: '#10b981',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#10b981',
              height: 275,
              data: {
                question: 'Break the tie: Which Quick Win lands first?',
                options: [
                  { id: 'ie1', label: '55-Template Search & Filter', votes: 9 },
                  { id: 'ie2', label: '1-Click Invite Link Copy', votes: 7 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'eisenhower-urgent-important',
    name: 'Eisenhower Urgent / Important Decision Box',
    category: 'Decision-Making & Prioritization',
    description:
      'Executive triage board sorting competing demands into Do First, Schedule Deep Work, Delegate, and Eliminate.',
    accent: '#6366f1',
    previewBadges: ['5 Slide Frames', 'Do / Schedule / Delegate', 'Focus Guard', 'Timer'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · DO FIRST (Urgent & Important)',
            color: '#f43f5e',
            notes: [
              {
                text: 'Finalize investor product demo walkthrough deck before 2pm review.',
                color: '#fda4af',
                author: 'Today #1',
              },
              {
                text: 'Patch hotfix for Windows file-watcher EBUSY lock in Vite config.',
                color: '#86efac',
                author: 'Done ✓',
              },
            ],
          },
          {
            title: '02 · SCHEDULE (Important · Not Urgent)',
            color: '#6366f1',
            notes: [
              {
                text: 'Block 3h Thursday morning for Q4 Design System architecture RFC.',
                color: '#c4b5fd',
                author: 'Calendar Blocked',
              },
              {
                text: '1-on-1 career growth coaching conversations with squad leads.',
                color: '#93c5fd',
                author: 'Bi-Weekly',
              },
            ],
          },
          {
            title: '03 · DELEGATE (Urgent · Less Strategic)',
            color: '#f59e0b',
            notes: [
              {
                text: 'Vendor invoice renewal paperwork -> Route to Finance Ops.',
                color: '#fde047',
                author: 'Delegated',
              },
              {
                text: 'Routine dependency bump PRs -> Automated via Dependabot.',
                color: '#fde047',
                author: 'Automated',
              },
            ],
          },
          {
            title: '04 · ELIMINATE (Neither Urgent Nor Important)',
            color: '#64748b',
            notes: [
              {
                text: 'Decline recurring FYI meetings with >10 attendees and no agenda.',
                color: '#e4e4e7',
                author: 'Declined',
              },
              {
                text: 'Mute non-actionable vanity notification channels during maker blocks.',
                color: '#e4e4e7',
                author: 'Muted',
              },
            ],
          },
        ],
        crossLinkLabel: 'Protects Time For',
        sidecar: {
          frameTitle: '05 · Do-First 25m Execution Block',
          frameColor: '#f43f5e',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f43f5e',
              data: {
                durationSec: 1500,
                remainingSec: 1500,
                running: false,
                presetLabel: 'Execute 25m',
              },
            },
          ],
        },
      }),
  },
  {
    id: 'rice-scoring-board',
    name: 'RICE Prioritization & Bet Scoring Studio',
    category: 'Decision-Making & Prioritization',
    description:
      'Quantitative Reach × Impact × Confidence ÷ Effort scoring columns ranking candidate features objectively.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', 'RICE Formula', 'Scored Backlog', 'Consensus Vote'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Quantitative RICE Scoring (Reach × Impact × Conf ÷ Effort)',
        mainFrameColor: '#8b5cf6',
        columns: [
          {
            header: 'Rank #1 · RICE Score: 480',
            headerColor: '#10b981',
            notes: [
              {
                text: 'Zero-API-Key Browser Sign-In\n• Reach: 80% new users\n• Impact: 3x · Conf: 100%\n• Effort: 0.5 person-wk',
                color: '#86efac',
                author: 'Score: 480',
              },
            ],
          },
          {
            header: 'Rank #2 · RICE Score: 360',
            headerColor: '#6366f1',
            notes: [
              {
                text: '55 Slide-Ready Templates\n• Reach: 90% workshops\n• Impact: 2x · Conf: 100%\n• Effort: 0.5 person-wk',
                color: '#c4b5fd',
                author: 'Score: 360',
              },
            ],
          },
          {
            header: 'Rank #3 · RICE Score: 210',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: 'Sketch → Live JSX Card\n• Reach: 70% designers\n• Impact: 3x · Conf: 100%\n• Effort: 1.0 person-wk',
                color: '#93c5fd',
                author: 'Score: 210',
              },
            ],
          },
          {
            header: 'Rank #4 · RICE Score: 95',
            headerColor: '#f59e0b',
            notes: [
              {
                text: 'Custom Cursor Sound Pack\n• Reach: 25% users\n• Impact: 0.5x · Conf: 80%\n• Effort: 0.2 person-wk',
                color: '#fde047',
                author: 'Score: 95',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Then #2', 'Then #3', 'Backlog'],
        sidecar: {
          frameTitle: '02 · Confidence Calibration Poll',
          frameColor: '#8b5cf6',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#8b5cf6',
              height: 275,
              data: {
                question: 'Approve RICE-ranked Sprint Queue (#1–#3)?',
                options: [
                  { id: 'rc1', label: 'Lock Top 3 into Sprint Scope', votes: 8 },
                  { id: 'rc2', label: 'Re-estimate Effort on #3', votes: 1 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'daciraci-decision-log',
    name: 'DACI / RACI Decision Architecture Record',
    category: 'Decision-Making & Prioritization',
    description:
      'High-clarity Architectural Decision Record (ADR) defining Driver, Approver, Contributors, Informed, and Trade-offs.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', 'DACI Roles', 'Option Trade-offs', 'ADR Verdict'],
    buildElements: () =>
      buildDebateDecisionBoard({
        mainFrameTitle: '01 · DACI Decision Record — Desktop Packaging Stack',
        mainFrameColor: '#0ea5e9',
        thesisBanner: {
          text: 'DACI · Driver: @Kai · Approver: @CTO · Contributors: Design & Infra',
          color: '#0ea5e9',
        },
        leftTrack: {
          header: 'Option A · Tauri v2 + WebView2',
          color: '#10b981',
          stickyColor: '#86efac',
          author: 'Recommended',
          notes: [
            'PROS: Tiny 1.97 MiB setup .exe, native Rust window vibrancy & ~45 MB idle RAM.',
            'PROS: Shares 100% of Vite + React canvas code with zero Electron Chromium bloat.',
          ],
        },
        rightTrack: {
          header: 'Option B · Electron Wrapper',
          color: '#f59e0b',
          stickyColor: '#fde047',
          author: 'Alternative',
          notes: [
            'CONS: ~145 MB installer download & 320+ MB baseline memory overhead.',
            'PROS: Bundled Chromium version parity across older Windows 10 builds.',
          ],
        },
        verdictSticky: {
          text: 'DECISION APPROVED:\nAdopt Tauri v2 (NSIS currentUser .exe).\nStatus: Committed & Verified ✓',
          color: '#86efac',
          author: 'Approver: @CTO',
        },
        sidecar: {
          frameTitle: '02 · Informed Teams & Rollout',
          frameColor: '#6366f1',
          stickies: [
            {
              text: 'INFORMED:\n• Docs & DevRel (update install guide)\n• Support (Windows Start Menu path)',
              color: '#93c5fd',
              author: 'Comms',
            },
            {
              text: 'Revisit Trigger:\nOnly re-open if Linux Wayland enterprise demand exceeds 15% of seats.',
              color: '#c4b5fd',
              author: 'Guardrail',
            },
          ],
        },
      }),
  },
  {
    id: 'pros-cons-premortem',
    name: 'Pre-Mortem & Reversible Door Analysis',
    category: 'Decision-Making & Prioritization',
    description:
      'Imagines "It is 6 months from now and the launch failed—why?" to surface blind spots and preventative safeguards.',
    accent: '#f43f5e',
    previewBadges: ['2 Slide Frames', 'Tiger-Team Risks', '1-Way vs 2-Way Door', 'Safeguards'],
    buildElements: () =>
      buildDebateDecisionBoard({
        mainFrameTitle: '01 · Launch Pre-Mortem — Tiger Risks vs. Preventative Shields',
        mainFrameColor: '#f43f5e',
        thesisBanner: {
          text: 'PRE-MORTEM PROMPT: Imagine Q4 launch missed adoption targets — what went wrong?',
          color: '#f43f5e',
        },
        leftTrack: {
          header: 'Plausible Failure Modes (Tigers)',
          color: '#f43f5e',
          stickyColor: '#fda4af',
          author: 'Red Team',
          notes: [
            'TIGER #1: Users bounce because AI requires hunting down a paid API key first.',
            'TIGER #2: Blank canvas paralysis — new visitors don’t know what to draw first.',
          ],
        },
        rightTrack: {
          header: 'Preventative Shields Shipped',
          color: '#10b981',
          stickyColor: '#86efac',
          author: 'Mitigation',
          notes: [
            'SHIELD #1: Shipped 1-click Browser Sign-In with 100 free Studio AI credits.',
            'SHIELD #2: Pre-populated connected board + 55 1-click domain templates.',
          ],
        },
        verdictSticky: {
          text: 'Door Classification:\nTWO-WAY DOOR (Reversible)\nShip fast behind 20 Settings Toggles & iterate weekly.',
          color: '#fde047',
          author: 'Decision Lead',
        },
        sidecar: {
          frameTitle: '02 · AI Blind-Spot Stress Test',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'ai-codesigner',
              color: '#6366f1',
              height: 275,
              data: {
                prompt: 'Edge-case failure modes for multiplayer guest links',
                lastStatus: 'Ready — click Generate Stickies',
              },
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 9. ORGANIZATIONAL CHARTS & TEAM STRUCTURE (5 new = 5)
  // ============================================================================
  {
    id: 'org-chart-leadership-pods',
    name: 'Executive & Functional Org Chart',
    category: 'Organizational Charts & Team Structure',
    description:
      'Clean top-down organizational tree mapping Leadership across Product, Design, Engineering, and GTM pods.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', 'Org Hierarchy', '4 Functional Pillars', 'Span of Control'],
    buildElements: () =>
      buildHierarchyTreeBoard({
        mainFrameTitle: '01 · Leadership & Functional Pod Org Chart (42 FTE)',
        mainFrameColor: '#6366f1',
        rootNode: {
          label: 'CEO & Co-Founders\nStrategy · Culture · Capital',
          color: '#6366f1',
        },
        branches: [
          {
            pillarLabel: 'VP Product & Design\n(@Elena · 9 FTE)',
            pillarColor: '#ec4899',
            edgeLabel: 'Reports',
            leafNote: {
              text: 'Pods:\n• Core Canvas UX (3)\n• Design Systems & Tokens (3)\n• User Research & Templates (3)',
              color: '#fda4af',
              author: 'Design Org',
            },
          },
          {
            pillarLabel: 'VP Engineering\n(@Kai · 18 FTE)',
            pillarColor: '#0ea5e9',
            edgeLabel: 'Reports',
            leafNote: {
              text: 'Pods:\n• Realtime & Multiplayer (6)\n• AI Copilot & Auth (6)\n• Tauri Desktop & Perf (6)',
              color: '#93c5fd',
              author: 'Eng Org',
            },
          },
          {
            pillarLabel: 'Head of Growth & GTM\n(@Maya · 12 FTE)',
            pillarColor: '#10b981',
            edgeLabel: 'Reports',
            leafNote: {
              text: 'Pods:\n• PLG & Community (5)\n• Enterprise Solutions (4)\n• Customer Success (3)',
              color: '#86efac',
              author: 'GTM Org',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Org Design Principles',
          frameColor: '#8b5cf6',
          stickies: [
            {
              text: 'Player-Coach Ratio:\nKeep management layers <= 3 and pod sizes 5–7 builders for maximum velocity.',
              color: '#c4b5fd',
              author: 'People Ops',
            },
            {
              text: 'DRI Model:\nEvery quarterly initiative has exactly 1 Directly Responsible Individual.',
              color: '#fde047',
              author: 'Operating Manual',
            },
          ],
        },
      }),
  },
  {
    id: 'spotify-squads-tribes-chapters',
    name: 'Squads, Tribes, Chapters & Guilds Matrix',
    category: 'Organizational Charts & Team Structure',
    description:
      'Autonomous cross-functional Product Squads aligned horizontally by Craft Chapters and voluntary Guilds.',
    accent: '#10b981',
    previewBadges: ['2 Slide Frames', 'Autonomous Squads', 'Craft Chapters', 'Matrix Org'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Product Tribe — Vertical Squads × Horizontal Chapters',
        mainFrameColor: '#10b981',
        columns: [
          {
            header: 'Canvas Core Squad',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Mission: Sub-10ms pan/zoom, stylus pressure & magnetic connectors.',
                color: '#c4b5fd',
                author: 'PM + 1 Des + 4 Eng',
              },
              {
                text: 'Chapter Sync: Frontend Graphics & Accessibility Guild.',
                color: '#93c5fd',
                author: 'Horizontal Tie',
              },
            ],
          },
          {
            header: 'AI Studio Squad',
            headerColor: '#ec4899',
            notes: [
              {
                text: 'Mission: Zero-key Sign-In, 20 LLM vault & Sketch-to-UI synthesis.',
                color: '#fda4af',
                author: 'PM + 1 Des + 3 Eng',
              },
              {
                text: 'Chapter Sync: Applied AI Eval & Security Guild.',
                color: '#fde047',
                author: 'Horizontal Tie',
              },
            ],
          },
          {
            header: 'Multiplayer & PLG Squad',
            headerColor: '#10b981',
            notes: [
              {
                text: 'Mission: Instant ?room= collab, Follow Mode, Present & 55 templates.',
                color: '#86efac',
                author: 'PM + 2 Des + 3 Eng',
              },
              {
                text: 'Chapter Sync: Design Systems & Workshop Facilitation Guild.',
                color: '#c4b5fd',
                author: 'Horizontal Tie',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Shared SDK', 'Shared Rooms'],
        sidecar: {
          frameTitle: '02 · High-Alignment, High-Autonomy',
          frameColor: '#0ea5e9',
          stickies: [
            {
              text: 'Squad Autonomy:\nSquads own their roadmap & deploy independently without cross-tribe sign-off.',
              color: '#86efac',
              author: 'Tribe Lead',
            },
            {
              text: 'Chapter Role:\nChapter Leads coach craft quality, shared tokens & engineering standards.',
              color: '#fde047',
              author: 'Chapter Lead',
            },
          ],
        },
      }),
  },
  {
    id: 'team-topologies-map',
    name: 'Team Topologies Interaction Map',
    category: 'Organizational Charts & Team Structure',
    description:
      'Skelton & Pais Team Topologies mapping Stream-Aligned, Platform, Enabling, and Complicated-Subsystem teams.',
    accent: '#f59e0b',
    previewBadges: ['2 Slide Frames', '4 Team Types', 'Cognitive Load', 'X-as-a-Service'],
    buildElements: () =>
      buildRadialHubBoard({
        mainFrameTitle: '01 · Team Topologies & Interaction Modes',
        mainFrameColor: '#f59e0b',
        centerHub: {
          title: 'Stream-Aligned Squads\n(Customer Value Flow)',
          color: '#f59e0b',
          shape: 'rounded',
        },
        spokes: [
          {
            label: 'X-as-a-Service',
            text: 'PLATFORM TEAM: Self-serve CI/CD, Tauri build pipeline & WebSocket room infra.',
            color: '#93c5fd',
            author: 'Platform',
          },
          {
            label: 'Facilitating',
            text: 'ENABLING TEAM: Design Systems & AI Eval specialists upskilling product squads.',
            color: '#c4b5fd',
            author: 'Enabling',
          },
          {
            label: 'Collaboration',
            text: 'COMPLICATED SUBSYSTEM: 2D Vector Geometry, Bezier routing & SVG serializer engine.',
            color: '#fda4af',
            author: 'Subsystem',
          },
          {
            label: 'Feedback Loop',
            text: 'CUSTOMER STREAM: Direct telemetry, usability sessions & template adoption signals.',
            color: '#86efac',
            author: 'Value Stream',
          },
        ],
        sidecar: {
          frameTitle: '02 · Cognitive Load Check',
          frameColor: '#6366f1',
          stickies: [
            {
              text: 'Interaction Rule:\nTime-box high-bandwidth "Collaboration" mode to 4 weeks, then crystalize into clean APIs.',
              color: '#fde047',
              author: 'Architecture',
            },
          ],
        },
      }),
  },
  {
    id: 'hiring-headcount-plan',
    name: 'Annual Hiring Plan & Interview Rubric',
    category: 'Organizational Charts & Team Structure',
    description:
      'Headcount roadmap by quarter paired with a structured 4-stage Work-Sample Interview Loop.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', 'Q1–Q4 Roles', 'Interview Loop', 'Bar Rubric'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · Structured Candidate Loop (Signal > Trivia)',
        mainFrameColor: '#0ea5e9',
        steps: [
          {
            label: '1. 30m Founder\nMutual Fit Call',
            shape: 'rounded',
            color: '#6366f1',
            edgeLabel: 'Advance',
            annotation: {
              text: 'Assess craft obsession, ownership stories & role expectations.',
              color: '#c4b5fd',
              author: 'Stage 1',
            },
          },
          {
            label: '2. Live 60m\nAtelier Pairing',
            shape: 'rounded',
            color: '#0ea5e9',
            edgeLabel: 'Strong Signal',
            annotation: {
              text: 'Collaborate inside a shared ?room= board on a real product problem!',
              color: '#93c5fd',
              author: 'Work Sample',
            },
          },
          {
            label: 'Bar Met\nRubric >= 3.5?',
            shape: 'diamond',
            color: '#f59e0b',
            edgeLabel: 'Yes · Offer',
            annotation: {
              text: 'Independent written scorecards submitted BEFORE debrief call.',
              color: '#fde047',
              author: 'Anti-Bias',
            },
          },
          {
            label: '3. Reference &\n48h Offer Close',
            shape: 'rounded',
            color: '#10b981',
            annotation: {
              text: 'Transparent equity calculator + onboarding buddy assigned day 1.',
              color: '#86efac',
              author: 'Close',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Open Priority Reqs',
          frameColor: '#10b981',
          stickies: [
            {
              text: 'Open Roles:\n• Staff Canvas Graphics Engineer\n• Senior Product Designer (Systems)\n• Founding Developer Advocate',
              color: '#86efac',
              author: 'Talent',
            },
          ],
        },
      }),
  },
  {
    id: 'stakeholder-influence-interest',
    name: 'Stakeholder Influence × Interest Map',
    category: 'Organizational Charts & Team Structure',
    description:
      'Maps executive sponsors, security reviewers, champion users, and external partners by Influence vs. Interest.',
    accent: '#ec4899',
    previewBadges: ['5 Slide Frames', 'Influence × Interest', 'Comms Cadence', 'Alignment'],
    buildElements: () =>
      buildQuadrantMatrixBoard({
        quadrants: [
          {
            title: '01 · MANAGE CLOSELY (High Power · High Interest)',
            color: '#ec4899',
            notes: [
              {
                text: 'VP Product & Design Sponsor -> Weekly 15m Present Mode live demo.',
                color: '#fda4af',
                author: 'Key Sponsor',
              },
              {
                text: 'Design Partner Champions -> Co-design Slack channel & early betas.',
                color: '#86efac',
                author: 'Champions',
              },
            ],
          },
          {
            title: '02 · KEEP SATISFIED (High Power · Low Daily Detail)',
            color: '#6366f1',
            notes: [
              {
                text: 'CISO / Security Compliance -> Monthly PKCE & BYOK vault review.',
                color: '#c4b5fd',
                author: 'Security',
              },
              {
                text: 'CFO / Finance -> Quarterly gross-margin & cloud spend snapshot.',
                color: '#93c5fd',
                author: 'Finance',
              },
            ],
          },
          {
            title: '03 · KEEP INFORMED (High Interest · Advisory)',
            color: '#10b981',
            notes: [
              {
                text: 'Customer Support & Docs -> Bi-weekly Loom + SVG release notes.',
                color: '#86efac',
                author: 'Enablement',
              },
              {
                text: 'Community Ambassadors -> Early access to new template packs.',
                color: '#fde047',
                author: 'Community',
              },
            ],
          },
          {
            title: '04 · MONITOR LIGHTLY (Low Power · Low Interest)',
            color: '#64748b',
            notes: [
              {
                text: 'General company newsletter -> Monthly shipped highlights digest.',
                color: '#e4e4e7',
                author: 'Broadcast',
              },
            ],
          },
        ],
        crossLinkLabel: 'Aligns With',
      }),
  },

  // ============================================================================
  // 10. EDUCATION & CLASSROOM ACTIVITIES (5 new = 5)
  // ============================================================================
  {
    id: 'kwl-learning-chart',
    name: 'K-W-L Classroom Inquiry Chart (Know · Wonder · Learned)',
    category: 'Education & Classroom Activities',
    description:
      'Interactive K-W-L inquiry board activating student prior knowledge, curiosity questions, and exit syntheses.',
    accent: '#0ea5e9',
    previewBadges: ['2 Slide Frames', 'Know / Wonder / Learned', 'Class Timer', 'Student Collab'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · K-W-L Inquiry Studio — Topic: Renewable Energy Grids',
        mainFrameColor: '#0ea5e9',
        columns: [
          {
            header: 'K · What We KNOW',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: 'Solar & wind output fluctuates depending on weather and time of day.',
                color: '#93c5fd',
                author: 'Table 1',
              },
              {
                text: 'Grid frequency must stay balanced between generation and load.',
                color: '#93c5fd',
                author: 'Table 2',
              },
            ],
          },
          {
            header: 'W · What We WONDER',
            headerColor: '#8b5cf6',
            notes: [
              {
                text: 'How do grid-scale batteries compare to pumped-hydro storage efficiency?',
                color: '#c4b5fd',
                author: 'Question #1',
              },
              {
                text: 'Can EV fleets send power back to homes during evening peak demand?',
                color: '#fde047',
                author: 'Question #2',
              },
            ],
          },
          {
            header: 'L · What We LEARNED',
            headerColor: '#10b981',
            notes: [
              {
                text: 'LFP grid batteries reach ~90% round-trip efficiency vs ~78% pumped hydro!',
                color: '#86efac',
                author: 'Lab Finding',
              },
              {
                text: 'Bidirectional V2G chargers act as distributed virtual power plants.',
                color: '#86efac',
                author: 'Exit Synthesis',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Sparks Question', 'Answered By'],
        sidecar: {
          frameTitle: '02 · Classroom Activity Timer',
          frameColor: '#f97316',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#f97316',
              data: {
                durationSec: 600,
                remainingSec: 600,
                running: false,
                presetLabel: 'Group Lab 10m',
              },
            },
          ],
          stickies: [
            {
              text: 'Teacher Tip:\nShare the ?room= link on the projector so every student group posts stickies live!',
              color: '#fde047',
              author: 'Instructor',
            },
          ],
        },
      }),
  },
  {
    id: 'feynman-concept-breakdown',
    name: 'Feynman Technique Concept Mastery',
    category: 'Education & Classroom Activities',
    description:
      '4-step deep-learning loop: Target Concept → Teach Simply → Patch Knowledge Gaps → Vivid Analogy.',
    accent: '#8b5cf6',
    previewBadges: ['2 Slide Frames', '4-Step Mastery', 'Analogy Builder', 'Study Aid'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · Feynman Learning Loop — Mastering Public-Key Cryptography',
        mainFrameColor: '#8b5cf6',
        steps: [
          {
            label: '1. Target Concept\nAsymmetric Keys',
            shape: 'rounded',
            color: '#6366f1',
            edgeLabel: 'Explain to 12yo',
            annotation: {
              text: 'Goal: Explain TLS / PKCE key pairs with zero math jargon.',
              color: '#c4b5fd',
              author: 'Step 1',
            },
          },
          {
            label: '2. Plain-English\nDraft Explanation',
            shape: 'rounded',
            color: '#0ea5e9',
            edgeLabel: 'Spot Fuzziness',
            annotation: {
              text: 'Anyone can snap shut your public padlock, but only your private key opens it.',
              color: '#93c5fd',
              author: 'Step 2',
            },
          },
          {
            label: 'Stuck on Digital\nSignatures?',
            shape: 'diamond',
            color: '#f59e0b',
            edgeLabel: 'Re-Read & Patch',
            annotation: {
              text: 'Gap identified: How do we verify WHO sent the message? -> Reverse key role!',
              color: '#fde047',
              author: 'Step 3 Gap',
            },
          },
          {
            label: '4. Crystal Analogy\n& Self-Test',
            shape: 'rounded',
            color: '#10b981',
            annotation: {
              text: 'Signing = sealing wax stamped with your private ring; anyone verifies with public mold.',
              color: '#86efac',
              author: 'Mastered ✓',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · AI Study Quiz Generator',
          frameColor: '#6366f1',
          widgets: [
            {
              kind: 'ai-codesigner',
              color: '#6366f1',
              height: 275,
              data: {
                prompt: '4 flashcard quiz questions on public-key cryptography',
                lastStatus: 'Ready — click Generate Stickies',
              },
            },
          ],
        },
      }),
  },
  {
    id: 'socratic-seminar-debate',
    name: 'Classroom Socratic Debate & Evidence Map',
    category: 'Education & Classroom Activities',
    description:
      'Structured seminar board teaching students to pair Primary Claims with Cited Evidence, Rebuttals, and Synthesis.',
    accent: '#f43f5e',
    previewBadges: ['2 Slide Frames', 'Pro / Con Evidence', 'Socratic Seminar', 'Class Poll'],
    buildElements: () =>
      buildDebateDecisionBoard({
        mainFrameTitle: '01 · Socratic Seminar — Should AI Tutors Be Standard in K–12?',
        mainFrameColor: '#f43f5e',
        thesisBanner: {
          text: 'RESOLUTION: Personalized AI Copilots Improve Critical Thinking When Paired with Teachers',
          color: '#6366f1',
        },
        leftTrack: {
          header: 'Affirmative + Primary Evidence',
          color: '#10b981',
          stickyColor: '#86efac',
          author: 'Team Affirmative',
          notes: [
            'EVIDENCE A: Bloom’s 2-Sigma study shows 1:1 adaptive tutoring lifts mastery to 98th percentile.',
            'EVIDENCE B: Instant Socratic hints unblock shy students who hesitate to raise hands.',
          ],
        },
        rightTrack: {
          header: 'Counter-Claim + Guardrails',
          color: '#f43f5e',
          stickyColor: '#fda4af',
          author: 'Team Skeptic',
          notes: [
            'COUNTER A: Unchecked answer-generation risks cognitive offloading during essay drafting.',
            'COUNTER B: Requires hint-only scaffolding mode rather than direct solution output.',
          ],
        },
        verdictSticky: {
          text: 'Seminar Synthesis:\nAdopt AI in "Socratic Hint Mode" while keeping oral defense & peer debate human-led.',
          color: '#fde047',
          author: 'Class Consensus',
        },
        sidecar: {
          frameTitle: '02 · Post-Debate Pulse Vote',
          frameColor: '#10b981',
          widgets: [
            {
              kind: 'dot-voting',
              color: '#10b981',
              height: 275,
              data: {
                question: 'Which argument used the strongest cited evidence?',
                options: [
                  { id: 'deb1', label: 'Bloom 2-Sigma Tutoring Effect', votes: 11 },
                  { id: 'deb2', label: 'Cognitive Offloading Guardrails', votes: 10 },
                ],
              },
            },
          ],
        },
      }),
  },
  {
    id: 'lesson-plan-blooms-taxonomy',
    name: '5E Lesson Plan & Bloom’s Taxonomy Arc',
    category: 'Education & Classroom Activities',
    description:
      'Educator lesson builder progressing through Engage, Explore, Explain, and Evaluate with Exit Ticket prompts.',
    accent: '#10b981',
    previewBadges: ['2 Slide Frames', '5E Instructional Arc', 'Bloom Levels', 'Exit Tickets'],
    buildElements: () =>
      buildProcessFlowBoard({
        mainFrameTitle: '01 · 50-Minute 5E Lesson Arc (Remember → Analyze → Create)',
        mainFrameColor: '#10b981',
        steps: [
          {
            label: '1. ENGAGE (5m)\nHook & Phenomenon',
            shape: 'rounded',
            color: '#f59e0b',
            edgeLabel: 'Spark Curiosity',
            annotation: {
              text: 'Live demo: Why do bridges sway in wind? Students post 1 hypothesis sticky.',
              color: '#fde047',
              author: 'Bloom: Recall',
            },
          },
          {
            label: '2. EXPLORE (15m)\nHands-On Sim',
            shape: 'rounded',
            color: '#0ea5e9',
            edgeLabel: 'Collect Data',
            annotation: {
              text: 'Pairs test resonance frequency variables & plot observations on shared board.',
              color: '#93c5fd',
              author: 'Bloom: Analyze',
            },
          },
          {
            label: '3. EXPLAIN & ELABORATE\n(18m)',
            shape: 'rounded',
            color: '#6366f1',
            edgeLabel: 'Check Mastery',
            annotation: {
              text: 'Connect student findings to harmonic damping equations + Taipei 101 damper.',
              color: '#c4b5fd',
              author: 'Bloom: Connect',
            },
          },
          {
            label: '4. EVALUATE (12m)\nDesign Challenge',
            shape: 'diamond',
            color: '#10b981',
            annotation: {
              text: 'Exit Ticket: Sketch a tuned mass damper on Frame 2 & label force vectors.',
              color: '#86efac',
              author: 'Bloom: Create',
            },
          },
        ],
        sidecar: {
          frameTitle: '02 · Lesson Pacing Timer',
          frameColor: '#10b981',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#10b981',
              data: {
                durationSec: 900,
                remainingSec: 900,
                running: false,
                presetLabel: 'Explore Lab 15m',
              },
            },
          ],
        },
      }),
  },
  {
    id: 'group-project-peer-lab',
    name: 'Student Group Project & Peer Critique Studio',
    category: 'Education & Classroom Activities',
    description:
      'Collaborative capstone workspace organizing Team Roles, Research Sources, Storyboard Draft, and Kind/Specific Peer Review.',
    accent: '#ec4899',
    previewBadges: ['2 Slide Frames', 'Team Roles', 'Storyboard', 'Peer Feedback'],
    buildElements: () =>
      buildColumnsWorkshopBoard({
        mainFrameTitle: '01 · Capstone Team Workspace — Roles · Sources · Storyboard',
        mainFrameColor: '#ec4899',
        columns: [
          {
            header: 'Team Roles & Milestones',
            headerColor: '#6366f1',
            notes: [
              {
                text: 'Lead Researcher: @Nadia · Data Viz: @Leo · Presenter: @Sam.',
                color: '#c4b5fd',
                author: 'Roster',
              },
              {
                text: 'Due Friday: 3-Frame Present Mode walkthrough + exported SVG poster.',
                color: '#fde047',
                author: 'Deliverable',
              },
            ],
          },
          {
            header: 'Primary Sources & Data',
            headerColor: '#0ea5e9',
            notes: [
              {
                text: 'Dataset: NOAA Urban Heat Island satellite readings (2015–2025).',
                color: '#93c5fd',
                author: 'Citation #1',
              },
              {
                text: 'Finding: Tree canopy >30% lowers street surface temp by 4.2°C.',
                color: '#86efac',
                author: 'Key Metric',
              },
            ],
          },
          {
            header: 'Peer Critique (Warm & Cool)',
            headerColor: '#ec4899',
            notes: [
              {
                text: 'WARM: Super clear data comparison between shaded vs unshaded blocks!',
                color: '#86efac',
                author: 'Group B Review',
              },
              {
                text: 'COOL: Add 1 concrete city budget proposal sticky on your final slide.',
                color: '#fda4af',
                author: 'Group B Suggestion',
              },
            ],
          },
        ],
        linkAcrossRow0Labels: ['Researches', 'Reviewed By'],
        sidecar: {
          frameTitle: '02 · Presentation Rehearsal Timer',
          frameColor: '#ec4899',
          widgets: [
            {
              kind: 'pomodoro-timer',
              color: '#ec4899',
              data: {
                durationSec: 300,
                remainingSec: 300,
                running: false,
                presetLabel: 'Pitch Rehearsal 5m',
              },
            },
          ],
        },
      }),
  },

  // ============================================================================
  // 11. FOR DESIGNERS (3 new bespoke studios + 2 core = 5)
  // ============================================================================
  {
    id: 'moodboard-brand-identity',
    name: 'Brand Identity, Color Harmony & Type Direction',
    category: 'For Designers',
    description:
      'Editorial brand exploration pairing Visual Direction pillars with live Color Harmony, WCAG Contrast, and Modular Type Scale labs.',
    accent: '#ec4899',
    previewBadges: ['2 Slide Frames', 'Palette Studio', 'WCAG Lab', 'Type Scale'],
    buildElements: (): CanvasElement[] => {
      const now = Date.now();
      const s1 = tplUid('sticky');
      const palId = tplUid('widget');

      return [
        {
          id: tplUid('frame'),
          type: 'frame',
          title: '01 · Brand Attributes, Voice & Editorial Direction',
          slideOrder: 1,
          x: 50,
          y: 60,
          width: 610,
          height: 560,
          color: '#ec4899',
          zIndex: 0,
          updatedAt: now,
        },
        {
          id: tplUid('frame'),
          type: 'frame',
          title: '02 · Perceptual Palette, Contrast & Type Hierarchy Lab',
          slideOrder: 2,
          x: 705,
          y: 60,
          width: 735,
          height: 600,
          color: '#8b5cf6',
          zIndex: 0,
          updatedAt: now,
        },
        {
          id: tplUid('shape'),
          type: 'shape',
          shape: 'rounded',
          x: 85,
          y: 110,
          width: 540,
          height: 76,
          color: '#18181b',
          text: 'BRAND ESSENCE · Tactile Precision × Warm Playfulness',
          filled: true,
          zIndex: 2,
          updatedAt: now,
        },
        {
          id: s1,
          type: 'sticky',
          x: 85,
          y: 215,
          width: 255,
          height: 175,
          color: '#fda4af',
          text: 'Visual Tension:\nPair Swiss architectural grids (Inter + JetBrains Mono) with warm tactile paper shadows.',
          author: 'Brand Lead',
          zIndex: 3,
          updatedAt: now,
        },
        {
          id: tplUid('sticky'),
          type: 'sticky',
          x: 370,
          y: 215,
          width: 255,
          height: 175,
          color: '#fde047',
          text: 'Drop Reference Imagery:\nDrag & drop or Ctrl+V paste logo sketches and photography right into this frame.',
          author: 'Art Direction',
          zIndex: 4,
          updatedAt: now,
        },
        {
          id: tplUid('widget'),
          type: 'widget',
          widgetKind: 'microcopy-gen',
          x: 85,
          y: 412,
          width: 540,
          height: 185,
          color: '#f59e0b',
          zIndex: 5,
          updatedAt: now,
          data: {
            category: 'headline',
            currentText: 'Crafted for designers who sweat every frame.',
          },
        },
        {
          id: palId,
          type: 'widget',
          widgetKind: 'palette-generator',
          x: 735,
          y: 110,
          width: 330,
          height: 255,
          color: '#ec4899',
          zIndex: 6,
          updatedAt: now,
          data: { seed: '#ec4899', mode: 'triadic' },
        },
        {
          id: tplUid('widget'),
          type: 'widget',
          widgetKind: 'contrast-checker',
          x: 1085,
          y: 110,
          width: 320,
          height: 255,
          color: '#6366f1',
          zIndex: 7,
          updatedAt: now,
          data: { fg: '#ffffff', bg: '#be185d' },
        },
        {
          id: tplUid('widget'),
          type: 'widget',
          widgetKind: 'type-scale',
          x: 735,
          y: 385,
          width: 670,
          height: 250,
          color: '#8b5cf6',
          zIndex: 8,
          updatedAt: now,
          data: { basePx: 16, ratio: 1.333, ratioName: 'Perfect Fourth' },
        },
        {
          id: tplUid('conn'),
          type: 'connector',
          fromId: s1,
          toId: palId,
          fromPort: 'right',
          toPort: 'left',
          label: 'Color Ramp',
          x: 640,
          y: 250,
          width: 95,
          height: 40,
          color: '#ec4899',
          strokeWidth: 2.2,
          animatedFlow: true,
          zIndex: 9,
          updatedAt: now,
        },
      ];
    },
  },
  {
    id: 'design-critique-silent-review',
    name: 'Structured Design Critique & Silent Review',
    category: 'For Designers',
    description:
      'Async/live design critique studio with Context & Non-Goals, an interactive Live UI candidate, Green/Yellow/Red feedback lanes, and Timer.',
    accent: '#6366f1',
    previewBadges: ['2 Slide Frames', 'Live UI Candidate', 'Silent Redlines', 'Critique Timer'],
    buildElements: (): CanvasElement[] => {
      const now = Date.now();
      const uiId = tplUid('ui-preview');
      const noteFix = tplUid('sticky');

      return [
        {
          id: tplUid('frame'),
          type: 'frame',
          title: '01 · Design Candidate Under Review + Context',
          slideOrder: 1,
          x: 50,
          y: 60,
          width: 690,
          height: 460,
          color: '#6366f1',
          zIndex: 0,
          updatedAt: now,
        },
        {
          id: tplUid('frame'),
          type: 'frame',
          title: '02 · Silent Critique Notes (Works · Question · Change) + Timer',
          slideOrder: 2,
          x: 785,
          y: 60,
          width: 660,
          height: 540,
          color: '#10b981',
          zIndex: 0,
          updatedAt: now,
        },
        {
          id: tplUid('sticky'),
          type: 'sticky',
          x: 82,
          y: 115,
          width: 245,
          height: 185,
          color: '#93c5fd',
          text: 'Critique Focus (50% Done):\n• Hierarchy of annual vs monthly toggle\n• Primary CTA clarity\n(Copy & icons not final yet)',
          author: 'Presenter @Elena',
          zIndex: 2,
          updatedAt: now,
        },
        {
          id: uiId,
          type: 'ui-preview',
          x: 355,
          y: 115,
          width: 355,
          height: 285,
          color: '#6366f1',
          title: 'Live UI · CANDIDATE V2',
          variant: 'pricing',
          headline: 'Atelier Team · $12/mo',
          subheadline: 'Everything your design & product squad needs in one spatial tab.',
          primaryCta: 'Upgrade Workspace →',
          secondaryCta: 'Compare Plans',
          codeSnippet: `<PricingCandidate billing="annual" highlightSave="20%" />`,
          zIndex: 3,
          updatedAt: now,
        },
        {
          id: tplUid('sticky'),
          type: 'sticky',
          x: 815,
          y: 115,
          width: 295,
          height: 155,
          color: '#86efac',
          text: '[KEEP · GREEN] Billing toggle interaction feels instant and unmistakable.',
          author: '@Kai',
          zIndex: 4,
          updatedAt: now,
        },
        {
          id: noteFix,
          type: 'sticky',
          x: 815,
          y: 290,
          width: 295,
          height: 165,
          color: '#fde047',
          text: '[QUESTION · YELLOW] Should we show "No credit card required" beneath Primary CTA?',
          author: '@Maya',
          zIndex: 5,
          updatedAt: now,
        },
        {
          id: tplUid('widget'),
          type: 'widget',
          widgetKind: 'pomodoro-timer',
          x: 1130,
          y: 115,
          width: 290,
          height: 250,
          color: '#f97316',
          zIndex: 6,
          updatedAt: now,
          data: {
            durationSec: 480,
            remainingSec: 480,
            running: false,
            presetLabel: 'Silent Read 8m',
          },
        },
        {
          id: tplUid('conn'),
          type: 'connector',
          fromId: noteFix,
          toId: uiId,
          fromPort: 'left',
          toPort: 'right',
          label: 'CTA Subcopy?',
          x: 710,
          y: 320,
          width: 105,
          height: 40,
          color: '#f59e0b',
          strokeWidth: 2.2,
          dashed: true,
          zIndex: 7,
          updatedAt: now,
        },
      ];
    },
  },
  {
    id: 'responsive-breakpoint-handoff',
    name: 'Multi-Device Responsive Layout & Dev Handoff',
    category: 'For Designers',
    description:
      'Engineering-ready handoff studio uniting Artboard Ratio Sizer, 8pt Spatial Grid, Motion Bezier Curves, and Copyable JSX.',
    accent: '#14b8a6',
    previewBadges: ['2 Slide Frames', 'Ratio Sizer', '8pt Grid + Motion', 'JSX Handoff'],
    buildElements: (): CanvasElement[] => {
      const now = Date.now();
      const sizerId = tplUid('widget');
      const uiId = tplUid('ui-preview');

      return [
        {
          id: tplUid('frame'),
          type: 'frame',
          title: '01 · Viewport Breakpoints & Spatial 8pt Rhythm',
          slideOrder: 1,
          x: 50,
          y: 60,
          width: 715,
          height: 575,
          color: '#14b8a6',
          zIndex: 0,
          updatedAt: now,
        },
        {
          id: tplUid('frame'),
          type: 'frame',
          title: '02 · Production JSX Component & Motion Spec',
          slideOrder: 2,
          x: 810,
          y: 60,
          width: 425,
          height: 615,
          color: '#6366f1',
          zIndex: 0,
          updatedAt: now,
        },
        {
          id: sizerId,
          type: 'widget',
          widgetKind: 'aspect-ratio',
          x: 82,
          y: 112,
          width: 315,
          height: 255,
          color: '#0ea5e9',
          zIndex: 2,
          updatedAt: now,
          data: { preset: '16:9', w: 1440, h: 900 },
        },
        {
          id: tplUid('widget'),
          type: 'widget',
          widgetKind: 'spacing-tokens',
          x: 420,
          y: 112,
          width: 315,
          height: 255,
          color: '#14b8a6',
          zIndex: 3,
          updatedAt: now,
          data: { unit: 8, showRem: true },
        },
        {
          id: tplUid('sticky'),
          type: 'sticky',
          x: 82,
          y: 392,
          width: 315,
          height: 205,
          color: '#86efac',
          text: 'Responsive Collapse Rules:\n• >=1024px: 3-column bento grid (gap-6)\n• 768–1023px: 2-column fluid\n• <768px: Single stack + bottom sheet dock',
          author: 'Layout Spec',
          zIndex: 4,
          updatedAt: now,
        },
        {
          id: tplUid('sticky'),
          type: 'sticky',
          x: 420,
          y: 392,
          width: 315,
          height: 205,
          color: '#fde047',
          text: 'Accessibility Handoff:\n• Focus ring: 2px offset indigo-500\n• Reduced motion respects prefers-reduced-motion\n• Min tap target: 44×44px',
          author: 'A11y Spec',
          zIndex: 5,
          updatedAt: now,
        },
        {
          id: uiId,
          type: 'ui-preview',
          x: 842,
          y: 112,
          width: 360,
          height: 275,
          color: '#6366f1',
          title: 'Live UI · DEV HANDOFF',
          variant: 'dashboard',
          headline: 'Realtime Studio Performance',
          subheadline: 'Click JSX above to copy production Tailwind markup straight into your repo.',
          primaryCta: 'Inspect Metrics →',
          secondaryCta: 'Copy Tokens',
          codeSnippet: `<BentoMetricCard className="p-6 gap-4 rounded-2xl border" />`,
          zIndex: 6,
          updatedAt: now,
        },
        {
          id: tplUid('widget'),
          type: 'widget',
          widgetKind: 'easing-preview',
          x: 842,
          y: 405,
          width: 360,
          height: 245,
          color: '#f43f5e',
          zIndex: 7,
          updatedAt: now,
          data: {
            preset: 'Snappy Out',
            bezier: 'cubic-bezier(0.16, 1, 0.3, 1)',
            points: [0.16, 1, 0.3, 1],
          },
        },
        {
          id: tplUid('conn'),
          type: 'connector',
          fromId: sizerId,
          toId: uiId,
          fromPort: 'right',
          toPort: 'left',
          label: '1440px Spec',
          x: 755,
          y: 220,
          width: 85,
          height: 40,
          color: '#6366f1',
          strokeWidth: 2.2,
          animatedFlow: true,
          zIndex: 8,
          updatedAt: now,
        },
      ];
    },
  },
];
