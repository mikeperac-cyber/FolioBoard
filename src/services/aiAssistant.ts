import type {
  AIAuthSession,
  AIMessage,
  AIProviderId,
  AIProvidersVault,
  CanvasElement,
  ConnectorElement,
  ShapeElement,
  StickyElement,
  UIPreviewElement,
} from '../types/whiteboard';
import { AI_PROVIDERS, LOCAL_ZERO_KEY_PROVIDERS } from '../data/aiProviders';
import { callSignedInAISession } from './aiAuth';
import {
  applySelectionVisualCoEdit,
  buildPromptDrivenSceneSpec,
  compileVisualSceneToElements,
  VISUAL_SCENE_SYSTEM_PROMPT,
  type VisualSceneSpec,
} from './aiVisualSynthesizer';

export type AIAssistIntent =
  | 'create-visual'
  | 'chart-svg'
  | 'co-edit'
  | 'branch'
  | 'critique'
  | 'flow'
  | 'rewrite'
  | 'sketch-to-ui'
  | 'chat';

export type AICoEditAction =
  | 'circle'
  | 'row'
  | 'grid'
  | 'connect'
  | 'palette-sunset'
  | 'palette-ocean';

export interface AIAssistResult {
  reply: string;
  providerLabel: string;
  usedLiveApi: boolean;
  updatedCredits?: number;
  spawnedElements?: CanvasElement[];
  updatedElements?: CanvasElement[];
  suggestedStickies?: string[];
}

