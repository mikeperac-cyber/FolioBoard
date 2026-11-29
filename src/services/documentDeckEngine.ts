import type {
  CanvasElement,
  FrameElement,
  StickyElement,
  UIPreviewElement,
} from '../types/whiteboard';
import { getBoardBounds } from '../utils/exportBoard';
import { getChildIdsInsideFrame, hexToRgb } from '../utils/geometry';

/**
 * Strict SSRF-safe public URL validator shared by client and server endpoints.
 * Allows only public http(s) hosts; blocks loopback, RFC1918, link-local, CGNAT,
 * IPv6 private/loopback, .local/.internal mDNS, credentials, and single-label/numeric hosts.
 */
export function validatePublicImportUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
} {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'URL is required' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only http:// and https:// URLs are permitted' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded URL credentials are not allowed' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '').trim();
  if (!host) {
    return { valid: false, reason: 'Missing hostname' };
  }

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan')
  ) {
    return { valid: false, reason: 'Local/internal hostnames are blocked' };
  }

  // Block IPv6 loopback, unspecified, link-local (fe80::/10), unique-local, multicast, NAT64, IPv4-compat/mapped
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host === '::' ||
      host === '0:0:0:0:0:0:0:1' ||
      host === '0:0:0:0:0:0:0:0' ||
      /^fe[89ab][0-9a-f]:/i.test(host) ||
      /^f[cd][0-9a-f]{2}:/i.test(host) ||
      /^ff[0-9a-f]{2}:/i.test(host) ||
      host.startsWith('64:ff9b:') ||
      /^::[0-9a-f:.]+$/i.test(host) ||
      host.includes('ffff:')
    ) {
      return { valid: false, reason: 'Private or loopback IPv6 addresses are blocked' };
    }
    return { valid: true };
  }

  // Block integer / hex / single-label hosts without a public TLD dot
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host) || !host.includes('.')) {
    return { valid: false, reason: 'Single-label or encoded numeric hosts are blocked' };
  }

  // Check dotted IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1, 5).map((n) => Number(n));
    if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
      return { valid: false, reason: 'Invalid IPv4 address' };
    }
    const [a, b] = octets;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    ) {
      return { valid: false, reason: 'Private, loopback, or link-local IPv4 range blocked' };
    }
  }

  return { valid: true };
}

