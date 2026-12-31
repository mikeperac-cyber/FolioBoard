import React from 'react';
import { Columns3, Download, LayoutList, Plus, Sparkles, Table2 } from 'lucide-react';
import type { SwimlaneElement } from '../../types/whiteboard';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

interface SwimlaneCardProps {
  element: SwimlaneElement;
  darkMode: boolean;
  onChange: (patch: Partial<SwimlaneElement>) => void;
  onAddKanbanCard: (colIndex: number) => void;
  onReflowCards: () => void;
  onExportCsv: () => void;
}

export const SwimlaneCard: React.FC<SwimlaneCardProps> = ({
  element,
  darkMode,
  onChange,
  onAddKanbanCard,
  onReflowCards,
  onExportCsv,
}) => {
  const rawColumns = Array.isArray(element.columns)
    ? element.columns.filter((c): c is string => typeof c === 'string')
    : [];
  const cols = rawColumns.length > 0 ? rawColumns : ['Todo', 'Doing', 'Done'];
  const rawRows = Array.isArray(element.rows)
    ? element.rows.filter((r): r is string[] => Array.isArray(r))
    : [];
  const rows =
    rawRows.length > 0 ? rawRows : [cols.map(() => ''), cols.map(() => '')];
  const safeTitle = typeof element.title === 'string' ? element.title : '';

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    const nextRows = rows.map((r, ri) =>
      ri === rIdx ? cols.map((_, ci) => (ci === cIdx ? val : r[ci] ?? '')) : [...r]
    );
    onChange({ rows: nextRows });
  };

  return (
    <div
      className={`w-full h-full rounded-2xl border-2 flex flex-col overflow-hidden select-none ${
        darkMode
          ? 'bg-zinc-950/75 text-zinc-100'
          : 'bg-white/80 text-zinc-900'
      }`}
      style={{ borderColor: element.color }}
    >
      {/* Top Bar */}
      <div
        className="h-10 px-3.5 flex items-center justify-between gap-2 border-b border-zinc-500/15 shrink-0"
        style={{ backgroundColor: `${element.color}14` }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {element.kind === 'kanban' ? (
            <Columns3 className="w-4 h-4 shrink-0" style={{ color: element.color }} />
          ) : (
            <Table2 className="w-4 h-4 shrink-0" style={{ color: element.color }} />
          )}
          <AccessibleInput
            srOnlyLabel="Swimlane board title"
            type="text"
            value={safeTitle}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onChange({ title: e.target.value })}
            className="bg-transparent text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] truncate w-full"
          />
        </div>

        <div
          className="flex items-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            onClick={() =>
              onChange({
                kind: element.kind === 'kanban' ? 'table' : 'kanban',
                rows: element.rows || [cols.map(() => ''), cols.map(() => '')],
              })
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold bg-zinc-500/15 hover:bg-zinc-500/25 transition"
            title="Switch between Kanban Swimlane and Data Table"
          >
            <LayoutList className="w-3 h-3" />
            {element.kind === 'kanban' ? 'Table View' : 'Kanban View'}
          </button>

          {element.kind === 'kanban' && (
            <button
              onClick={onReflowCards}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold bg-indigo-500/15 text-indigo-500 hover:bg-indigo-500/25 transition"
              title="Auto-stack cards inside columns"
            >
              <Sparkles className="w-3 h-3" />
              Reflow
            </button>
          )}

          <button
            onClick={() => onChange({ columns: [...cols, `Stage ${cols.length + 1}`] })}
            className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-zinc-500/15 hover:bg-zinc-500/25"
            title="Add Column"
          >
            + Col
          </button>

          <button
            onClick={onExportCsv}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25"
            title="Export CSV"
          >
            <Download className="w-3 h-3" />
            CSV
          </button>
        </div>
      </div>

      {/* Body */}
      {element.kind === 'kanban' ? (
        <div
          className="flex-1 grid divide-x divide-dashed divide-zinc-500/20"
          style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
        >
          {cols.map((colName, colIdx) => (
            <div key={colIdx} className="flex flex-col h-full">
              <div
                className="h-7 px-2.5 flex items-center justify-between border-b border-zinc-500/15"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <AccessibleInput
                  srOnlyLabel={`Column ${colIdx + 1} title`}
                  type="text"
                  value={colName}
                  onChange={(e) => {
                    const next = [...cols];
                    next[colIdx] = e.target.value;
                    onChange({ columns: next });
                  }}
                  className="bg-transparent text-[11px] font-bold uppercase tracking-wide focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full"
                />
                <IconButton
                  label={`Add card to ${colName}`}
                  onClick={() => onAddKanbanCard(colIdx)}
                  className="p-0.5 rounded hover:bg-zinc-500/20 opacity-75 hover:opacity-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                </IconButton>
              </div>
              <div className="flex-1 pointer-events-none" />
            </div>
          ))}
        </div>
      ) : (
        <div
          className="flex-1 overflow-auto p-2.5 text-xs"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {cols.map((colName, cIdx) => (
                  <th
                    key={cIdx}
                    className={`border px-2 py-1.5 text-left font-bold ${
                      darkMode ? 'border-zinc-800 bg-zinc-900' : 'border-zinc-200 bg-zinc-100'
                    }`}
                  >
                    <AccessibleInput
                      srOnlyLabel={`Table column ${cIdx + 1} header`}
                      type="text"
                      value={colName}
                      onChange={(e) => {
                        const next = [...cols];
                        next[cIdx] = e.target.value;
                        onChange({ columns: next });
                      }}
                      className="bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {cols.map((colName, cIdx) => (
                    <td
                      key={cIdx}
                      className={`border px-2 py-1 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200'
                      }`}
                    >
                      <AccessibleInput
                        srOnlyLabel={`Row ${rIdx + 1} ${colName || `column ${cIdx + 1}`}`}
                        type="text"
                        value={row[cIdx] ?? ''}
                        onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                        placeholder="—"
                        className="bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] w-full"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button
            onClick={() => onChange({ rows: [...rows, cols.map(() => '')] })}
            className="mt-2 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-zinc-500/15 hover:bg-zinc-500/25"
          >
            + Add Row
          </button>
        </div>
      )}
    </div>
  );
};
