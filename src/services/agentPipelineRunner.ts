import type {
  AgentNodeElement,
  AIAuthSession,
  AIProvidersVault,
  CanvasElement,
  ConnectorElement,
} from '../types/whiteboard';
import { runAIDesignAssistant, type AIAssistIntent } from './aiAssistant';

export function topologicalSortAgentChain(
  startNodeId: string,
  elements: CanvasElement[]
): { order: string[]; hasCycle: boolean } {
  const agentMap = new Map<string, AgentNodeElement>();
  for (const el of elements) {
    if (el.type === 'agent-node') {
      agentMap.set(el.id, el);
    }
  }
  if (!agentMap.has(startNodeId)) {
    return { order: [], hasCycle: false };
  }

  const adj = new Map<string, string[]>();
  for (const id of agentMap.keys()) adj.set(id, []);
  for (const el of elements) {
    if (el.type === 'connector' && agentMap.has(el.fromId) && agentMap.has(el.toId)) {
      adj.get(el.fromId)!.push(el.toId);
    }
  }

  // 0 = unvisited, 1 = visiting, 2 = visited
  const state = new Map<string, number>();
  const postOrder: string[] = [];
  let hasCycle = false;

  function dfs(nodeId: string) {
    if (hasCycle) return;
    state.set(nodeId, 1);
    const nextIds = adj.get(nodeId) || [];
    for (const nextId of nextIds) {
      const st = state.get(nextId) || 0;
      if (st === 1) {
        hasCycle = true;
        return;
      }
      if (st === 0) {
        dfs(nextId);
        if (hasCycle) return;
      }
    }
    state.set(nodeId, 2);
    postOrder.push(nodeId);
  }

  dfs(startNodeId);
  if (hasCycle) {
    return { order: [], hasCycle: true };
  }

  return { order: postOrder.reverse(), hasCycle: false };
}

export function collectUpstreamContext(
  nodeId: string,
  elements: CanvasElement[]
): string {
  const byId = new Map(elements.map((e) => [e.id, e]));
  const incoming = elements.filter(
    (e): e is ConnectorElement => e.type === 'connector' && e.toId === nodeId
  );

  const chunks: string[] = [];
  for (const conn of incoming) {
    const src = byId.get(conn.fromId);
    if (!src) continue;
    if (src.type === 'sticky' && src.text?.trim()) {
      chunks.push(`Sticky: ${src.text.trim()}`);
    } else if (src.type === 'shape' && src.text?.trim()) {
      chunks.push(`Shape: ${src.text.trim()}`);
    } else if (src.type === 'ui-preview') {
      chunks.push(`Screen "${src.title}": ${src.headline} — ${src.subheadline}`);
    } else if (src.type === 'agent-node') {
      const out = src.lastOutput?.trim() || src.promptTemplate?.trim() || '';
      if (out) chunks.push(`Agent (${src.roleTitle}): ${out}`);
    }
  }
  return chunks.join('\n');
}

function findReachableAgentIds(startNodeId: string, elements: CanvasElement[]): string[] {
  const agentIds = new Set(
    elements.filter((e) => e.type === 'agent-node').map((e) => e.id)
  );
  if (!agentIds.has(startNodeId)) return [];
  const visited = new Set<string>([startNodeId]);
  const queue = [startNodeId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const el of elements) {
      if (
        el.type === 'connector' &&
        el.fromId === curr &&
        agentIds.has(el.toId) &&
        !visited.has(el.toId)
      ) {
        visited.add(el.toId);
        queue.push(el.toId);
      }
    }
  }
  return Array.from(visited);
}

function mapOutputModeToIntent(mode: AgentNodeElement['outputMode']): AIAssistIntent {
  switch (mode) {
    case 'visual':
      return 'create-visual';
    case 'ui-card':
      return 'sketch-to-ui';
    case 'stickies':
      return 'branch';
    case 'markdown':
    default:
      return 'critique';
  }
}