export function convertUrlMetadataToCanvas(
  meta: { url: string; title: string; headings: string[]; ctas: string[] },
  anchor: { x: number; y: number },
  startZ: number
): CanvasElement[] {
  const now = Date.now();
  const baseTitle = (meta.title || meta.url || 'Imported Web Page').trim().slice(0, 70);
  const frameId = `frame-url-${now}-${Math.random().toString(36).slice(2, 6)}`;

  const frame: FrameElement = {
    id: frameId,
    type: 'frame',
    title: `URL · ${baseTitle}`,
    slideOrder: 1,
    x: Math.round(anchor.x),
    y: Math.round(anchor.y),
    width: 840,
    height: 480,
    color: '#0ea5e9',
    zIndex: 0,
    updatedAt: now,
  };

  const heroPreview: UIPreviewElement = {
    id: `ui-url-${now}-hero`,
    type: 'ui-preview',
    x: Math.round(anchor.x + 28),
    y: Math.round(anchor.y + 52),
    width: 360,
    height: 290,
    color: '#0ea5e9',
    title: baseTitle,
    variant: 'onboarding',
    headline: meta.headings[0] || baseTitle,
    subheadline: meta.url,
    primaryCta: meta.ctas[0] || 'Visit Page',
    secondaryCta: meta.ctas[1] || 'Inspect Flow',
    codeSnippet: `<section className="p-6 rounded-2xl bg-white shadow"><h1>{${JSON.stringify(
      baseTitle
    )}}</h1><p>{${JSON.stringify(meta.url)}}</p></section>`,
    zIndex: startZ + 1,
    updatedAt: now,
  };

  const notesSource = [
    ...meta.headings.slice(0, 3).map((h) => `Heading: ${h}`),
    ...meta.ctas.slice(0, 2).map((c) => `CTA: ${c}`),
  ];
  if (notesSource.length === 0) {
    notesSource.push(`Captured from ${meta.url}`);
  }

  const stickies: StickyElement[] = notesSource.slice(0, 4).map((txt, idx) => ({
    id: `sticky-url-${now}-${idx}`,
    type: 'sticky',
    x: Math.round(anchor.x + 416 + (idx % 2) * 200),
    y: Math.round(anchor.y + 52 + Math.floor(idx / 2) * 185),
    width: 185,
    height: 165,
    color: idx % 2 === 0 ? '#fde047' : '#bae6fd',
    text: txt,
    author: 'URL Importer',
    zIndex: startZ + 2 + idx,
    updatedAt: now,
  }));

  return [frame, heroPreview, ...stickies];
}

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\([nrt()\\])/g, (_m, ch: string) => {
      switch (ch) {
        case 'n':
          return '\n';
        case 'r':
          return '';
        case 't':
          return ' ';
        case '(':
          return '(';
        case ')':
          return ')';
        case '\\':
          return '\\';
        default:
          return ch;
      }
    })
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTextLinesFromPdfChunk(chunk: string): string[] {
  const collected: string[] = [];

  const singleRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = singleRe.exec(chunk)) !== null) {
    const clean = unescapePdfLiteral(m[1]);
    if (clean) collected.push(clean);
  }

  const arrayRe = /\[([^\]]+)\]\s*TJ/g;
  while ((m = arrayRe.exec(chunk)) !== null) {
    const inner = m[1];
    const parts: string[] = [];
    const litRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let lm: RegExpExecArray | null;
    while ((lm = litRe.exec(inner)) !== null) {
      parts.push(unescapePdfLiteral(lm[1]));
    }
    const joined = parts.join('').trim();
    if (joined) collected.push(joined);
  }

  return collected;
}

