import type {
  CanvasElement,
  StickyElement,
  SwimlaneElement,
} from '../types/whiteboard';

const CARD_PALETTE = ['#fde047', '#93c5fd', '#86efac', '#f9a8d4', '#c4b5fd'];

function escapeCsvCell(val: string): string {
  const clean = String(val ?? '');
  if (/[",\r\n]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function isSwimlaneCardCandidate(el: CanvasElement, laneId: string): boolean {
  if (el.id === laneId) return false;
  if (el.type === 'sticky') return true;
  if (el.type === 'shape' && el.shape !== 'arrow') return true;
  return false;
}

export function reflowCardsIntoSwimlane(
  lane: SwimlaneElement,
  elements: CanvasElement[]
): { updatedLane: SwimlaneElement; updatedCards: CanvasElement[]; columnCounts: number[] } {
  const cols = Math.max(1, lane.columns.length);
  const colW = lane.width / cols;
  const buckets: CanvasElement[][] = Array.from({ length: cols }, () => []);

  for (const el of elements) {
    if (!isSwimlaneCardCandidate(el, lane.id)) continue;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    if (
      cx >= lane.x &&
      cx <= lane.x + lane.width &&
      cy >= lane.y &&
      cy <= lane.y + lane.height
    ) {
      const colIdx = Math.min(cols - 1, Math.max(0, Math.floor((cx - lane.x) / colW)));
      buckets[colIdx].push(el);
    }
  }

  const updatedCards: CanvasElement[] = [];
  const columnCounts: number[] = [];
  const now = Date.now();
  let maxCursorY = lane.y + lane.height - 20;

  buckets.forEach((cardsInCol, colIdx) => {
    cardsInCol.sort((a, b) => a.y - b.y || a.x - b.x);
    columnCounts.push(cardsInCol.length);
    let cursorY = lane.y + 64;

    cardsInCol.forEach((el, rowIdx) => {
      const snappedX = Math.round(lane.x + colIdx * colW + 14);
      const snappedW = Math.max(120, Math.round(colW - 28));
      const snappedY = Math.round(cursorY);
      cursorY += el.height + 14;

      updatedCards.push({
        ...el,
        x: snappedX,
        y: snappedY,
        width: snappedW,
        updatedAt: now + rowIdx,
      });
    });

    if (cursorY > maxCursorY) {
      maxCursorY = cursorY;
    }
  });

  const requiredHeight = Math.max(lane.height, Math.round(maxCursorY - lane.y + 20));
  const updatedLane: SwimlaneElement =
    requiredHeight !== lane.height
      ? { ...lane, height: requiredHeight, updatedAt: now }
      : lane;

  return { updatedLane, updatedCards, columnCounts };
}

export function swimlaneToCsv(
  lane: SwimlaneElement,
  elements: CanvasElement[]
): string {
  const cols = lane.columns.length > 0 ? lane.columns : ['Column 1'];
  const headerLine = cols.map(escapeCsvCell).join(',');

  if (lane.kind === 'table' && lane.rows && lane.rows.length > 0) {
    const bodyLines = lane.rows.map((r) =>
      cols.map((_, idx) => escapeCsvCell(r[idx] ?? '')).join(',')
    );
    return [headerLine, ...bodyLines].join('\n');
  }

  const colW = lane.width / cols.length;
  const colTexts: string[][] = Array.from({ length: cols.length }, () => []);

  const contained = elements
    .filter((el) => {
      if (!isSwimlaneCardCandidate(el, lane.id)) return false;
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      return (
        cx >= lane.x &&
        cx <= lane.x + lane.width &&
        cy >= lane.y &&
        cy <= lane.y + lane.height
      );
    })
    .sort((a, b) => a.y - b.y);

  for (const el of contained) {
    const cx = el.x + el.width / 2;
    const colIdx = Math.min(cols.length - 1, Math.max(0, Math.floor((cx - lane.x) / colW)));
    const text = el.type === 'sticky' ? el.text : el.type === 'shape' ? el.text || '' : '';
    colTexts[colIdx].push(text);
  }

  const maxRows = Math.max(0, ...colTexts.map((c) => c.length));
  const lines = [headerLine];
  for (let r = 0; r < maxRows; r++) {
    lines.push(cols.map((_, cIdx) => escapeCsvCell(colTexts[cIdx][r] ?? '')).join(','));
  }
  return lines.join('\n');
}

export function csvToSwimlane(
  csvText: string,
  anchor: { x: number; y: number },
  startZ: number
): { lane: SwimlaneElement; cards: StickyElement[] } {
  const parsed = parseCsvRows(csvText);
  const columns =
    parsed.length > 0 && parsed[0].length > 0
      ? parsed[0]
      : ['Todo', 'In Progress', 'Done'];
  const dataRows = parsed.slice(1);

  const colW = 280;
  const laneWidth = Math.max(600, columns.length * colW);
  const laneHeight = Math.max(420, 110 + Math.max(1, dataRows.length) * 160);
  const now = Date.now();

  const lane: SwimlaneElement = {
    id: `lane-${now}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'swimlane',
    kind: 'kanban',
    title: 'Imported CSV Swimlane',
    columns,
    x: Math.round(anchor.x),
    y: Math.round(anchor.y),
    width: laneWidth,
    height: laneHeight,
    color: '#6366f1',
    zIndex: startZ,
    updatedAt: now,
  };

  const cards: StickyElement[] = [];
  let zCursor = startZ + 1;

  dataRows.forEach((row, rIdx) => {
    row.forEach((cellText, cIdx) => {
      if (cIdx >= columns.length || !cellText.trim()) return;
      cards.push({
        id: `csv-card-${now}-${rIdx}-${cIdx}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'sticky',
        x: Math.round(lane.x + cIdx * colW + 14),
        y: Math.round(lane.y + 64 + rIdx * 154),
        width: colW - 28,
        height: 140,
        color: CARD_PALETTE[cIdx % CARD_PALETTE.length],
        text: cellText.trim(),
        zIndex: zCursor++,
        updatedAt: now + zCursor,
      });
    });
  });

  return { lane, cards };
}