async function callConfiguredOrSignedInProvider(
  systemPrompt: string,
  userPrompt: string,
  providerId: AIProviderId,
  vault: AIProvidersVault,
  authSession?: AIAuthSession | null,
  modelOverride?: string,
  history?: AIMessage[]
): Promise<{ text: string; label: string; updatedCredits?: number } | null> {
  const def = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const cfg = vault[def.id];
  const chosenModel = (modelOverride || cfg?.model || def.defaultModel).trim();
  const key = cfg?.apiKey?.trim() || '';
  const endpointBase = cfg?.customEndpoint || def.baseUrl;

  const recentTurns = (history || [])
    .slice(-6)
    .filter((m) => m.content?.trim())
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 500),
    }));

  // 1. If the user configured a BYOK key for the selected provider (or picked a local zero-key engine), try that provider + chosen model directly first
  if (key || LOCAL_ZERO_KEY_PROVIDERS.has(def.id)) {
    try {
      if (def.protocol === 'gemini' && key) {
        const endpoint = `${endpointBase}/${chosenModel}:generateContent?key=${encodeURIComponent(key)}`;
        const historyText =
          recentTurns.length > 0
            ? `Recent chat:\n${recentTurns.map((t) => `${t.role}: ${t.content}`).join('\n')}\n\n`
            : '';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${historyText}${userPrompt}` }] }],
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return { text, label: `${def.name} · ${chosenModel}` };
        }
      } else if (def.protocol === 'anthropic' && key) {
        const res = await fetch(endpointBase, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': key,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify({
            model: chosenModel,
            max_tokens: 900,
            system: systemPrompt,
            messages: [
              ...recentTurns.map((t) => ({
                role: t.role === 'assistant' ? 'assistant' : 'user',
                content: t.content,
              })),
              { role: 'user', content: userPrompt },
            ],
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.content?.[0]?.text;
          if (text) return { text, label: `${def.name} · ${chosenModel}` };
        }
      } else {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (key) headers.Authorization = `Bearer ${key}`;
        const res = await fetch(endpointBase, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: chosenModel,
            messages: [
              { role: 'system', content: systemPrompt },
              ...recentTurns,
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.65,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.choices?.[0]?.message?.content;
          if (text) return { text, label: `${def.name} · ${chosenModel}` };
        }
      }
    } catch {
      // Fall through to signed-in session or studio visual engine
    }
  }

  // 2. Zero-Key Sign-In Session (routes with preferred provider + chosen model)
  if (authSession) {
    const signedRes = await callSignedInAISession(
      authSession,
      systemPrompt,
      userPrompt,
      def.id,
      chosenModel
    );
    if (signedRes) {
      return {
        text: signedRes.text || '',
        label: `${def.name} · ${chosenModel} (${authSession.providerBadge})`,
        updatedCredits: signedRes.updatedCredits,
      };
    }
  }

  return null;
}

function parseVisualSceneJson(raw: string): VisualSceneSpec | null {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw.replace(/```json|```/gi, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const obj = JSON.parse(match[0]);
    if (obj && (Array.isArray(obj.nodes) || obj.chart || typeof obj.topology === 'string')) {
      return {
        summary:
          typeof obj.summary === 'string' && obj.summary.trim()
            ? obj.summary.trim()
            : 'Created custom editable visuals on your canvas.',
        topology: obj.topology || (obj.chart ? 'chart' : 'radial'),
        nodes: Array.isArray(obj.nodes) ? obj.nodes : undefined,
        edges: Array.isArray(obj.edges) ? obj.edges : undefined,
        chart: obj.chart && typeof obj.chart === 'object' ? obj.chart : undefined,
      };
    }
  } catch {}
  return null;
}

function detectCoEditActionFromPrompt(prompt: string): AICoEditAction | null {
  const lower = prompt.toLowerCase();
  if (/\b(circle|ring|orbit|radial)\b/.test(lower)) return 'circle';
  if (/\b(row|line up|horizontal|align)\b/.test(lower)) return 'row';
  if (/\b(grid|matrix|columns)\b/.test(lower)) return 'grid';
  if (/\b(connect|wire|link)\b/.test(lower)) return 'connect';
  if (/\b(warm|sunset|coral|amber)\b/.test(lower)) return 'palette-sunset';
  if (/\b(cool|ocean|blue|teal|recolor|restyle)\b/.test(lower)) return 'palette-ocean';
  return null;
}

function summarizeBoardContext(elements: CanvasElement[], selectedIds: string[]): string {
  const stickies = elements
    .filter((e): e is StickyElement => e.type === 'sticky' && Boolean(e.text?.trim()))
    .map((s) => `- [Sticky] "${s.text.trim().slice(0, 90)}"`);
  const shapes = elements
    .filter((e): e is ShapeElement => e.type === 'shape' && Boolean(e.text?.trim()))
    .map((s) => `- [${s.shape}] "${s.text!.trim().slice(0, 80)}"`);
  const selectedText = elements
    .filter((e) => selectedIds.includes(e.id) && 'text' in e && Boolean((e as any).text))
    .map((e) => `"${String((e as any).text).trim()}"`)
    .join(', ');

  return [
    `Total elements: ${elements.length}`,
    selectedText ? `Currently selected: ${selectedText}` : 'No specific element selected.',
    ...stickies.slice(0, 10),
    ...shapes.slice(0, 6),
  ].join('\n');
}

const uid = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export async function runAIDesignAssistant(params: {
  intent: AIAssistIntent;
  prompt: string;
  elements: CanvasElement[];
  selectedIds: string[];
  providerId: AIProviderId;
  modelOverride?: string;
  vault: AIProvidersVault;
  authSession?: AIAuthSession | null;
  anchorWorld: { x: number; y: number };
  authorName: string;
  history?: AIMessage[];
  coEditAction?: AICoEditAction;
}): Promise<AIAssistResult> {
  const {
    intent,
    prompt,
    elements,
    selectedIds,
    providerId,
    modelOverride,
    vault,
    authSession,
    anchorWorld,
    authorName,
    history,
    coEditAction,
  } = params;

  const def = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const chosenModel = (modelOverride || vault[def.id]?.model || def.defaultModel).trim();
  const defaultProviderTag = authSession
    ? `${def.name} · ${chosenModel} (${authSession.providerBadge})`
    : `${def.name} · ${chosenModel}`;

  const boardSummary = summarizeBoardContext(elements, selectedIds);
  const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
  const now = Date.now();

  const selectedNode = elements.find(
    (e) => selectedIds.includes(e.id) && (e.type === 'sticky' || e.type === 'shape')
  ) as StickyElement | ShapeElement | undefined;

  const seedTopic =
    prompt.trim() ||
    (selectedNode?.text?.trim() ? selectedNode.text.trim() : 'Collaborative product architecture');

  // 0A. CO-EDIT EXISTING SELECTED VISUALS ON CANVAS (Arrange / Connect / Restyle)
  const inferredCoEdit =
    intent === 'co-edit'
      ? coEditAction || detectCoEditActionFromPrompt(prompt) || 'circle'
      : selectedIds.length >= 2 && intent === 'chat'
      ? detectCoEditActionFromPrompt(prompt)
      : null;

  if (inferredCoEdit) {
    const coRes = applySelectionVisualCoEdit(inferredCoEdit, elements, selectedIds);
    return {
      reply: coRes.summary,
      providerLabel: `${defaultProviderTag} · Visual Co-Editor`,
      usedLiveApi: Boolean(authSession),
      updatedElements: coRes.updatedElements,
      spawnedElements: coRes.spawnedElements,
    };
  }

  // 0B. GENERATIVE CUSTOM VISUAL CREATION & SVG VECTOR CHARTS (NO BUILT-IN FRAMES!)
  const wantsVisualInChat =
    intent === 'create-visual' ||
    intent === 'chart-svg' ||
    (intent === 'chat' &&
      (prompt.includes('->') ||
        prompt.includes('→') ||
        /\b(draw|create|build|visualize|diagram|map|architecture|wireframe|mockup|screen|chart|graph|plot|funnel|radar|svg|illustration|infographic|vs\.?|compare|hierarchy|tree)\b/i.test(
          prompt
        )));

  if (wantsVisualInChat) {
    const forcedMode = intent === 'chart-svg' ? 'chart' : 'visual';
    const liveCall = await callConfiguredOrSignedInProvider(
      VISUAL_SCENE_SYSTEM_PROMPT,
      `User visual request: ${seedTopic}\nMode preference: ${forcedMode}\nCurrent canvas context:\n${boardSummary}`,
      providerId,
      vault,
      authSession,
      chosenModel,
      history
    );

    const parsedSpec =
      (liveCall?.text ? parseVisualSceneJson(liveCall.text) : null) ||
      buildPromptDrivenSceneSpec(seedTopic, forcedMode);

    if (intent === 'chart-svg' && !parsedSpec.chart) {
      const chartFallback = buildPromptDrivenSceneSpec(seedTopic, 'chart');
      parsedSpec.chart = chartFallback.chart;
      parsedSpec.topology = 'chart';
    }

    const spawned = compileVisualSceneToElements(parsedSpec, anchorWorld, maxZ, authorName);

    return {
      reply: `${parsedSpec.summary}\n\nEvery shape, vector graphic, and magnetic connector is **individually editable** on the canvas (zero locked frames). Select them anytime to co-arrange, recolor, or branch deeper!`,
      providerLabel: liveCall?.label || defaultProviderTag,
      usedLiveApi: Boolean(liveCall?.text),
      updatedCredits: liveCall?.updatedCredits,
      spawnedElements: spawned,
    };
  }

  // 0C. SKETCH / STICKY CLUSTER -> LIVE INTERACTIVE UI COMPONENT CARD
  if (intent === 'sketch-to-ui') {
    const lower = seedTopic.toLowerCase();
    const variant: UIPreviewElement['variant'] =
      lower.includes('price') || lower.includes('plan')
        ? 'pricing'
        : lower.includes('pay') || lower.includes('cart') || lower.includes('checkout')
        ? 'checkout'
        : lower.includes('metric') || lower.includes('analytic') || lower.includes('dashboard')
        ? 'dashboard'
        : 'onboarding';

    const cardId = uid('ui-preview');
    const cardX = selectedNode
      ? selectedNode.x + selectedNode.width + 120
      : Math.round(anchorWorld.x - 180);
    const cardY = selectedNode ? selectedNode.y - 20 : Math.round(anchorWorld.y - 140);

    const headline =
      variant === 'checkout'
        ? 'Express One-Tap Checkout'
        : variant === 'pricing'
        ? 'Pro Design Team Plan'
        : variant === 'dashboard'
        ? 'Live Workspace Pulse'
        : `Welcome to ${seedTopic.slice(0, 26)}`;

    const subheadline =
      variant === 'checkout'
        ? 'Zero hidden fees · Instant Apple Pay & Link confirmation'
        : variant === 'pricing'
        ? 'Unlimited multiplayer rooms, AI Copilot & 2x Retina exports'
        : variant === 'dashboard'
        ? '98.4% collaborative sync · 14 active sprint reviewers'
        : 'Get your whole product team sketching & shipping in 30 seconds.';

    const previewEl: UIPreviewElement = {
      id: cardId,
      type: 'ui-preview',
      x: cardX,
      y: cardY,
      width: 350,
      height: 270,
      color: '#6366f1',
      title: `Live UI · ${variant.toUpperCase()}`,
      variant,
      headline,
      subheadline,
      primaryCta: variant === 'checkout' ? 'Pay $24.00 Now' : 'Continue →',
      secondaryCta: 'Preview States',
      codeSnippet: `<section className="rounded-2xl p-6 bg-white shadow-xl border">\n  <h3 className="text-lg font-bold">${headline}</h3>\n  <p className="text-sm text-zinc-500 mt-1">${subheadline}</p>\n  <button className="mt-4 w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold">\n    ${variant === 'checkout' ? 'Pay $24.00 Now' : 'Continue →'}\n  </button>\n</section>`,
      zIndex: maxZ + 2,
      updatedAt: now,
    };

    const spawned: CanvasElement[] = [previewEl];
    if (selectedNode) {
      spawned.unshift({
        id: uid('conn-ui'),
        type: 'connector',
        fromId: selectedNode.id,
        toId: cardId,
        fromPort: 'right',
        toPort: 'left',
        label: 'Synthesized UI',
        x: selectedNode.x + selectedNode.width,
        y: cardY + 100,
        width: 120,
        height: 40,
        color: '#8b5cf6',
        strokeWidth: 2.4,
        animatedFlow: true,
        zIndex: maxZ + 1,
        updatedAt: now,
      });
    }

    return {
      reply: `Synthesized a **live interactive \`${variant}\` UI component card** from *"${seedTopic.slice(0, 42)}"* — click its interactive controls or toggle **JSX Code** right on the canvas!`,
      providerLabel: defaultProviderTag,
      usedLiveApi: Boolean(authSession),
      spawnedElements: spawned,
    };
  }

  // 1. MIND-MAP / EXPAND IDEAS WITH MAGNETIC STICKY CONNECTIONS
  if (intent === 'branch') {
    const liveCall = await callConfiguredOrSignedInProvider(
      'You are a Principal Product & UX Ideation Partner. Return ONLY a JSON array of 4 sharp, creative sub-ideas (each under 85 chars) expanding on the topic.',
      `Topic: ${seedTopic}\nBoard Context:\n${boardSummary}`,
      providerId,
      vault,
      authSession,
      chosenModel,
      history
    );

    let branches: string[] = [];
    if (liveCall?.text) {
      const m = liveCall.text.match(/\[[\s\S]*\]/);
      if (m) {
        try {
          const parsed = JSON.parse(m[0]);
          if (Array.isArray(parsed)) branches = parsed.slice(0, 4).map(String);
        } catch {}
      }
    }

    if (branches.length === 0) {
      const short = seedTopic.slice(0, 38);
      branches = [
        `User Hook: Instant first-3-second clarity around "${short}"`,
        `Interaction Craft: Tactile micro-feedback & keyboard-first flow`,
        `Edge Case Guardrail: Graceful empty, loading & offline recovery`,
        `Success Signal: Measure completion speed & delight retention`,
      ];
    }

    const spawned: CanvasElement[] = [];
    let parentId = selectedNode?.id;
    const parentX = selectedNode ? selectedNode.x : anchorWorld.x - 260;
    const parentY = selectedNode ? selectedNode.y : anchorWorld.y - 80;
    const parentW = selectedNode ? selectedNode.width : 230;
    const parentH = selectedNode ? selectedNode.height : 155;

    if (!parentId) {
      parentId = uid('sticky-root');
      spawned.push({
        id: parentId,
        type: 'sticky',
        x: Math.round(parentX),
        y: Math.round(parentY),
        width: parentW,
        height: parentH,
        color: '#fde047',
        text: seedTopic,
        author: authorName,
        zIndex: maxZ + 1,
        updatedAt: now,
      });
    }

    const palette = ['#c4b5fd', '#86efac', '#93c5fd', '#fda4af'];
    const labels = ['Explore', 'UX Craft', 'Risk', 'Metric'];
    const totalHeight = branches.length * 170;
    const startY = parentY + parentH / 2 - totalHeight / 2;

    branches.forEach((idea, idx) => {
      const childId = uid('sticky-branch');
      const cx = Math.round(parentX + parentW + 135);
      const cy = Math.round(startY + idx * 175);

      spawned.push({
        id: childId,
        type: 'sticky',
        x: cx,
        y: cy,
        width: 230,
        height: 150,
        color: palette[idx % palette.length],
        text: idea,
        author: 'AI Copilot',
        zIndex: maxZ + 2 + idx * 2,
        updatedAt: now,
      });

      const conn: ConnectorElement = {
        id: uid('conn'),
        type: 'connector',
        fromId: parentId!,
        toId: childId,
        fromPort: 'right',
        toPort: 'left',
        label: labels[idx % labels.length],
        x: parentX,
        y: cy,
        width: 135,
        height: 120,
        color: '#6366f1',
        strokeWidth: 2.2,
        animatedFlow: true,
        zIndex: maxZ + 1 + idx * 2,
        updatedAt: now,
      };
      spawned.push(conn);
    });

    return {
      reply: `Mapped **4 connected sticky branches** radiating from *"${seedTopic.slice(0, 48)}"*. Drag any sticky note around — the magnetic Bezier connectors automatically re-route to the cleanest edge.`,
      providerLabel: liveCall?.label || defaultProviderTag,
      usedLiveApi: Boolean(liveCall?.text),
      updatedCredits: liveCall?.updatedCredits,
      spawnedElements: spawned,
    };
  }

  // 2. GENERATE CONNECTED UX FLOW DIAGRAM
  if (intent === 'flow') {
    const liveCall = await callConfiguredOrSignedInProvider(
      'You are a Staff UX Architect. Return ONLY a JSON array of 4 short step titles (under 36 chars each) for a user flow.',
      `User flow to design: ${seedTopic}`,
      providerId,
      vault,
      authSession,
      chosenModel,
      history
    );

    let steps: string[] = [];
    if (liveCall?.text) {
      const m = liveCall.text.match(/\[[\s\S]*\]/);
      if (m) {
        try {
          const parsed = JSON.parse(m[0]);
          if (Array.isArray(parsed)) steps = parsed.slice(0, 4).map(String);
        } catch {}
      }
    }

    if (steps.length === 0) {
      steps = [
        `1. Entry · ${seedTopic.slice(0, 22)}`,
        '2. Guided Intent & Preview',
        '3. Instant Validation Check',
        '4. Live Success & Share State',
      ];
    }

    const spawned: CanvasElement[] = [];
    const nodeColors = ['#6366f1', '#8b5cf6', '#0ea5e9', '#10b981'];
    const baseX = Math.round(anchorWorld.x - 420);
    const baseY = Math.round(anchorWorld.y - 40);
    const stepIds: string[] = [];

    steps.forEach((stepTitle, i) => {
      const nid = uid('flow-node');
      stepIds.push(nid);
      spawned.push({
        id: nid,
        type: 'shape',
        shape: i === 2 ? 'diamond' : 'rounded',
        x: baseX + i * 265,
        y: i === 2 ? baseY - 18 : baseY,
        width: 195,
        height: i === 2 ? 124 : 88,
        color: nodeColors[i % nodeColors.length],
        text: stepTitle,
        filled: true,
        zIndex: maxZ + 2 + i,
        updatedAt: now,
      });

      if (i > 0) {
        spawned.push({
          id: uid('conn-flow'),
          type: 'connector',
          fromId: stepIds[i - 1],
          toId: nid,
          fromPort: 'right',
          toPort: 'left',
          label: i === 3 ? 'Verified' : undefined,
          x: baseX + (i - 1) * 265 + 195,
          y: baseY,
          width: 70,
          height: 40,
          color: '#6366f1',
          strokeWidth: 2.4,
          animatedFlow: true,
          zIndex: maxZ + 1,
          updatedAt: now,
        });
      }
    });

    const noteId = uid('sticky-ux');
    spawned.push({
      id: noteId,
      type: 'sticky',
      x: baseX + 250,
      y: baseY + 145,
      width: 225,
      height: 145,
      color: '#fde047',
      text: `Design Note:\nKeep cognitive load to 1 primary action per step for "${seedTopic.slice(0, 32)}".`,
      author: 'AI UX Spec',
      zIndex: maxZ + 12,
      updatedAt: now,
    });
    spawned.push({
      id: uid('conn-note'),
      type: 'connector',
      fromId: noteId,
      toId: stepIds[1],
      fromPort: 'top',
      toPort: 'bottom',
      dashed: true,
      x: baseX + 265,
      y: baseY + 88,
      width: 40,
      height: 55,
      color: '#f59e0b',
      strokeWidth: 2,
      zIndex: maxZ + 11,
      updatedAt: now,
    });

    return {
      reply: `Architected a **4-stage connected UX flow** with a decision diamond and linked design-rationale sticky for *"${seedTopic}"*.`,
      providerLabel: liveCall?.label || defaultProviderTag,
      usedLiveApi: Boolean(liveCall?.text),
      updatedCredits: liveCall?.updatedCredits,
      spawnedElements: spawned,
    };
  }

  // 3. POLISH / REWRITE SELECTED STICKY & SHAPE COPY
  if (intent === 'rewrite') {
    const targets = elements.filter(
      (e): e is StickyElement | ShapeElement =>
        selectedIds.includes(e.id) && (e.type === 'sticky' || e.type === 'shape')
    );

    if (targets.length === 0) {
      return {
        reply:
          'Select one or more **sticky notes or shapes** on the canvas first, then click **Polish** to tighten their UX phrasing in place.',
        providerLabel: defaultProviderTag,
        usedLiveApi: false,
      };
    }

    const updated: CanvasElement[] = [];
    for (const item of targets) {
      const orig = (item.text || '').trim() || seedTopic;
      const liveCall = await callConfiguredOrSignedInProvider(
        'Rewrite this whiteboard note into crisp, punchy, executive-ready product design copy under 95 characters. Return plain text only, no quotes.',
        orig,
        providerId,
        vault,
        authSession,
        chosenModel,
        history
      );

      const polished = liveCall?.text
        ? liveCall.text.replace(/^["']|["']$/g, '').trim()
        : orig.startsWith('✦ ')
        ? orig
        : `✦ ${orig.charAt(0).toUpperCase()}${orig.slice(1).replace(/\.$/, '')} — ship with clear visual hierarchy & zero friction.`;

      updated.push({
        ...item,
        text: polished,
        updatedAt: Date.now(),
      });
    }

    return {
      reply: `Polished copy on **${updated.length} selected element${updated.length > 1 ? 's' : ''}** (press \`Ctrl+Z\` anytime to compare before/after).`,
      providerLabel: defaultProviderTag,
      usedLiveApi: Boolean(authSession),
      updatedElements: updated,
    };
  }

  // 4. DESIGN CRITIQUE OR CONVERSATIONAL VISUAL CO-DESIGN PARTNER
  const stickyCount = elements.filter((e) => e.type === 'sticky').length;
  const shapeCount = elements.filter((e) => e.type === 'shape').length;
  const connCount = elements.filter((e) => e.type === 'connector').length;

  const liveCritique = await callConfiguredOrSignedInProvider(
    'You are a warm, incisive Design Director and Visual Architect collaborating inside an infinite whiteboard. Give 3 concise bullet points of actionable visual design & layout advice under 130 words total, without suggesting canned frames.',
    `User message: ${prompt || 'Critique my current visuals and suggest next design moves.'}\n\nBoard snapshot:\n${boardSummary}`,
    providerId,
    vault,
    authSession,
    chosenModel,
    history
  );

  const fallbackAdvice = [
    `• **Visual Structure (${shapeCount} shapes, ${stickyCount} stickies, ${connCount} connectors)**: Try typing an arrow chain like \`Signup -> Verify -> Workspace\` in chat to build custom connected geometry right on the board.`,
    `• **Data & Vector Graphics**: Click **Chart / SVG** or ask *"Create a bar chart: Q1 42, Q2 68, Q3 95"* to generate crisp scalable SVG visuals with linked insights.`,
    `• **Interactive Co-Editing**: Select any group of nodes and use the **Ring / Grid / Connect / Palette** controls above to rearrange and restyle your visuals together.`,
  ].join('\n');

  return {
    reply: liveCritique?.text || fallbackAdvice,
    providerLabel: liveCritique?.label || defaultProviderTag,
    usedLiveApi: Boolean(liveCritique?.text),
    updatedCredits: liveCritique?.updatedCredits,
    suggestedStickies: [
      `Visual Hypothesis: Clarify entry -> core action path for "${seedTopic.slice(0, 26)}"`,
      `Edge Case: Design empty & error visual states alongside happy path`,
      `Metric Check: Add an SVG funnel chart tracking step-by-step conversion`,
    ],
  };
}

export function autoClusterStickies(elements: CanvasElement[]): {
  updated: CanvasElement[];
  movedCount: number;
} {
  const stickies = elements.filter((e): e is StickyElement => e.type === 'sticky');
  if (stickies.length === 0) return { updated: [], movedCount: 0 };

  const groups = new Map<string, StickyElement[]>();
  for (const st of stickies) {
    const key = st.color.toLowerCase();
    const arr = groups.get(key) || [];
    arr.push(st);
    groups.set(key, arr);
  }

  const minX = Math.min(...stickies.map((s) => s.x));
  const minY = Math.min(...stickies.map((s) => s.y));
  const updated: CanvasElement[] = [];

  let colIdx = 0;
  for (const [, list] of groups.entries()) {
    list.forEach((st, rowIdx) => {
      updated.push({
        ...st,
        x: Math.round(minX + colIdx * 255),
        y: Math.round(minY + rowIdx * 195),
        updatedAt: Date.now(),
      });
    });
    colIdx += 1;
  }

  return { updated, movedCount: updated.length };
}
