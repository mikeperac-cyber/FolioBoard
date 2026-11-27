import type { CanvasElement } from '../types/whiteboard';
import { computeConnectorCurve, pointsToSmoothSvgPath } from './geometry';
import { getStampDefinition } from '../services/embedAndCodeEngine';

export interface AtelierDocumentFile {
  format: 'atelier-whiteboard-v1';
  title: string;
  exportedAt: string;
  elements: CanvasElement[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getBoardBounds(elements: CanvasElement[], padding = 64) {
  const nodes = elements.filter((e) => e.type !== 'connector');
  if (nodes.length === 0) {
    return { minX: 0, minY: 0, width: 1200, height: 800 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of nodes) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }
  return {
    minX: Math.floor(minX - padding),
    minY: Math.floor(minY - padding),
    width: Math.max(320, Math.ceil(maxX - minX + padding * 2)),
    height: Math.max(240, Math.ceil(maxY - minY + padding * 2)),
  };
}

function wrapSvgElementTransform(
  el: Pick<CanvasElement, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'opacity'>,
  innerSvg: string
): string {
  const rot = el.rotation || 0;
  const opacity = typeof el.opacity === 'number' && el.opacity < 1 ? el.opacity : 1;
  if (rot === 0 && opacity === 1) return innerSvg;
  const cx = (el.x + el.width / 2).toFixed(1);
  const cy = (el.y + el.height / 2).toFixed(1);
  const attrs: string[] = [];
  if (rot !== 0) attrs.push(`transform="rotate(${rot} ${cx} ${cy})"`);
  if (opacity < 1) attrs.push(`opacity="${opacity.toFixed(2)}"`);
  return `<g ${attrs.join(' ')}>${innerSvg}</g>`;
}

/**
 * Pure vector SVG serializer of the entire whiteboard (frames, shapes, stickies, bezier/elbow/straight connectors, images, mindmap, code-block, embed-card, stamps)
 */
export function exportCanvasToSvg(
  boardTitle: string,
  elements: CanvasElement[],
  darkMode = false,
  customBg?: string
): string {
  const bounds = getBoardBounds(elements, 64);
  const bg = customBg || (darkMode ? '#0b0b0e' : '#f7f8fb');
  const byId = new Map(elements.map((e) => [e.id, e]));
  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" width="${bounds.width}" height="${bounds.height}">`
  );
  parts.push(`<title>${escapeXml(boardTitle)}</title>`);
  parts.push(
    `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="${escapeXml(bg)}" />`
  );

  // 1. Frames first
  for (const el of sorted) {
    if (el.type !== 'frame') continue;
    parts.push(
      wrapSvgElementTransform(
        el,
        `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
          el.cornerRadius ?? 18
        }" fill="${
          darkMode ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.65)'
        }" stroke="${escapeXml(el.color)}" stroke-width="2" stroke-dasharray="8 6" />` +
          `<text x="${el.x + 14}" y="${el.y - 10}" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="${escapeXml(
            el.color
          )}">${escapeXml(el.title)}</text></g>`
      )
    );
  }

  // 2. Magnetic Connectors (curved, elbow, straight + startCap/endCap)
  for (const el of sorted) {
    if (el.type !== 'connector') continue;
    const fromEl = byId.get(el.fromId);
    const toEl = byId.get(el.toId);
    if (!fromEl || !toEl) continue;
    const curve = computeConnectorCurve(
      fromEl,
      toEl,
      el.fromPort,
      el.toPort,
      el.routing || 'curved'
    );
    const sw = el.strokeWidth || 2.4;
    const startCap = el.startCap || 'none';
    const startAngleDeg =
      Math.hypot(curve.mid.x - curve.start.x, curve.mid.y - curve.start.y) > 0.5
        ? (Math.atan2(curve.start.y - curve.mid.y, curve.start.x - curve.mid.x) * 180) / Math.PI
        : curve.endAngleDeg + 180;
    const startCapSvg =
      startCap === 'dot'
        ? `<circle cx="${curve.start.x.toFixed(1)}" cy="${curve.start.y.toFixed(1)}" r="4.5" fill="${escapeXml(el.color)}"/>`
        : startCap === 'arrow'
        ? `<g transform="translate(${curve.start.x.toFixed(1)}, ${curve.start.y.toFixed(
            1
          )}) rotate(${startAngleDeg.toFixed(1)})"><path d="M -10 -5.2 L 0 0 L -10 5.2" fill="none" stroke="${escapeXml(
            el.color
          )}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/></g>`
        : '';
    const endCap = el.endCap || 'arrow';
    const endCapSvg =
      endCap === 'none'
        ? ''
        : endCap === 'dot'
        ? `<circle cx="${curve.end.x.toFixed(1)}" cy="${curve.end.y.toFixed(1)}" r="4.5" fill="${escapeXml(el.color)}"/>`
        : endCap === 'diamond'
        ? `<g transform="translate(${curve.end.x.toFixed(1)}, ${curve.end.y.toFixed(
            1
          )}) rotate(${curve.endAngleDeg.toFixed(1)})"><polygon points="0,0 -8,-5 -16,0 -8,5" fill="${escapeXml(
            el.color
          )}"/></g>`
        : `<g transform="translate(${curve.end.x.toFixed(1)}, ${curve.end.y.toFixed(
            1
          )}) rotate(${curve.endAngleDeg.toFixed(1)})"><path d="M -10 -5.2 L 0 0 L -10 5.2" fill="none" stroke="${escapeXml(
            el.color
          )}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/></g>`;

    parts.push(
      `<g ${typeof el.opacity === 'number' && el.opacity < 1 ? `opacity="${el.opacity.toFixed(2)}"` : ''}><path d="${curve.path}" fill="none" stroke="${escapeXml(
        el.color
      )}" stroke-width="${sw}" stroke-linecap="round" ${
        el.dashed ? 'stroke-dasharray="6 5"' : ''
      }/>` +
        startCapSvg +
        endCapSvg +
        (el.label
          ? `<text x="${curve.mid.x.toFixed(1)}" y="${(curve.mid.y - 6).toFixed(
              1
            )}" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="${escapeXml(
              el.color
            )}">${escapeXml(el.label)}</text>`
          : '') +
        `</g>`
    );
  }

  // 3. Stickies, Shapes, Pens, Images, Widgets, UI Previews
  for (const el of sorted) {
    if (el.type === 'frame' || el.type === 'connector') continue;

    if (el.type === 'pen') {
      const d = pointsToSmoothSvgPath(el.points, 0, 0);
      parts.push(
        wrapSvgElementTransform(
          el,
          `<path d="${d}" fill="none" stroke="${escapeXml(el.color)}" stroke-width="${
            el.strokeWidth
          }" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${
            el.isHighlighter ? '0.42' : '1'
          }" />`
        )
      );
      continue;
    }

    if (el.type === 'sticky') {
      const lines = (el.text || '').split('\n').slice(0, 6);
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? 16
          }" fill="${escapeXml(el.color)}" stroke="rgba(0,0,0,0.08)" stroke-width="1"/>` +
            lines
              .map(
                (ln, idx) =>
                  `<text x="${el.x + 16}" y="${
                    el.y + 32 + idx * 20
                  }" font-family="Inter, sans-serif" font-size="${
                    el.fontSize ?? 13
                  }" font-weight="500" fill="#18181b">${escapeXml(
                    ln.slice(0, 34)
                  )}</text>`
              )
              .join('') +
            `</g>`
        )
      );
      continue;
    }

    if (el.type === 'shape') {
      const filled = el.filled !== false;
      const fillAttr = filled ? escapeXml(el.color) : 'none';
      const sw = el.strokeWidth || 2.5;
      const shapeParts: string[] = [];
      if (el.shape === 'ellipse') {
        shapeParts.push(
          `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${
            el.width / 2
          }" ry="${el.height / 2}" fill="${fillAttr}" stroke="${escapeXml(
            el.color
          )}" stroke-width="${sw}" />`
        );
      } else if (el.shape === 'diamond') {
        shapeParts.push(
          `<polygon points="${el.x + el.width / 2},${el.y} ${el.x + el.width},${
            el.y + el.height / 2
          } ${el.x + el.width / 2},${el.y + el.height} ${el.x},${
            el.y + el.height / 2
          }" fill="${fillAttr}" stroke="${escapeXml(el.color)}" stroke-width="${sw}" />`
        );
      } else if (el.shape === 'triangle') {
        shapeParts.push(
          `<polygon points="${el.x + el.width / 2},${el.y} ${el.x + el.width},${
            el.y + el.height
          } ${el.x},${el.y + el.height}" fill="${fillAttr}" stroke="${escapeXml(
            el.color
          )}" stroke-width="${sw}" stroke-linejoin="round" />`
        );
      } else if (el.shape === 'arrow') {
        const yMid = el.y + el.height / 2;
        const head = Math.min(22, Math.max(10, el.width * 0.25));
        shapeParts.push(
          `<path d="M ${el.x} ${yMid} L ${el.x + el.width - head * 0.4} ${yMid} M ${
            el.x + el.width - head
          } ${yMid - head * 0.55} L ${el.x + el.width} ${yMid} L ${
            el.x + el.width - head
          } ${yMid + head * 0.55}" fill="none" stroke="${escapeXml(
            el.color
          )}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`
        );
      } else if (el.shape !== 'text') {
        shapeParts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? (el.shape === 'rounded' ? 18 : 6)
          }" fill="${fillAttr}" stroke="${escapeXml(el.color)}" stroke-width="${sw}" />`
        );
      }
      if (el.text) {
        shapeParts.push(
          `<text x="${el.x + el.width / 2}" y="${
            el.y + el.height / 2 + 5
          }" text-anchor="middle" font-family="Inter, sans-serif" font-size="${
            el.shape === 'text' ? 20 : 13
          }" font-weight="600" fill="${
            el.shape === 'text' || !filled ? escapeXml(el.color) : '#ffffff'
          }">${escapeXml(el.text.split('\n')[0])}</text>`
        );
      }
      parts.push(wrapSvgElementTransform(el, `<g>${shapeParts.join('')}</g>`));
      continue;
    }

    if (el.type === 'image') {
      parts.push(
        wrapSvgElementTransform(
          el,
          `<image href="${escapeXml(el.src)}" x="${el.x}" y="${el.y}" width="${
            el.width
          }" height="${el.height}" preserveAspectRatio="xMidYMid slice" />`
        )
      );
      continue;
    }

    if (el.type === 'swimlane') {
      const cols = Math.max(1, el.columns.length);
      const colW = el.width / cols;
      const colSvg = el.columns
        .map(
          (col, idx) =>
            `<line x1="${(el.x + idx * colW).toFixed(1)}" y1="${el.y + 42}" x2="${(
              el.x +
              idx * colW
            ).toFixed(1)}" y2="${el.y + el.height}" stroke="rgba(99,102,241,0.22)" stroke-width="1"/>` +
            `<text x="${(el.x + idx * colW + 14).toFixed(1)}" y="${
              el.y + 62
            }" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="${escapeXml(
              el.color
            )}">${escapeXml(col)}</text>`
        )
        .join('');
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? 18
          }" fill="${
            darkMode ? 'rgba(24,24,27,0.86)' : 'rgba(255,255,255,0.88)'
          }" stroke="${escapeXml(el.color)}" stroke-width="2"/>` +
            `<text x="${el.x + 16}" y="${
              el.y + 26
            }" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="${
              darkMode ? '#f4f4f5' : '#18181b'
            }">${escapeXml(el.title)} (${escapeXml(el.kind)})</text>` +
            colSvg +
            `</g>`
        )
      );
      continue;
    }

    if (el.type === 'agent-node') {
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? 16
          }" fill="${
            darkMode ? '#18181b' : '#ffffff'
          }" stroke="${escapeXml(el.color)}" stroke-width="2.2"/>` +
            `<text x="${el.x + 16}" y="${
              el.y + 28
            }" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="${escapeXml(
              el.color
            )}">AI Agent · ${escapeXml(el.roleTitle)}</text>` +
            `<text x="${el.x + 16}" y="${
              el.y + 50
            }" font-family="Inter, sans-serif" font-size="11" fill="${
              darkMode ? '#a1a1aa' : '#52525b'
            }">${escapeXml(el.providerId)} / ${escapeXml(el.model)}</text></g>`
        )
      );
      continue;
    }

    if (el.type === 'comment-pin') {
      const count = el.thread.length;
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><circle cx="${el.x + 18}" cy="${el.y + 18}" r="16" fill="${escapeXml(
            el.resolved ? '#10b981' : el.color
          )}" stroke="#ffffff" stroke-width="2"/>` +
            `<text x="${el.x + 18}" y="${
              el.y + 23
            }" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="#ffffff">${count}</text></g>`
        )
      );
      continue;
    }

    if (el.type === 'mindmap') {
      const rx = el.cornerRadius ?? (el.level === 0 ? 28 : 16);
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${
            el.level === 0 ? escapeXml(el.color) : darkMode ? '#18181b' : '#ffffff'
          }" stroke="${escapeXml(el.color)}" stroke-width="2.2"/>` +
            `<text x="${el.x + el.width / 2}" y="${
              el.y + el.height / 2 + 5
            }" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="${
              el.level === 0 ? '#ffffff' : darkMode ? '#f4f4f5' : '#18181b'
            }">${escapeXml(el.text || 'Mind Node')}</text></g>`
        )
      );
      continue;
    }

    if (el.type === 'code-block') {
      const firstLine = (el.code || '').split('\n')[0] || '';
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? 16
          }" fill="${el.theme === 'light' ? '#ffffff' : '#0f172a'}" stroke="${escapeXml(
            el.color
          )}" stroke-width="2"/>` +
            `<text x="${el.x + 14}" y="${
              el.y + 24
            }" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" fill="${escapeXml(
              el.color
            )}">${escapeXml(el.title)} (${escapeXml(el.language)})</text>` +
            `<text x="${el.x + 14}" y="${
              el.y + 48
            }" font-family="JetBrains Mono, monospace" font-size="11" fill="${
              el.theme === 'light' ? '#334155' : '#e2e8f0'
            }">${escapeXml(firstLine.slice(0, 44))}</text></g>`
        )
      );
      continue;
    }

    if (el.type === 'embed-card') {
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? 16
          }" fill="${darkMode ? '#18181b' : '#ffffff'}" stroke="${escapeXml(
            el.color
          )}" stroke-width="2"/>` +
            `<text x="${el.x + 14}" y="${
              el.y + 28
            }" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="${
              darkMode ? '#f4f4f5' : '#18181b'
            }">${escapeXml(el.title)}</text>` +
            `<text x="${el.x + 14}" y="${
              el.y + 48
            }" font-family="Inter, sans-serif" font-size="10" fill="${escapeXml(
              el.color
            )}">${escapeXml(el.url.slice(0, 48))}</text></g>`
        )
      );
      continue;
    }

    if (el.type === 'stamp') {
      const def = getStampDefinition(el.stampKind);
      const label = el.label || def.label;
      parts.push(
        wrapSvgElementTransform(
          el,
          `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
            el.cornerRadius ?? 999
          }" fill="${escapeXml(def.bg)}" stroke="${escapeXml(
            def.border
          )}" stroke-width="2.5"/>` +
            `<text x="${el.x + el.width / 2}" y="${
              el.y + el.height / 2 + 4
            }" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="800" fill="${escapeXml(
              def.fg
            )}">${escapeXml(label)}</text></g>`
        )
      );
      continue;
    }

    // Widget or UI Preview summary card
    const cardTitle =
      el.type === 'ui-preview' ? `UI Preview · ${el.headline}` : `Widget · ${el.widgetKind}`;
    parts.push(
      wrapSvgElementTransform(
        el,
        `<g><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
          el.cornerRadius ?? 16
        }" fill="${
          darkMode ? '#18181b' : '#ffffff'
        }" stroke="${escapeXml(el.color)}" stroke-width="2"/>` +
          `<text x="${el.x + 16}" y="${
            el.y + 28
          }" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="${
            darkMode ? '#f4f4f5' : '#18181b'
          }">${escapeXml(cardTitle)}</text></g>`
      )
    );
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export async function exportCanvasToPngDataUrl(
  boardTitle: string,
  elements: CanvasElement[],
  darkMode = false,
  scale = 2,
  customBg?: string
): Promise<string> {
  const svgString = exportCanvasToSvg(boardTitle, elements, darkMode, customBg);
  const bounds = getBoardBounds(elements, 64);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const effectiveScale = Math.min(
        scale,
        4096 / Math.max(1, bounds.width),
        4096 / Math.max(1, bounds.height)
      );
      canvas.width = Math.max(1, Math.round(bounds.width * effectiveScale));
      canvas.height = Math.max(1, Math.round(bounds.height * effectiveScale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function serializeAtelierDocument(
  title: string,
  elements: CanvasElement[]
): string {
  const doc: AtelierDocumentFile = {
    format: 'atelier-whiteboard-v1',
    title,
    exportedAt: new Date().toISOString(),
    elements,
  };
  return JSON.stringify(doc, null, 2);
}

export function parseAtelierDocument(rawJson: string): AtelierDocumentFile {
  const parsed = JSON.parse(rawJson);
  if (
    !parsed ||
    parsed.format !== 'atelier-whiteboard-v1' ||
    !Array.isArray(parsed.elements)
  ) {
    throw new Error('Invalid .atelier board file');
  }
  const safeTitle =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim()
      : 'Imported Board';
  const validElements = parsed.elements.filter((el: unknown): el is CanvasElement => {
    if (!el || typeof el !== 'object') return false;
    const rec = el as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.type !== 'string' ||
      typeof rec.x !== 'number' ||
      typeof rec.y !== 'number' ||
      typeof rec.width !== 'number' ||
      typeof rec.height !== 'number' ||
      typeof rec.zIndex !== 'number'
    ) {
      return false;
    }
    if (rec.type === 'image' && typeof rec.src === 'string') {
      const src = rec.src.trim().toLowerCase();
      if (src.startsWith('javascript:') || src.startsWith('data:text/html')) {
        return false;
      }
    }
    return true;
  });
  return {
    format: 'atelier-whiteboard-v1',
    title: safeTitle,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    elements: validElements,
  };
}

export function triggerBrowserDownload(filename: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
