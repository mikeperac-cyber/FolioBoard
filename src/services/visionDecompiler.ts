import type {
  AIAuthSession,
  AIProviderId,
  AIProvidersVault,
  CanvasElement,
  ConnectorElement,
  ImageElement,
  ShapeElement,
  StickyElement,
} from '../types/whiteboard';
import { AI_PROVIDERS } from '../data/aiProviders';

export interface DetectedVisualPatch {
  box: { x: number; y: number; w: number; h: number };
  dominantHex: string;
  kind: 'sticky' | 'shape';
  label?: string;
}

const VISION_CAPABLE_PROVIDERS: ReadonlySet<AIProviderId> = new Set([
  'openai',
  'gemini',
  'anthropic',
  'openrouter',
]);

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function extractCanvasRegionsFromPixelGrid(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): DetectedVisualPatch[] {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return [];
  }

  // Estimate background color from the four corners
  const cornerCoords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * width + cx) * 4;
    bgR += rgba[idx];
    bgG += rgba[idx + 1];
    bgB += rgba[idx + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  const cellSize = Math.max(2, Math.floor(Math.max(width, height) / 48));
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(height / cellSize));

  const cellFg = new Uint8Array(cols * rows);
  const cellR = new Float32Array(cols * rows);
  const cellG = new Float32Array(cols * rows);
  const cellB = new Float32Array(cols * rows);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let count = 0;
      const yEnd = Math.min(height, (gy + 1) * cellSize);
      const xEnd = Math.min(width, (gx + 1) * cellSize);
      for (let py = gy * cellSize; py < yEnd; py++) {
        for (let px = gx * cellSize; px < xEnd; px++) {
          const pIdx = (py * width + px) * 4;
          sumR += rgba[pIdx];
          sumG += rgba[pIdx + 1];
          sumB += rgba[pIdx + 2];
          sumA += rgba[pIdx + 3];
          count++;
        }
      }
      if (count === 0) continue;
      const r = sumR / count;
      const g = sumG / count;
      const b = sumB / count;
      const a = sumA / count;
      const cIdx = gy * cols + gx;
      cellR[cIdx] = r;
      cellG[cIdx] = g;
      cellB[cIdx] = b;
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      if (a > 32 && dist > 38) {
        cellFg[cIdx] = 1;
      }
    }
  }

  const visited = new Uint8Array(cols * rows);
  const patches: DetectedVisualPatch[] = [];

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const startIdx = gy * cols + gx;
      if (!cellFg[startIdx] || visited[startIdx]) continue;

      const queue: number[] = [startIdx];
      visited[startIdx] = 1;

      let minGx = gx;
      let maxGx = gx;
      let minGy = gy;
      let maxGy = gy;
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let cellCount = 0;

      while (queue.length > 0) {
        const curr = queue.pop()!;
        const cy = Math.floor(curr / cols);
        const cx = curr % cols;
        minGx = Math.min(minGx, cx);
        maxGx = Math.max(maxGx, cx);
        minGy = Math.min(minGy, cy);
        maxGy = Math.max(maxGy, cy);
        accR += cellR[curr];
        accG += cellG[curr];
        accB += cellB[curr];
        cellCount++;

        const neighbors = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
          const nIdx = ny * cols + nx;
          if (!visited[nIdx] && cellFg[nIdx]) {
            visited[nIdx] = 1;
            queue.push(nIdx);
          }
        }
      }

      if (cellCount < 3) continue;

      const avgR = accR / cellCount;
      const avgG = accG / cellCount;
      const avgB = accB / cellCount;
      const x = minGx * cellSize;
      const y = minGy * cellSize;
      const w = Math.min(width - x, (maxGx - minGx + 1) * cellSize);
      const h = Math.min(height - y, (maxGy - minGy + 1) * cellSize);

      const aspect = w / Math.max(1, h);
      const luminance = 0.299 * avgR + 0.587 * avgG + 0.114 * avgB;
      const kind: 'sticky' | 'shape' =
        aspect >= 0.65 && aspect <= 1.55 && luminance > 135 ? 'sticky' : 'shape';

      patches.push({
        box: { x, y, w, h },
        dominantHex: rgbToHex(avgR, avgG, avgB),
        kind,
      });
    }
  }

  return patches.sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y).slice(0, 14);
}

