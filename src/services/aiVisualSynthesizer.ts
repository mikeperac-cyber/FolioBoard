import type {
  AnchorSide,
  CanvasElement,
  ConnectorElement,
  ImageElement,
  PenElement,
  ShapeElement,
  ShapeKind,
  StickyElement,
} from '../types/whiteboard';

const vUid = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export type VisualTopology =
  | 'pipeline'
  | 'radial'
  | 'hierarchy'
  | 'comparison'
  | 'wireframe'
  | 'chart';

export type SvgChartKind = 'bar' | 'line' | 'funnel' | 'radar' | 'illustration';

export interface VisualSceneNodeSpec {
  id: string;
  kind?: 'shape' | 'sticky';
  shape?: ShapeKind;
  label: string;
  color?: string;
  tier?: number;
}

export interface VisualSceneEdgeSpec {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface VisualChartSpec {
  chartKind: SvgChartKind;
  title: string;
  series: Array<{ label: string; value: number; color?: string }>;
}

export interface VisualSceneSpec {
  summary: string;
  topology: VisualTopology;
  nodes?: VisualSceneNodeSpec[];
  edges?: VisualSceneEdgeSpec[];
  chart?: VisualChartSpec;
}

export const VISUAL_SCENE_SYSTEM_PROMPT = `You are Atelier's AI Visual Architect inside an infinite collaborative whiteboard (VISUAL_SCENE_DSL).
Instead of dropping rigid frames, you construct custom, editable visuals directly on the canvas from the user's prompt.
Return ONLY valid JSON matching this schema (no markdown fences):
{
  "summary": "1-2 sentence friendly explanation of the visual you created and how the user can iterate on it",
  "topology": "pipeline" | "radial" | "hierarchy" | "comparison" | "wireframe" | "chart",
  "nodes": [
    { "id": "n1", "kind": "shape" | "sticky", "shape": "rounded" | "rect" | "ellipse" | "diamond" | "triangle", "label": "Concise visual label", "color": "#6366f1", "tier": 0 }
  ],
  "edges": [
    { "from": "n1", "to": "n2", "label": "Action verb", "dashed": false }
  ],
  "chart": {
    "chartKind": "bar" | "line" | "funnel" | "radar" | "illustration",
    "title": "Chart or visual title",
    "series": [
      { "label": "Item A", "value": 78, "color": "#6366f1" }
    ]
  }
}
Rules:
- Include 4 to 8 tailored nodes using domain-specific names from the user's request.
- Include "chart" whenever the user asks for a chart, graph, metrics, funnel, radar, infographic, or custom vector illustration.
- Use "wireframe" topology when the user asks to wireframe/mock a screen or page layout.`;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const VIVID_COLORS = ['#6366f1', '#ec4899', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'];
const PASTEL_STICKIES = ['#fde047', '#c4b5fd', '#86efac', '#93c5fd', '#fda4af', '#fdba74'];

/**
 * Generates a crisp, scalable SVG data-URI graphic for charts, funnels, radar plots, and vector illustrations
 */
export function buildCustomSvgDataUri(spec: VisualChartSpec): {
  src: string;
  width: number;
  height: number;
} {
  const w = 520;
  const h = 340;
  const items =
    spec.series && spec.series.length >= 2
      ? spec.series.slice(0, 6)
      : [
          { label: 'Stage 1', value: 92, color: '#6366f1' },
          { label: 'Stage 2', value: 74, color: '#8b5cf6' },
          { label: 'Stage 3', value: 58, color: '#ec4899' },
          { label: 'Stage 4', value: 41, color: '#10b981' },
        ];
  const maxVal = Math.max(...items.map((d) => Math.abs(d.value)), 1);
  const title = escapeXml(spec.title.slice(0, 46));

  let bodySvg = '';

  if (spec.chartKind === 'bar') {
    const chartLeft = 56;
    const chartBottom = 282;
    const chartH = 188;
    const slotW = (w - 96) / items.length;
    const barW = Math.min(54, slotW * 0.62);

    // Grid lines
    for (let g = 0; g <= 4; g++) {
      const gy = chartBottom - (g / 4) * chartH;
      const gVal = Math.round((g / 4) * maxVal);
      bodySvg += `<line x1="${chartLeft}" y1="${gy}" x2="${w - 32}" y2="${gy}" stroke="#27272a" stroke-dasharray="4 4" stroke-width="1"/>`;
      bodySvg += `<text x="${chartLeft - 10}" y="${gy + 4}" fill="#71717a" font-size="10" font-family="Inter, sans-serif" text-anchor="end">${gVal}</text>`;
    }

    items.forEach((it, idx) => {
      const col = it.color || VIVID_COLORS[idx % VIVID_COLORS.length];
      const bh = Math.max(10, (Math.max(0, it.value) / maxVal) * chartH);
      const bx = chartLeft + idx * slotW + (slotW - barW) / 2;
      const by = chartBottom - bh;
      bodySvg += `
        <rect x="${bx}" y="${by}" width="${barW}" height="${bh}" rx="8" fill="${col}" fill-opacity="0.9"/>
        <text x="${bx + barW / 2}" y="${by - 8}" fill="#e4e4e7" font-size="11" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">${it.value}</text>
        <text x="${bx + barW / 2}" y="${chartBottom + 20}" fill="#a1a1aa" font-size="10" font-family="Inter, sans-serif" text-anchor="middle">${escapeXml(
        it.label.slice(0, 12)
      )}</text>`;
    });
  } else if (spec.chartKind === 'line') {
    const left = 58;
    const right = w - 38;
    const bottom = 280;
    const chartH = 182;
    const stepX = items.length > 1 ? (right - left) / (items.length - 1) : 100;

    for (let g = 0; g <= 3; g++) {
      const gy = bottom - (g / 3) * chartH;
      bodySvg += `<line x1="${left}" y1="${gy}" x2="${right}" y2="${gy}" stroke="#27272a" stroke-dasharray="4 4"/>`;
    }

    const pts = items.map((it, i) => ({
      x: Math.round(left + i * stepX),
      y: Math.round(bottom - (Math.max(0, it.value) / maxVal) * chartH),
      label: it.label,
      val: it.value,
    }));
    const polyPts = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPts = `${left},${bottom} ${polyPts} ${pts[pts.length - 1].x},${bottom}`;

    bodySvg += `
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6366f1" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#6366f1" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <polygon points="${areaPts}" fill="url(#areaGrad)"/>
      <polyline points="${polyPts}" fill="none" stroke="#818cf8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;

    pts.forEach((p) => {
      bodySvg += `
        <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="#6366f1" stroke="#ffffff" stroke-width="2"/>
        <text x="${p.x}" y="${p.y - 11}" fill="#f4f4f5" font-size="10" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">${p.val}</text>
        <text x="${p.x}" y="${bottom + 20}" fill="#a1a1aa" font-size="10" font-family="Inter, sans-serif" text-anchor="middle">${escapeXml(
        p.label.slice(0, 11)
      )}</text>`;
    });
  } else if (spec.chartKind === 'funnel') {
    const topY = 78;
    const rowH = Math.floor(215 / items.length);
    items.forEach((it, idx) => {
      const col = it.color || VIVID_COLORS[idx % VIVID_COLORS.length];
      const ratio = Math.max(0.28, it.value / maxVal);
      const nextRatio =
        idx < items.length - 1
          ? Math.max(0.24, items[idx + 1].value / maxVal)
          : ratio * 0.85;
      const topW = ratio * 380;
      const botW = nextRatio * 380;
      const y1 = topY + idx * rowH;
      const y2 = y1 + rowH - 6;
      const cx = w / 2;
      const p = `${cx - topW / 2},${y1} ${cx + topW / 2},${y1} ${cx + botW / 2},${y2} ${
        cx - botW / 2
      },${y2}`;
      bodySvg += `
        <polygon points="${p}" fill="${col}" fill-opacity="0.88"/>
        <text x="${cx}" y="${(y1 + y2) / 2 + 4}" fill="#ffffff" font-size="12" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">${escapeXml(
        it.label.slice(0, 20)
      )} · ${it.value}%</text>`;
    });
  } else if (spec.chartKind === 'radar') {
    const cx = w / 2;
    const cy = 192;
    const rMax = 98;
    const n = Math.max(3, items.length);

    for (const ring of [0.35, 0.68, 1]) {
      const ringPts = items
        .map((_, i) => {
          const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          return `${(cx + Math.cos(ang) * rMax * ring).toFixed(1)},${(
            cy +
            Math.sin(ang) * rMax * ring
          ).toFixed(1)}`;
        })
        .join(' ');
      bodySvg += `<polygon points="${ringPts}" fill="none" stroke="#27272a" stroke-width="1.2"/>`;
    }

    const dataPts = items.map((it, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const rad = Math.max(0.18, it.value / maxVal) * rMax;
      return {
        x: cx + Math.cos(ang) * rad,
        y: cy + Math.sin(ang) * rad,
        lx: cx + Math.cos(ang) * (rMax + 26),
        ly: cy + Math.sin(ang) * (rMax + 18),
        label: it.label,
        val: it.value,
      };
    });

    bodySvg += `<polygon points="${dataPts
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ')}" fill="#ec4899" fill-opacity="0.3" stroke="#f472b6" stroke-width="2.6"/>`;

    dataPts.forEach((p) => {
      bodySvg += `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#f472b6"/>
        <text x="${p.lx.toFixed(1)}" y="${p.ly.toFixed(1)}" fill="#d4d4d8" font-size="10" font-family="Inter, sans-serif" text-anchor="middle">${escapeXml(
        p.label.slice(0, 14)
      )} (${p.val})</text>`;
    });
  } else {
    // Rich geometric vector concept illustration
    bodySvg += `
      <defs>
        <radialGradient id="orb1" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#4f46e5" stop-opacity="0.1"/>
        </radialGradient>
        <radialGradient id="orb2" cx="65%" cy="55%" r="60%">
          <stop offset="0%" stop-color="#f472b6" stop-opacity="0.75"/>
          <stop offset="100%" stop-color="#db2777" stop-opacity="0.05"/>
        </radialGradient>
      </defs>
      <circle cx="195" cy="188" r="88" fill="url(#orb1)"/>
      <circle cx="325" cy="196" r="82" fill="url(#orb2)"/>
      <ellipse cx="260" cy="192" rx="175" ry="64" fill="none" stroke="#6366f1" stroke-opacity="0.55" stroke-width="1.8" stroke-dasharray="8 6"/>
      <rect x="170" y="146" width="180" height="92" rx="20" fill="#18181b" fill-opacity="0.86" stroke="#818cf8" stroke-width="2"/>
      <text x="260" y="188" fill="#ffffff" font-size="13" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">${title.slice(
        0,
        24
      )}</text>
      <text x="260" y="210" fill="#a1a1aa" font-size="10" font-family="Inter, sans-serif" text-anchor="middle">${items
        .slice(0, 3)
        .map((i) => escapeXml(i.label.slice(0, 10)))
        .join(' · ')}</text>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" rx="24" fill="#09090b"/>
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="23" fill="none" stroke="#27272a" stroke-width="2"/>
    <text x="28" y="38" fill="#f4f4f5" font-size="14" font-weight="700" font-family="Inter, sans-serif">${title}</text>
    <text x="${w - 28}" y="38" fill="#818cf8" font-size="10" font-weight="600" font-family="monospace" text-anchor="end">AI VECTOR GRAPHIC</text>
    ${bodySvg}
  </svg>`;

  return {
    src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    width: w,
    height: h,
  };
}

/**
 * Parses numbers, arrows (A -> B -> C), comma lists, or domain concepts from any freeform user prompt
 * so even offline / zero-key chats generate genuinely tailored visuals!
 */
export function buildPromptDrivenSceneSpec(
  rawPrompt: string,
  forcedMode?: 'visual' | 'chart'
): VisualSceneSpec {
  const clean = rawPrompt.trim() || 'Product Architecture & User Flow';
  const lower = clean.toLowerCase();

  // 1. Check if user specified explicit arrow chain like "Login -> Verify OTP -> Dashboard -> Billing"
  if (clean.includes('->') || clean.includes('→')) {
    const parts = clean
      .split(/->|→/)
      .map((s) => s.replace(/^(draw|create|build|make|design)\s+/i, '').trim())
      .filter(Boolean)
      .slice(0, 7);
    if (parts.length >= 2) {
      const nodes: VisualSceneNodeSpec[] = parts.map((label, idx) => ({
        id: `n${idx + 1}`,
        kind: 'shape',
        shape: label.endsWith('?') ? 'diamond' : 'rounded',
        label: label.slice(0, 42),
        color: VIVID_COLORS[idx % VIVID_COLORS.length],
      }));
      const edges: VisualSceneEdgeSpec[] = parts.slice(0, -1).map((_, idx) => ({
        from: `n${idx + 1}`,
        to: `n${idx + 2}`,
        label: idx === parts.length - 2 ? 'Completes' : 'Next',
      }));
      return {
        summary: `Created a custom **${parts.length}-node connected visual flow** directly from your sequence (*${parts.join(' → ')}*).`,
        topology: 'pipeline',
        nodes,
        edges,
      };
    }
  }

  // 2. Check for Chart / Graph / Funnel / Radar / Illustration intent
  const wantsChart =
    forcedMode === 'chart' ||
    /\b(chart|graph|plot|bar|trend|line|funnel|radar|metrics|kpi|revenue|illustration|infographic|svg)\b/i.test(
      clean
    );

  if (wantsChart) {
    const chartKind: SvgChartKind = lower.includes('funnel')
      ? 'funnel'
      : lower.includes('radar') || lower.includes('spider')
      ? 'radar'
      : lower.includes('line') || lower.includes('trend') || lower.includes('growth')
      ? 'line'
      : lower.includes('illustration') || lower.includes('badge') || lower.includes('emblem')
      ? 'illustration'
      : 'bar';

    // Extract any Label: Number pairs from prompt (e.g. "Q1 40, Q2 65, Q3 88, Q4 120")
    const pairMatches = Array.from(
      clean.matchAll(/([A-Za-z0-9_/-]{1,14})\s*[:=]?\s*(\d{1,4})/g)
    );
    const series =
      pairMatches.length >= 2
        ? pairMatches.slice(0, 6).map((m, idx) => ({
            label: m[1],
            value: Number(m[2]),
            color: VIVID_COLORS[idx % VIVID_COLORS.length],
          }))
        : chartKind === 'funnel'
        ? [
            { label: 'Landing Visits', value: 100, color: '#6366f1' },
            { label: 'Interactive Try', value: 68, color: '#8b5cf6' },
            { label: 'Team Invite', value: 42, color: '#ec4899' },
            { label: 'Paid Upgrade', value: 24, color: '#10b981' },
          ]
        : [
            { label: 'Phase 1', value: 38, color: '#6366f1' },
            { label: 'Phase 2', value: 64, color: '#8b5cf6' },
            { label: 'Phase 3', value: 86, color: '#ec4899' },
            { label: 'Phase 4', value: 118, color: '#10b981' },
          ];

    const titleTopic = clean
      .replace(/^(create|draw|generate|make|build|show)\s+(a|an|the)?\s*/i, '')
      .slice(0, 42);

    return {
      summary: `Generated a custom **vector \`${chartKind}\` visual graphic** for *"${titleTopic}"* alongside editable takeaway nodes.`,
      topology: 'chart',
      chart: {
        chartKind,
        title: titleTopic.charAt(0).toUpperCase() + titleTopic.slice(1),
        series,
      },
      nodes: [
        {
          id: 'ins1',
          kind: 'sticky',
          label: `Primary Signal: Peak momentum across "${series[series.length - 1].label}" (${
            series[series.length - 1].value
          })`,
          color: '#86efac',
        },
        {
          id: 'ins2',
          kind: 'sticky',
          label: `Actionable Lever: Optimize "${series[0].label}" -> "${series[1].label}" handoff`,
          color: '#fde047',
        },
      ],
    };
  }

  // 3. Check for Wireframe / Screen Mockup intent
  if (/\b(wireframe|screen|page|landing|mockup|hero|layout|app ui)\b/i.test(clean)) {
    const subject = clean
      .replace(/^(create|draw|design|mock|wireframe|build)\s+(a|an|the)?\s*/i, '')
      .slice(0, 34);
    return {
      summary: `Constructed a **multi-part editable wireframe** for *"${subject}"* out of individual nav, hero, card, and CTA shapes (no locked frames—click any piece to restyle or resize!).`,
      topology: 'wireframe',
      nodes: [
        { id: 'w-nav', kind: 'shape', shape: 'rounded', label: `${subject} · Top Nav`, color: '#18181b' },
        { id: 'w-hero', kind: 'shape', shape: 'rounded', label: `Hero Headline · ${subject}`, color: '#6366f1' },
        { id: 'w-c1', kind: 'shape', shape: 'rect', label: 'Feature Card 01', color: '#0ea5e9' },
        { id: 'w-c2', kind: 'shape', shape: 'rect', label: 'Feature Card 02', color: '#8b5cf6' },
        { id: 'w-c3', kind: 'shape', shape: 'rect', label: 'Feature Card 03', color: '#ec4899' },
        { id: 'w-cta', kind: 'shape', shape: 'rounded', label: 'Primary Action CTA →', color: '#10b981' },
      ],
    };
  }

  // 4. Check for Hierarchy / Org / Tree / Architecture
  if (/\b(org|tree|hierarchy|taxonomy|cascad|schema|breakdown|pillars)\b/i.test(clean)) {
    const topic = clean
      .replace(/^(create|draw|build|make|map)\s+(a|an|the)?\s*/i, '')
      .slice(0, 34);
    return {
      summary: `Built a **multi-tier hierarchical tree diagram** for *"${topic}"* with magnetic parent-to-child connectors.`,
      topology: 'hierarchy',
      nodes: [
        { id: 'root', kind: 'shape', shape: 'rounded', label: topic, color: '#6366f1', tier: 0 },
        { id: 'b1', kind: 'shape', shape: 'rounded', label: 'Pillar 1 · Core Experience', color: '#0ea5e9', tier: 1 },
        { id: 'b2', kind: 'shape', shape: 'rounded', label: 'Pillar 2 · Intelligence & Data', color: '#8b5cf6', tier: 1 },
        { id: 'b3', kind: 'shape', shape: 'rounded', label: 'Pillar 3 · Growth & Scale', color: '#10b981', tier: 1 },
        { id: 'l1', kind: 'sticky', label: `Key Deliverable for ${topic.slice(0, 22)} UX`, color: '#93c5fd', tier: 2 },
        { id: 'l2', kind: 'sticky', label: 'Automated Pipeline & Telemetry Signals', color: '#c4b5fd', tier: 2 },
        { id: 'l3', kind: 'sticky', label: 'Self-Serve Adoption & Retention Loop', color: '#86efac', tier: 2 },
      ],
      edges: [
        { from: 'root', to: 'b1', label: 'Drives' },
        { from: 'root', to: 'b2', label: 'Powers' },
        { from: 'root', to: 'b3', label: 'Scales' },
        { from: 'b1', to: 'l1' },
        { from: 'b2', to: 'l2' },
        { from: 'b3', to: 'l3' },
      ],
    };
  }

  // 5. Check for Comparison / Versus / Pros & Cons
  if (/\b(vs\.?|versus|compare|comparison|pros|cons|trade-?off)\b/i.test(clean)) {
    const topic = clean.slice(0, 38);
    return {
      summary: `Mapped a **side-by-side visual comparison** for *"${topic}"* with connected synthesis takeaways.`,
      topology: 'comparison',
      nodes: [
        { id: 'h1', kind: 'shape', shape: 'rounded', label: 'Path A · High-Speed Approach', color: '#0ea5e9' },
        { id: 'h2', kind: 'shape', shape: 'rounded', label: 'Path B · Deep-Control Approach', color: '#8b5cf6' },
        { id: 'a1', kind: 'sticky', label: `Fastest time-to-value for "${topic.slice(0, 24)}"`, color: '#93c5fd' },
        { id: 'b1', kind: 'sticky', label: 'Higher customization & granular governance', color: '#c4b5fd' },
        { id: 'syn', kind: 'shape', shape: 'diamond', label: 'Recommended\nHybrid Path', color: '#10b981' },
      ],
      edges: [
        { from: 'h1', to: 'a1' },
        { from: 'h2', to: 'b1' },
        { from: 'a1', to: 'syn', label: 'Combines' },
        { from: 'b1', to: 'syn', label: 'Balances' },
      ],
    };
  }

  // 6. Default: Radial Concept Constellation / Architecture Visual
  const centerTitle = clean
    .replace(/^(create|draw|visualize|sketch|design|build|map|make)\s+(a|an|the|some)?\s*/i, '')
    .slice(0, 36);
  const words = centerTitle
    .split(/[\s,&+]+/)
    .filter((w) => w.length > 3)
    .slice(0, 4);

  const hubLabel = centerTitle.charAt(0).toUpperCase() + centerTitle.slice(1);
  return {
    summary: `Synthesized a **connected visual constellation** around *"${hubLabel}"* with custom shapes, vector accent strokes, and magnetic connectors. Ask me to add nodes, build a chart, or restyle any part!`,
    topology: 'radial',
    nodes: [
      { id: 'hub', kind: 'shape', shape: 'ellipse', label: hubLabel, color: '#6366f1' },
      {
        id: 's1',
        kind: 'shape',
        shape: 'rounded',
        label: `1 · ${words[0] ? words[0][0].toUpperCase() + words[0].slice(1) : 'Entry'} Trigger`,
        color: '#0ea5e9',
      },
      {
        id: 's2',
        kind: 'shape',
        shape: 'rounded',
        label: `2 · Core ${words[1] ? words[1][0].toUpperCase() + words[1].slice(1) : 'Engine'}`,
        color: '#8b5cf6',
      },
      {
        id: 's3',
        kind: 'sticky',
        label: `UX Principle: Keep "${hubLabel.slice(0, 24)}" tactile & self-explanatory`,
        color: '#fde047',
      },
      {
        id: 's4',
        kind: 'sticky',
        label: `Key Metric: Validate end-to-end completion & user delight`,
        color: '#86efac',
      },
    ],
    edges: [
      { from: 'hub', to: 's1', label: 'Initiates' },
      { from: 'hub', to: 's2', label: 'Orchestrates' },
      { from: 'hub', to: 's3', label: 'Guided By', dashed: true },
      { from: 'hub', to: 's4', label: 'Measures' },
    ],
  };
}

/**
 * Compiles a VisualSceneSpec into crisp, non-overlapping CanvasElements (with zero built-in frame clutter!)
 */
export function compileVisualSceneToElements(
  spec: VisualSceneSpec,
  anchorWorld: { x: number; y: number },
  startZIndex: number,
  authorName: string
): CanvasElement[] {
  const now = Date.now();
  const out: CanvasElement[] = [];
  let z = startZIndex + 1;
  const idMap = new Map<string, string>();
  const boxMap = new Map<string, { x: number; y: number; width: number; height: number }>();

  // 1. Chart + Insights Topology
  if (spec.chart) {
    const svgGraphic = buildCustomSvgDataUri(spec.chart);
    const imgId = vUid('svg-visual');
    const ix = Math.round(anchorWorld.x - 360);
    const iy = Math.round(anchorWorld.y - 170);

    const imgEl: ImageElement = {
      id: imgId,
      type: 'image',
      src: svgGraphic.src,
      naturalWidth: svgGraphic.width,
      naturalHeight: svgGraphic.height,
      caption: `${spec.chart.title} (AI Vector Graphic)`,
      x: ix,
      y: iy,
      width: svgGraphic.width,
      height: svgGraphic.height,
      color: '#6366f1',
      zIndex: z++,
      updatedAt: now,
    };
    out.push(imgEl);

    (spec.nodes || []).slice(0, 3).forEach((nd, idx) => {
      const sid = vUid('sticky');
      const sx = ix + svgGraphic.width + 95;
      const sy = iy + idx * 175;
      out.push({
        id: sid,
        type: 'sticky',
        x: sx,
        y: sy,
        width: 235,
        height: 152,
        color: nd.color || PASTEL_STICKIES[idx % PASTEL_STICKIES.length],
        text: nd.label,
        author: authorName || 'AI Visuals',
        zIndex: z++,
        updatedAt: now,
      });
      out.push({
        id: vUid('conn'),
        type: 'connector',
        fromId: imgId,
        toId: sid,
        fromPort: 'right',
        toPort: 'left',
        label: idx === 0 ? 'Insight' : 'Action',
        x: ix + svgGraphic.width,
        y: sy + 60,
        width: 95,
        height: 40,
        color: '#6366f1',
        strokeWidth: 2.2,
        animatedFlow: true,
        zIndex: z++,
        updatedAt: now,
      });
    });

    return out;
  }

  // 2. Editable Multi-Shape Wireframe Composition (no static frame!)
  if (spec.topology === 'wireframe') {
    const wx = Math.round(anchorWorld.x - 310);
    const wy = Math.round(anchorWorld.y - 220);
    const nodes = spec.nodes || [];

    // Outer device shell (editable unfilled shape)
    out.push({
      id: vUid('wf-shell'),
      type: 'shape',
      shape: 'rounded',
      x: wx,
      y: wy,
      width: 620,
      height: 440,
      color: '#6366f1',
      text: '',
      filled: false,
      strokeWidth: 2.5,
      zIndex: z++,
      updatedAt: now,
    });

    // Top Nav bar
    out.push({
      id: vUid('wf-nav'),
      type: 'shape',
      shape: 'rounded',
      x: wx + 24,
      y: wy + 22,
      width: 572,
      height: 46,
      color: '#18181b',
      text: nodes[0]?.label || 'Navigation · Brand · Actions',
      filled: true,
      zIndex: z++,
      updatedAt: now,
    });

    // Hero Banner
    const heroId = vUid('wf-hero');
    out.push({
      id: heroId,
      type: 'shape',
      shape: 'rounded',
      x: wx + 24,
      y: wy + 86,
      width: 572,
      height: 112,
      color: '#6366f1',
      text: nodes[1]?.label || 'Hero Value Proposition & Visual Hook',
      filled: true,
      zIndex: z++,
      updatedAt: now,
    });

    // 3 Feature Cards
    [0, 1, 2].forEach((i) => {
      out.push({
        id: vUid(`wf-card-${i}`),
        type: 'shape',
        shape: 'rounded',
        x: wx + 24 + i * 196,
        y: wy + 218,
        width: 180,
        height: 112,
        color: VIVID_COLORS[(i + 2) % VIVID_COLORS.length],
        text: nodes[2 + i]?.label || `Feature Module 0${i + 1}`,
        filled: false,
        strokeWidth: 2.2,
        zIndex: z++,
        updatedAt: now,
      });
    });

    // Primary CTA Button + Sketch Vector Underline Accent
    const ctaId = vUid('wf-cta');
    out.push({
      id: ctaId,
      type: 'shape',
      shape: 'rounded',
      x: wx + 195,
      y: wy + 354,
      width: 230,
      height: 56,
      color: '#10b981',
      text: nodes[5]?.label || 'Get Started Free →',
      filled: true,
      zIndex: z++,
      updatedAt: now,
    });

    const accentStroke: PenElement = {
      id: vUid('wf-accent'),
      type: 'pen',
      x: wx + 205,
      y: wy + 418,
      width: 210,
      height: 12,
      color: '#10b981',
      strokeWidth: 3,
      points: [
        { x: wx + 205, y: wy + 422, pressure: 0.35 },
        { x: wx + 310, y: wy + 416, pressure: 0.75 },
        { x: wx + 415, y: wy + 423, pressure: 0.4 },
      ],
      zIndex: z++,
      updatedAt: now,
    };
    out.push(accentStroke);

    return out;
  }

  // 3. General Graph Topologies: radial, hierarchy, comparison, pipeline
  const nodes = (spec.nodes && spec.nodes.length > 0
    ? spec.nodes
    : buildPromptDrivenSceneSpec('Visual Concept').nodes!
  ).slice(0, 8);

  nodes.forEach((nd, idx) => {
    const realId = vUid(nd.kind === 'sticky' ? 'sticky' : 'shape');
    idMap.set(nd.id, realId);

    let x = anchorWorld.x;
    let y = anchorWorld.y;
    const isSticky = nd.kind === 'sticky';
    const isDiamond = nd.shape === 'diamond';
    const width = isSticky ? 225 : isDiamond ? 185 : 210;
    const height = isSticky ? 152 : isDiamond ? 128 : 88;

    if (spec.topology === 'radial') {
      if (idx === 0) {
        x = anchorWorld.x - width / 2;
        y = anchorWorld.y - height / 2;
      } else {
        const spokeCount = Math.max(1, nodes.length - 1);
        const angle = -Math.PI / 2 + ((idx - 1) * 2 * Math.PI) / spokeCount;
        const rx = 340;
        const ry = 235;
        x = anchorWorld.x + Math.cos(angle) * rx - width / 2;
        y = anchorWorld.y + Math.sin(angle) * ry - height / 2;
      }
    } else if (spec.topology === 'hierarchy') {
      const tier =
        typeof nd.tier === 'number' ? nd.tier : idx === 0 ? 0 : idx <= 3 ? 1 : 2;
      const sameTier = nodes.filter((item, i) => {
        const t = typeof item.tier === 'number' ? item.tier : i === 0 ? 0 : i <= 3 ? 1 : 2;
        return t === tier;
      });
      const posInTier = Math.max(0, sameTier.indexOf(nd));
      const rowW = sameTier.length * 255;
      x = anchorWorld.x - rowW / 2 + posInTier * 255 + 20;
      y = anchorWorld.y - 210 + tier * 195;
    } else if (spec.topology === 'comparison') {
      const col = idx === nodes.length - 1 ? 2 : idx % 2;
      const row = idx === nodes.length - 1 ? 0.5 : Math.floor(idx / 2);
      x = anchorWorld.x - 380 + col * 290;
      y = anchorWorld.y - 140 + row * 185;
    } else {
      // pipeline (wrap cleanly after 4 columns)
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const totalCols = Math.min(4, nodes.length);
      x = anchorWorld.x - (totalCols * 265) / 2 + col * 265;
      y = anchorWorld.y - 80 + row * 205;
    }

    x = Math.round(x);
    y = Math.round(y);
    boxMap.set(nd.id, { x, y, width, height });

    if (isSticky) {
      const st: StickyElement = {
        id: realId,
        type: 'sticky',
        x,
        y,
        width,
        height,
        color: nd.color || PASTEL_STICKIES[idx % PASTEL_STICKIES.length],
        text: nd.label,
        author: authorName || 'AI Co-Creator',
        zIndex: z++,
        updatedAt: now,
      };
      out.push(st);
    } else {
      const sh: ShapeElement = {
        id: realId,
        type: 'shape',
        shape: nd.shape || 'rounded',
        x,
        y,
        width,
        height,
        color: nd.color || VIVID_COLORS[idx % VIVID_COLORS.length],
        text: nd.label,
        filled: true,
        zIndex: z++,
        updatedAt: now,
      };
      out.push(sh);
    }
  });

  // Wire edges with smart facing ports
  const edges: VisualSceneEdgeSpec[] =
    spec.edges && spec.edges.length > 0
      ? spec.edges
      : nodes.slice(0, -1).map((n, i) => ({
          from: spec.topology === 'radial' ? nodes[0].id : n.id,
          to: nodes[i + 1].id,
        }));

  edges.forEach((ed, idx) => {
    const fromReal = idMap.get(ed.from);
    const toReal = idMap.get(ed.to);
    const boxA = boxMap.get(ed.from);
    const boxB = boxMap.get(ed.to);
    if (!fromReal || !toReal || !boxA || !boxB || fromReal === toReal) return;

    const dx = boxB.x + boxB.width / 2 - (boxA.x + boxA.width / 2);
    const dy = boxB.y + boxB.height / 2 - (boxA.y + boxA.height / 2);
    let fromPort: AnchorSide = 'right';
    let toPort: AnchorSide = 'left';
    if (Math.abs(dy) > Math.abs(dx) * 0.85) {
      fromPort = dy >= 0 ? 'bottom' : 'top';
      toPort = dy >= 0 ? 'top' : 'bottom';
    } else if (dx < 0) {
      fromPort = 'left';
      toPort = 'right';
    }

    const conn: ConnectorElement = {
      id: vUid('conn'),
      type: 'connector',
      fromId: fromReal,
      toId: toReal,
      fromPort,
      toPort,
      label: ed.label,
      dashed: ed.dashed,
      animatedFlow: !ed.dashed,
      x: Math.round((boxA.x + boxB.x) / 2),
      y: Math.round((boxA.y + boxB.y) / 2),
      width: 90,
      height: 40,
      color: VIVID_COLORS[idx % VIVID_COLORS.length],
      strokeWidth: 2.3,
      zIndex: startZIndex + 1,
      updatedAt: now,
    };
    out.push(conn);
  });

  return out;
}

/**
 * Co-edits existing selected elements on the canvas (arrange in circle/row/grid, connect chain, or apply color theme)
 */
export function applySelectionVisualCoEdit(
  action: 'circle' | 'row' | 'grid' | 'connect' | 'palette-sunset' | 'palette-ocean',
  elements: CanvasElement[],
  selectedIds: string[]
): {
  updatedElements?: CanvasElement[];
  spawnedElements?: CanvasElement[];
  summary: string;
} {
  const targets = elements.filter(
    (e) => selectedIds.includes(e.id) && e.type !== 'connector' && e.type !== 'frame'
  );
  if (targets.length === 0) {
    return {
      summary:
        'Select 2 or more shapes, stickies, or visuals on the canvas first so I can arrange, connect, or restyle them together!',
    };
  }

  const now = Date.now();
  const cx = targets.reduce((s, e) => s + e.x + e.width / 2, 0) / targets.length;
  const cy = targets.reduce((s, e) => s + e.y + e.height / 2, 0) / targets.length;

  if (action === 'circle') {
    const r = Math.max(200, targets.length * 48);
    const updated = targets.map((el, idx) => {
      const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / targets.length;
      return {
        ...el,
        x: Math.round(cx + Math.cos(ang) * r - el.width / 2),
        y: Math.round(cy + Math.sin(ang) * r - el.height / 2),
        updatedAt: now,
      };
    });
    return {
      updatedElements: updated,
      summary: `Arranged **${updated.length} selected items** into a balanced radial ring.`,
    };
  }

  if (action === 'row') {
    const gap = 42;
    const totalW = targets.reduce((s, e) => s + e.width, 0) + gap * (targets.length - 1);
    let cursorX = cx - totalW / 2;
    const updated = targets.map((el) => {
      const nx = Math.round(cursorX);
      cursorX += el.width + gap;
      return {
        ...el,
        x: nx,
        y: Math.round(cy - el.height / 2),
        updatedAt: now,
      };
    });
    return {
      updatedElements: updated,
      summary: `Aligned **${updated.length} selected items** into a clean horizontal sequence.`,
    };
  }

  if (action === 'grid') {
    const cols = Math.max(2, Math.ceil(Math.sqrt(targets.length)));
    const cellW = Math.max(...targets.map((t) => t.width)) + 36;
    const cellH = Math.max(...targets.map((t) => t.height)) + 36;
    const startX = cx - (cols * cellW) / 2;
    const rows = Math.ceil(targets.length / cols);
    const startY = cy - (rows * cellH) / 2;

    const updated = targets.map((el, idx) => ({
      ...el,
      x: Math.round(startX + (idx % cols) * cellW),
      y: Math.round(startY + Math.floor(idx / cols) * cellH),
      updatedAt: now,
    }));
    return {
      updatedElements: updated,
      summary: `Snapped **${updated.length} selected items** into a crisp ${cols}-column visual grid.`,
    };
  }

  if (action === 'connect') {
    if (targets.length < 2) {
      return { summary: 'Select at least 2 items on the canvas to wire magnetic connectors between them.' };
    }
    const sorted = [...targets].sort((a, b) => a.x - b.x || a.y - b.y);
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const conns: ConnectorElement[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      conns.push({
        id: vUid('conn-chain'),
        type: 'connector',
        fromId: sorted[i].id,
        toId: sorted[i + 1].id,
        fromPort: 'right',
        toPort: 'left',
        animatedFlow: true,
        x: sorted[i].x + sorted[i].width,
        y: sorted[i].y + 40,
        width: 80,
        height: 40,
        color: '#6366f1',
        strokeWidth: 2.3,
        zIndex: maxZ + i + 1,
        updatedAt: now,
      });
    }
    return {
      spawnedElements: conns,
      summary: `Wired **${conns.length} animated magnetic connectors** across your ${sorted.length} selected elements.`,
    };
  }

  const ramp =
    action === 'palette-sunset'
      ? ['#f43f5e', '#f97316', '#f59e0b', '#ec4899', '#8b5cf6']
      : ['#0ea5e9', '#14b8a6', '#6366f1', '#10b981', '#3b82f6'];
  const stickyRamp =
    action === 'palette-sunset'
      ? ['#fda4af', '#fdba74', '#fde047', '#c4b5fd']
      : ['#93c5fd', '#86efac', '#c4b5fd', '#fde047'];

  const updated = targets.map((el, idx) => ({
    ...el,
    color:
      el.type === 'sticky'
        ? stickyRamp[idx % stickyRamp.length]
        : ramp[idx % ramp.length],
    updatedAt: now,
  }));
  return {
    updatedElements: updated,
    summary: `Applied harmonious **${
      action === 'palette-sunset' ? 'Warm Sunset' : 'Cool Ocean'
    }** palette across **${updated.length} elements**.`,
  };
}
