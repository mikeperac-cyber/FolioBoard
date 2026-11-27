import type {
  CanvasElement,
  ConnectorElement,
  MindMapNodeElement,
} from '../types/whiteboard';
import { computeConnectorCurve } from '../utils/geometry';

export function createMindMapChild(
  parent: MindMapNodeElement,
  existingElements: CanvasElement[],
  maxZ: number,
  text = 'Sub-idea'
): { node: MindMapNodeElement; connector: ConnectorElement } {
  const childConnectors = existingElements.filter(
    (e): e is ConnectorElement => e.type === 'connector' && e.fromId === parent.id
  );
  const siblingCount = childConnectors.length;
  const nextLevel: 0 | 1 | 2 = parent.level === 0 ? 1 : 2;
  const now = Date.now();
  const childId = `mind-${now}-${Math.random().toString(36).slice(2, 6)}`;
  const childWidth = nextLevel === 1 ? 190 : 170;
  const childHeight = nextLevel === 1 ? 56 : 48;

  const yOffset = siblingCount === 0 ? 0 : Math.ceil(siblingCount / 2) * (siblingCount % 2 === 1 ? 76 : -76);
  const node: MindMapNodeElement = {
    id: childId,
    type: 'mindmap',
    x: Math.round(parent.x + parent.width + 92),
    y: Math.round(parent.y + (parent.height - childHeight) / 2 + yOffset),
    width: childWidth,
    height: childHeight,
    color: parent.color,
    text,
    level: nextLevel,
    zIndex: maxZ + 2,
    updatedAt: now,
  };

  const curve = computeConnectorCurve(parent, node, 'right', 'left', 'curved');
  const connector: ConnectorElement = {
    id: `conn-mind-${now}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'connector',
    fromId: parent.id,
    toId: childId,
    fromPort: 'right',
    toPort: 'left',
    routing: 'curved',
    ...curve.bounds,
    color: parent.color,
    strokeWidth: 2.2,
    animatedFlow: false,
    zIndex: maxZ + 1,
    updatedAt: now,
  };

  return { node, connector };
}

export function createMindMapSibling(
  sibling: MindMapNodeElement,
  existingElements: CanvasElement[],
  maxZ: number,
  text = 'Sibling topic'
): { node: MindMapNodeElement; connector?: ConnectorElement } {
  const parentConn = existingElements.find(
    (e): e is ConnectorElement => e.type === 'connector' && e.toId === sibling.id
  );
  const parentEl = parentConn
    ? existingElements.find(
        (e): e is MindMapNodeElement => e.id === parentConn.fromId && e.type === 'mindmap'
      )
    : undefined;

  if (parentEl) {
    return createMindMapChild(parentEl, existingElements, maxZ, text);
  }

  const now = Date.now();
  const node: MindMapNodeElement = {
    id: `mind-${now}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'mindmap',
    x: sibling.x,
    y: sibling.y + sibling.height + 36,
    width: sibling.width,
    height: sibling.height,
    color: sibling.color,
    text,
    level: sibling.level,
    zIndex: maxZ + 1,
    updatedAt: now,
  };
  return { node };
}

export function tidyMindMapTree(
  rootId: string,
  elements: CanvasElement[]
): { nextElements: CanvasElement[]; updatedNodes: MindMapNodeElement[] } {
  const mindNodes = new Map<string, MindMapNodeElement>();
  for (const el of elements) {
    if (el.type === 'mindmap') mindNodes.set(el.id, el);
  }
  const root = mindNodes.get(rootId);
  if (!root) return { nextElements: elements, updatedNodes: [] };

  const childrenMap = new Map<string, string[]>();
  for (const el of elements) {
    if (el.type !== 'connector') continue;
    if (!mindNodes.has(el.fromId) || !mindNodes.has(el.toId)) continue;
    const list = childrenMap.get(el.fromId) || [];
    if (!list.includes(el.toId)) list.push(el.toId);
    childrenMap.set(el.fromId, list);
  }

  // Cycle-safe BFS spanning tree from rootId
  const visited = new Set<string>([root.id]);
  const treeChildren = new Map<string, string[]>();
  const queue: string[] = [root.id];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const rawKids = childrenMap.get(cur) || [];
    const accepted: string[] = [];
    for (const kidId of rawKids) {
      if (visited.has(kidId)) continue;
      visited.add(kidId);
      accepted.push(kidId);
      queue.push(kidId);
    }
    treeChildren.set(cur, accepted);
  }

  const subtreeHeight = new Map<string, number>();
  const vGap = 24;
  const hGap = 96;

  function measure(id: string): number {
    const node = mindNodes.get(id)!;
    const kids = treeChildren.get(id) || [];
    if (kids.length === 0) {
      subtreeHeight.set(id, node.height);
      return node.height;
    }
    let total = 0;
    kids.forEach((kid, idx) => {
      total += measure(kid);
      if (idx > 0) total += vGap;
    });
    const h = Math.max(node.height, total);
    subtreeHeight.set(id, h);
    return h;
  }

  measure(root.id);

  const positioned = new Map<string, MindMapNodeElement>();
  const now = Date.now();

  function place(id: string, x: number, topY: number) {
    const node = mindNodes.get(id)!;
    const totalH = subtreeHeight.get(id) || node.height;
    const ny = Math.round(topY + (totalH - node.height) / 2);
    if (!node.locked) {
      positioned.set(id, { ...node, x: Math.round(x), y: ny, updatedAt: now });
    }

    const kids = treeChildren.get(id) || [];
    let cursorY = topY;
    for (const kid of kids) {
      const kidH = subtreeHeight.get(kid) || mindNodes.get(kid)!.height;
      place(kid, x + node.width + hGap, cursorY);
      cursorY += kidH + vGap;
    }
  }

  const rootTotalH = subtreeHeight.get(root.id) || root.height;
  const startTop = root.y - (rootTotalH - root.height) / 2;
  place(root.id, root.x, startTop);

  const updatedNodes = Array.from(positioned.values());
  const nextElements = elements.map((el) => {
    const moved = positioned.get(el.id);
    if (moved) return moved;
    if (el.type === 'connector' && (positioned.has(el.fromId) || positioned.has(el.toId))) {
      const fromEl = positioned.get(el.fromId) || mindNodes.get(el.fromId);
      const toEl = positioned.get(el.toId) || mindNodes.get(el.toId);
      if (fromEl && toEl) {
        const curve = computeConnectorCurve(fromEl, toEl, el.fromPort, el.toPort, el.routing || 'curved');
        return { ...el, ...curve.bounds, updatedAt: now };
      }
    }
    return el;
  });
  return { nextElements, updatedNodes };
}