async function trySampleBrowserImagePatches(src: string): Promise<DetectedVisualPatch[]> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return [];
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = setTimeout(() => resolve([]), 900);
    img.onload = () => {
      clearTimeout(timeout);
      try {
        const sampleW = Math.min(160, Math.max(40, img.naturalWidth || 120));
        const sampleH = Math.min(
          120,
          Math.max(30, Math.round((sampleW * (img.naturalHeight || 90)) / Math.max(1, img.naturalWidth || 120)))
        );
        const canvas = document.createElement('canvas');
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve([]);
          return;
        }
        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const data = ctx.getImageData(0, 0, sampleW, sampleH);
        resolve(extractCanvasRegionsFromPixelGrid(data.data, sampleW, sampleH));
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => {
      clearTimeout(timeout);
      resolve([]);
    };
    img.src = src;
  });
}

async function callVisionProviderForPatches(params: {
  image: ImageElement;
  providerId: AIProviderId;
  modelOverride?: string;
  apiKey: string;
  customEndpoint?: string;
}): Promise<DetectedVisualPatch[] | null> {
  const def = AI_PROVIDERS.find((p) => p.id === params.providerId);
  if (!def) return null;
  const chosenModel = params.modelOverride || def.defaultModel;
  const promptText =
    'Decompile this whiteboard/UI image into 2 to 8 editable nodes. Return ONLY a JSON array of objects: [{"kind":"sticky"|"shape","label":"short text","dominantHex":"#fde047","x":0,"y":0,"w":200,"h":140}].';

  try {
    let rawText = '';
    if (def.protocol === 'gemini') {
      const match = params.image.src.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) return null;
      const endpoint = `${params.customEndpoint || def.baseUrl}/${chosenModel}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: promptText },
                { inlineData: { mimeType: match[1], data: match[2] } },
              ],
            },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (def.protocol === 'anthropic') {
      const match = params.image.src.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) return null;
      const res = await fetch(params.customEndpoint || def.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': params.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: chosenModel,
          max_tokens: 900,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'image',
                  source: { type: 'base64', media_type: match[1], data: match[2] },
                },
                { type: 'text', text: promptText },
              ],
            },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      rawText = json?.content?.[0]?.text || '';
    } else {
      const res = await fetch(params.customEndpoint || def.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.apiKey}`,
        },
        body: JSON.stringify({
          model: chosenModel,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: promptText },
                { type: 'image_url', image_url: { url: params.image.src } },
              ],
            },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      rawText = json?.choices?.[0]?.message?.content || '';
    }

    const arrMatch = rawText.match(/\[[\s\S]*\]/);
    if (!arrMatch) return null;
    const parsed = JSON.parse(arrMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    return parsed.slice(0, 10).map((item: any, idx: number) => ({
      box: {
        x: Number(item.x) || idx * 220,
        y: Number(item.y) || 20,
        w: Math.max(120, Number(item.w) || 200),
        h: Math.max(90, Number(item.h) || 140),
      },
      dominantHex:
        typeof item.dominantHex === 'string' && item.dominantHex.startsWith('#')
          ? item.dominantHex
          : idx % 2 === 0
          ? '#fde047'
          : '#6366f1',
      kind: item.kind === 'shape' ? 'shape' : 'sticky',
      label: String(item.label || `Extracted Node ${idx + 1}`),
    }));
  } catch {
    return null;
  }
}

