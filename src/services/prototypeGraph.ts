import type {
  CanvasElement,
  ConnectorElement,
  FrameElement,
  ShapeElement,
  UIPreviewElement,
} from '../types/whiteboard';
import { getChildIdsInsideFrame } from '../utils/geometry';

export type PrototypeScreenNode = FrameElement | UIPreviewElement | ShapeElement;

export interface PrototypeTransition {
  connectorId: string;
  targetId: string;
  trigger: 'click' | 'primary-cta' | 'secondary-cta';
  label: string;
}

export function getPrototypeScreenLabel(node: PrototypeScreenNode): string {
  if (node.type === 'frame') return node.title || 'Slide Frame';
  if (node.type === 'ui-preview') return node.title || node.headline || 'UI Screen';
  return node.text?.split('\n')[0] || 'Flow Step';
}

export function buildPrototypeFlowGraph(elements: CanvasElement[]): {
  screens: PrototypeScreenNode[];
  transitionsBySource: Record<string, PrototypeTransition[]>;
  startScreenId: string | null;
} {
  const frames = elements.filter((e): e is FrameElement => e.type === 'frame');
  const childToParentFrame = new Map<string, string>();
  for (const frame of frames) {
    for (const cid of getChildIdsInsideFrame(frame, elements)) {
      childToParentFrame.set(cid, frame.id);
    }
  }

  const screens: PrototypeScreenNode[] = [];
  for (const el of elements) {
    if (el.type === 'frame') {
      screens.push(el);
    } else if (el.type === 'ui-preview' && !childToParentFrame.has(el.id)) {
      screens.push(el);
    } else if (
      el.type === 'shape' &&
      el.shape !== 'arrow' &&
      el.shape !== 'text' &&
      !childToParentFrame.has(el.id)
    ) {
      screens.push(el);
    }
  }

  screens.sort((a, b) => a.x - b.x || a.y - b.y);
  const screenById = new Map(screens.map((s) => [s.id, s]));
  const transitionsBySource: Record<string, PrototypeTransition[]> = {};
  const incomingCount = new Map<string, number>();

  for (const s of screens) {
    transitionsBySource[s.id] = [];
    incomingCount.set(s.id, 0);
  }

  const connectors = elements.filter(
    (e): e is ConnectorElement => e.type === 'connector'
  );
  for (const conn of connectors) {
    const srcId = screenById.has(conn.fromId)
      ? conn.fromId
      : childToParentFrame.get(conn.fromId);
    const dstId = screenById.has(conn.toId)
      ? conn.toId
      : childToParentFrame.get(conn.toId);
    if (!srcId || !dstId || srcId === dstId) continue;

    const dstScreen = screenById.get(dstId)!;
    transitionsBySource[srcId].push({
      connectorId: conn.id,
      targetId: dstId,
      trigger: conn.hotspotTrigger || 'click',
      label: conn.label || getPrototypeScreenLabel(dstScreen),
    });
    incomingCount.set(dstId, (incomingCount.get(dstId) || 0) + 1);
  }

  let startScreenId: string | null = null;
  const rootsWithOutgoing = screens.filter(
    (s) =>
      (transitionsBySource[s.id]?.length || 0) > 0 &&
      (incomingCount.get(s.id) || 0) === 0
  );
  if (rootsWithOutgoing.length > 0) {
    startScreenId = rootsWithOutgoing[0].id;
  } else {
    const anyOutgoing = screens.find((s) => (transitionsBySource[s.id]?.length || 0) > 0);
    startScreenId = anyOutgoing ? anyOutgoing.id : screens[0]?.id ?? null;
  }

  return { screens, transitionsBySource, startScreenId };
}

export function resolveNextPrototypeTarget(
  sourceId: string,
  trigger: 'click' | 'primary-cta' | 'secondary-cta',
  elements: CanvasElement[]
): PrototypeScreenNode | null {
  const graph = buildPrototypeFlowGraph(elements);
  const transitions = graph.transitionsBySource[sourceId] || [];
  if (transitions.length === 0) return null;

  const exact = transitions.find((t) => t.trigger === trigger);
  const chosen =
    exact ||
    (trigger === 'click'
      ? transitions[0]
      : transitions.find((t) => t.trigger === 'click') || null);
  if (!chosen) return null;

  return graph.screens.find((s) => s.id === chosen.targetId) || null;
}