export function extractSlidesFromPdfBytes(
  bytes: Uint8Array,
  fileName: string,
  anchor: { x: number; y: number },
  startZ: number
): CanvasElement[] {
  const now = Date.now();
  const safeName = (fileName || 'deck.pdf').replace(/\.pdf$/i, '').trim() || 'Imported Deck';

  const makeFallback = (note: string): CanvasElement[] => [
    {
      id: `frame-pdf-fallback-${now}`,
      type: 'frame',
      title: `01 · ${safeName}`,
      slideOrder: 1,
      x: Math.round(anchor.x),
      y: Math.round(anchor.y),
      width: 720,
      height: 440,
      color: '#6366f1',
      zIndex: 0,
      updatedAt: now,
    },
    {
      id: `sticky-pdf-fallback-${now}`,
      type: 'sticky',
      x: Math.round(anchor.x + 36),
      y: Math.round(anchor.y + 54),
      width: 260,
      height: 175,
      color: '#fde047',
      text: note,
      author: 'PDF Importer',
      zIndex: startZ + 1,
      updatedAt: now,
    },
  ];

  try {
    if (!bytes || bytes.length < 8) {
      return makeFallback(`${safeName}: Empty or unreadable PDF file — ready for manual notes.`);
    }

    const raw = new TextDecoder('latin1').decode(bytes);
    if (!raw.startsWith('%PDF-')) {
      return makeFallback(`${safeName}: Non-standard PDF stream — created starter slide frame.`);
    }
    if (/\/Encrypt\b/.test(raw)) {
      return makeFallback(`${safeName}: Password-encrypted PDF — unlock before full text extraction.`);
    }

    const pageRe = /\/Type\s*\/Page\b(?!s)/g;
    const indices: number[] = [];
    let pm: RegExpExecArray | null;
    while ((pm = pageRe.exec(raw)) !== null) {
      indices.push(pm.index);
    }

    if (indices.length === 0) {
      return makeFallback(`${safeName}: Raster/scanned PDF — drop page image to Vision Decompile.`);
    }

    const results: CanvasElement[] = [];
    let zCursor = startZ + 1;
    const maxPages = Math.min(indices.length, 24);

    for (let i = 0; i < maxPages; i++) {
      const startPos = indices[i];
      const endPos = i + 1 < indices.length ? indices[i + 1] : raw.length;
      const chunk = raw.slice(startPos, endPos);
      const lines = extractTextLinesFromPdfChunk(chunk);

      const slideX = Math.round(anchor.x + i * 780);
      const slideY = Math.round(anchor.y);
      const headline = lines[0] || `Slide ${i + 1}`;

      const frame: FrameElement = {
        id: `frame-pdf-${now}-${i}`,
        type: 'frame',
        title: `${String(i + 1).padStart(2, '0')} · ${headline.slice(0, 48)}`,
        slideOrder: i + 1,
        x: slideX,
        y: slideY,
        width: 720,
        height: 440,
        color: i % 2 === 0 ? '#6366f1' : '#ec4899',
        zIndex: 0,
        updatedAt: now,
      };
      results.push(frame);

      const noteTexts = lines.length > 0 ? lines.slice(0, 4) : [`${safeName} — Slide ${i + 1}`];
      noteTexts.forEach((txt, nIdx) => {
        const sticky: StickyElement = {
          id: `sticky-pdf-${now}-${i}-${nIdx}`,
          type: 'sticky',
          x: slideX + 32 + (nIdx % 2) * 250,
          y: slideY + 52 + Math.floor(nIdx / 2) * 180,
          width: 230,
          height: 160,
          color: nIdx === 0 ? '#fde047' : '#c4b5fd',
          text: txt,
          author: safeName.slice(0, 20),
          zIndex: zCursor++,
          updatedAt: now,
        };
        results.push(sticky);
      });
    }

    return results;
  } catch {
    return makeFallback(`${safeName}: Fallback slide frame created.`);
  }
}