export async function decompileImageToCanvasElements(params: {
  image: ImageElement;
  providerId: AIProviderId;
  modelOverride?: string;
  vault: AIProvidersVault;
  authSession?: AIAuthSession | null;
  pixelRegions?: DetectedVisualPatch[];
}): Promise<{ elements: CanvasElement[]; summary: string; usedVisionApi: boolean }> {
  const { image, providerId, modelOverride, vault } = params;
  const cfg = vault[providerId];
  const apiKey = cfg?.apiKey?.trim() || '';

  let usedVisionApi = false;
  let patches: DetectedVisualPatch[] | null = null;

  if (
    VISION_CAPABLE_PROVIDERS.has(providerId) &&
    apiKey.length > 10 &&
    image.src.startsWith('data:image/')
  ) {
    patches = await callVisionProviderForPatches({
      image,
      providerId,
      modelOverride: modelOverride || cfg?.model,
      apiKey,
      customEndpoint: cfg?.customEndpoint,
    });
    if (patches && patches.length > 0) {
      usedVisionApi = true;
    }
  }

  if (!patches || patches.length === 0) {
    patches =
      params.pixelRegions && params.pixelRegions.length > 0
        ? params.pixelRegions
        : await trySampleBrowserImagePatches(image.src);
  }

  const baseCaption = (image.caption || 'Screenshot').replace(/\.[a-z0-9]+$/i, '').trim();
  if (!patches || patches.length === 0) {
    patches = [
      {
        box: { x: 0, y: 0, w: 200, h: 140 },
        dominantHex: '#fde047',
        kind: 'sticky',
        label: `${baseCaption} · Key Insight`,
      },
      {
        box: { x: 240, y: 0, w: 210, h: 130 },
        dominantHex: '#6366f1',
        kind: 'shape',
        label: `${baseCaption} · Action Step`,
      },
    ];
  }

  const originX = image.x + image.width + 80;
  const originY = image.y;
  const maxPatchRight = Math.max(1, ...patches.map((p) => p.box.x + p.box.w));
  const maxPatchBottom = Math.max(1, ...patches.map((p) => p.box.y + p.box.h));
  const scaleX = Math.max(1.8, (patches.length * 230) / maxPatchRight);
  const scaleY = Math.max(1.6, Math.max(220, image.height) / maxPatchBottom);

  const createdNodes: Array<StickyElement | ShapeElement> = [];
  const now = Date.now();
  let zCursor = image.zIndex + 1;

  patches.forEach((patch, idx) => {
    const id = `decomp-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
    const x = Math.round(originX + patch.box.x * scaleX);
    const y = Math.round(originY + patch.box.y * scaleY);
    const label = patch.label || `${baseCaption} · Node ${idx + 1}`;

    if (patch.kind === 'sticky') {
      const sticky: StickyElement = {
        id,
        type: 'sticky',
        x,
        y,
        width: 210,
        height: 155,
        color: patch.dominantHex || '#fde047',
        text: label,
        zIndex: zCursor++,
        updatedAt: now + idx,
      };
      createdNodes.push(sticky);
    } else {
      const shape: ShapeElement = {
        id,
        type: 'shape',
        shape: 'rounded',
        x,
        y,
        width: 215,
        height: 125,
        color: patch.dominantHex || '#6366f1',
        text: label,
        filled: true,
        strokeWidth: 2,
        zIndex: zCursor++,
        updatedAt: now + idx,
      };
      createdNodes.push(shape);
    }
  });

  // Sort left-to-right and connect sequential nodes with magnetic connectors
  const orderedNodes = [...createdNodes].sort((a, b) => a.x - b.x || a.y - b.y);
  const connectors: ConnectorElement[] = [];
  for (let i = 0; i < orderedNodes.length - 1; i++) {
    const fromNode = orderedNodes[i];
    const toNode = orderedNodes[i + 1];
    connectors.push({
      id: `decomp-wire-${now}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'connector',
      fromId: fromNode.id,
      toId: toNode.id,
      fromPort: 'right',
      toPort: 'left',
      x: fromNode.x + fromNode.width,
      y: fromNode.y + fromNode.height / 2,
      width: Math.max(24, toNode.x - (fromNode.x + fromNode.width)),
      height: 24,
      color: '#6366f1',
      strokeWidth: 2.4,
      animatedFlow: true,
      zIndex: zCursor++,
      updatedAt: now + orderedNodes.length + i,
    });
  }

  return {
    elements: [...orderedNodes, ...connectors],
    summary: `Decompiled "${baseCaption}" into ${orderedNodes.length} editable canvas nodes and ${connectors.length} connectors`,
    usedVisionApi,
  };
}