export async function executeAgentPipeline(
  startNodeId: string,
  elements: CanvasElement[],
  vault: AIProvidersVault,
  authSession?: AIAuthSession | null
): Promise<{
  updatedNodes: AgentNodeElement[];
  spawnedOutputs: CanvasElement[];
  executedOrder: string[];
  hasCycle: boolean;
}> {
  const { order, hasCycle } = topologicalSortAgentChain(startNodeId, elements);

  if (hasCycle) {
    const reachable = new Set(findReachableAgentIds(startNodeId, elements));
    const now = Date.now();
    const updatedNodes: AgentNodeElement[] = elements
      .filter((e): e is AgentNodeElement => e.type === 'agent-node' && reachable.has(e.id))
      .map((node) => ({
        ...node,
        status: 'error',
        errorMessage: 'Cyclic agent pipeline detected — break the connector loop before running.',
        updatedAt: now,
      }));
    return {
      updatedNodes,
      spawnedOutputs: [],
      executedOrder: [],
      hasCycle: true,
    };
  }

  const workingElements: CanvasElement[] = structuredClone(elements);
  const updatedMap = new Map<string, AgentNodeElement>();
  const spawnedOutputs: CanvasElement[] = [];

  for (const nodeId of order) {
    const idx = workingElements.findIndex((e) => e.id === nodeId && e.type === 'agent-node');
    if (idx < 0) continue;
    const node = workingElements[idx] as AgentNodeElement;
    const upstream = collectUpstreamContext(nodeId, workingElements);
    const combinedPrompt = [
      node.systemInstruction?.trim(),
      node.promptTemplate?.trim(),
      upstream ? `Upstream Inputs:\n${upstream}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const intent = mapOutputModeToIntent(node.outputMode);
    let res;
    try {
      res = await runAIDesignAssistant({
        intent,
        prompt: combinedPrompt || node.roleTitle,
        elements: workingElements,
        selectedIds: [node.id],
        providerId: node.providerId,
        modelOverride: node.model,
        vault,
        authSession,
        anchorWorld: { x: node.x + node.width + 260, y: node.y + 80 },
        authorName: node.roleTitle || 'AI Agent',
      });
    } catch (err) {
      const failedNode: AgentNodeElement = {
        ...node,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Agent execution failed',
        updatedAt: Date.now(),
      };
      workingElements[idx] = failedNode;
      updatedMap.set(nodeId, failedNode);
      continue;
    }

    const finishedNode: AgentNodeElement = {
      ...node,
      status: 'done',
      lastOutput: res.reply,
      errorMessage: undefined,
      updatedAt: Date.now(),
    };
    workingElements[idx] = finishedNode;
    updatedMap.set(nodeId, finishedNode);

    if (node.outputMode !== 'markdown' && res.spawnedElements?.length) {
      spawnedOutputs.push(...res.spawnedElements);
      workingElements.push(...res.spawnedElements);
    } else if (node.outputMode === 'stickies' && res.suggestedStickies?.length) {
      const baseZ = workingElements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
      res.suggestedStickies.slice(0, 4).forEach((txt, sIdx) => {
        const sticky: CanvasElement = {
          id: `ag-sticky-${Date.now()}-${sIdx}`,
          type: 'sticky',
          x: node.x + node.width + 80 + (sIdx % 2) * 230,
          y: node.y + Math.floor(sIdx / 2) * 170,
          width: 210,
          height: 150,
          color: '#fde047',
          text: txt,
          author: node.roleTitle,
          zIndex: baseZ + sIdx,
          updatedAt: Date.now(),
        };
        spawnedOutputs.push(sticky);
        workingElements.push(sticky);
      });
    }
  }

  return {
    updatedNodes: order.map((id) => updatedMap.get(id)!).filter(Boolean),
    spawnedOutputs,
    executedOrder: order,
    hasCycle: false,
  };
}