function escapePdfString(input: string): string {
  const ascii = (input || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function hexToPdfRgb(hex: string): string {
  const rgb = hexToRgb(hex) || { r: 99, g: 102, b: 241 };
  return `${(rgb.r / 255).toFixed(3)} ${(rgb.g / 255).toFixed(3)} ${(rgb.b / 255).toFixed(3)}`;
}

function getElementSummaryText(el: CanvasElement): string {
  switch (el.type) {
    case 'sticky':
      return el.text || 'Sticky Note';
    case 'shape':
      return el.text || el.shape;
    case 'ui-preview':
      return `${el.headline} — ${el.primaryCta}`;
    case 'agent-node':
      return `${el.roleTitle}: ${el.lastOutput || el.promptTemplate}`;
    case 'swimlane':
      return `${el.title} (${el.columns.join(' | ')})`;
    case 'comment-pin':
      return el.thread[0]?.text || 'Comment Pin';
    case 'widget':
      return `Widget: ${el.widgetKind}`;
    case 'image':
      return el.caption || 'Image';
    default:
      return '';
  }
}

/**
 * Generates a standards-compliant multi-page landscape (842 x 595 pt) PDF-1.4 document.
 * Each FrameElement becomes a dedicated slide page sorted by slideOrder; boards without
 * frames export as a 1-page full-canvas summary deck.
 */
export function generateMultiPagePdfBytes(
  boardTitle: string,
  elements: CanvasElement[]
): Uint8Array {
  const PAGE_W = 842;
  const PAGE_H = 595;

  const frames = elements
    .filter((el): el is FrameElement => el.type === 'frame')
    .sort((a, b) => a.slideOrder - b.slideOrder || a.x - b.x || a.y - b.y);

  const bounds = getBoardBounds(elements, 40);
  const slideSpecs: Array<{
    title: string;
    color: string;
    x: number;
    y: number;
    width: number;
    height: number;
    children: CanvasElement[];
  }> =
    frames.length > 0
      ? frames.map((f) => {
          const childIds = new Set(getChildIdsInsideFrame(f, elements));
          return {
            title: f.title,
            color: f.color,
            x: f.x,
            y: f.y,
            width: Math.max(100, f.width),
            height: Math.max(100, f.height),
            children: elements.filter((e) => childIds.has(e.id)),
          };
        })
      : [
          {
            title: boardTitle || 'Atelier Board Overview',
            color: '#6366f1',
            x: bounds.minX,
            y: bounds.minY,
            width: Math.max(200, bounds.width),
            height: Math.max(200, bounds.height),
            children: elements.filter((e) => e.type !== 'connector' && e.type !== 'frame'),
          },
        ];

  // Object layout:
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
  // For slide i (0..N-1): pageObj = 5 + i*2, contentObj = 6 + i*2
  const pageObjIds = slideSpecs.map((_, idx) => 5 + idx * 2);
  const objects = new Map<number, string>();

  objects.set(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objects.set(
    2,
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${slideSpecs.length} >>`
  );
  objects.set(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.set(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  slideSpecs.forEach((slide, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = 6 + idx * 2;

    const ops: string[] = [];
    // Soft background
    ops.push('0.976 0.980 0.988 rg');
    ops.push(`0 0 ${PAGE_W} ${PAGE_H} re f`);

    // Top accent banner
    ops.push(`${hexToPdfRgb(slide.color)} rg`);
    ops.push(`0 ${PAGE_H - 54} ${PAGE_W} 54 re f`);

    // Slide header text
    ops.push('1 1 1 rg');
    ops.push(
      `BT /F2 15 Tf 32 ${PAGE_H - 34} Td (${escapePdfString(slide.title)}) Tj ET`
    );
    ops.push(
      `BT /F1 9 Tf ${PAGE_W - 210} ${PAGE_H - 33} Td (${escapePdfString(
        `${boardTitle || 'Atelier'} - Slide ${idx + 1} of ${slideSpecs.length}`
      )}) Tj ET`
    );

    // Draw child cards scaled into content box [36..806, 36..512]
    const availW = PAGE_W - 72;
    const availH = PAGE_H - 104;
    const scale = Math.min(availW / slide.width, availH / slide.height);

    for (const child of slide.children.slice(0, 40)) {
      const rw = Math.max(48, Math.min(availW, child.width * scale));
      const rh = Math.max(26, Math.min(availH, child.height * scale));
      const rawRx = 36 + (child.x - slide.x) * scale;
      const rx = Math.max(24, Math.min(PAGE_W - 24 - rw, rawRx));
      const ry = Math.max(28, PAGE_H - 68 - (child.y - slide.y) * scale - rh);

      ops.push(`${hexToPdfRgb(child.color || '#fde047')} rg`);
      ops.push('0.200 0.220 0.280 RG 0.8 w');
      ops.push(`${rx.toFixed(1)} ${ry.toFixed(1)} ${rw.toFixed(1)} ${rh.toFixed(1)} re B`);

      const summary = escapePdfString(getElementSummaryText(child).slice(0, 64));
      if (summary) {
        ops.push('0.090 0.090 0.110 rg');
        ops.push(
          `BT /F1 9 Tf ${(rx + 8).toFixed(1)} ${(ry + rh - 16).toFixed(1)} Td (${summary}) Tj ET`
        );
      }
    }

    const streamBody = ops.join('\n');
    objects.set(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    objects.set(
      contentId,
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`
    );
  });

  const totalObjCount = 4 + slideSpecs.length * 2;
  let out = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let id = 1; id <= totalObjCount; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects.get(id) || '<< >>'}\nendobj\n`;
  }

  const xrefStart = out.length;
  out += `xref\n0 ${totalObjCount + 1}\n`;
  out += '0000000000 65535 f \n';
  for (let id = 1; id <= totalObjCount; id++) {
    out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${totalObjCount + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new TextEncoder().encode(out);
}
