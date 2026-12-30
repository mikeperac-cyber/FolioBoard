import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkPlus,
  Layers,
  Lock,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useTwoStepConfirm } from '../../hooks/useTwoStepConfirm';
import type { CameraBookmark, CanvasElement } from '../../types/whiteboard';

interface LayersOutlinePanelProps {
  open: boolean;
  darkMode: boolean;
  elements: CanvasElement[];
  selectedIds: string[];
  bookmarks: CameraBookmark[];
  onClose: () => void;
  onSelectAndFocus: (el: CanvasElement) => void;
  onToggleLock: (id: string) => void;
  onAddBookmark: (name: string) => void;
  onJumpBookmark: (bm: CameraBookmark) => void;
  onDeleteBookmark: (id: string) => void;
}

function getElementLabel(el: CanvasElement): string {
  switch (el.type) {
    case 'frame':
      return el.title || 'Frame';
    case 'sticky':
    case 'mindmap':
      return el.text?.slice(0, 32) || el.type;
    case 'shape':
      return el.text?.slice(0, 32) || `Shape (${el.shape})`;
    case 'code-block':
      return el.title || 'Code Block';
    case 'embed-card':
      return el.title || el.url;
    case 'stamp':
      return el.label || el.stampKind;
    case 'agent-node':
      return el.roleTitle;
    case 'swimlane':
      return el.title;
    case 'ui-preview':
      return el.title;
    case 'widget':
      return `Widget · ${el.widgetKind}`;
    default:
      return el.type;
  }
}

export const LayersOutlinePanel: React.FC<LayersOutlinePanelProps> = React.memo(({
  open,
  darkMode,
  elements,
  selectedIds,
  bookmarks,
  onClose,
  onSelectAndFocus,
  onToggleLock,
  onAddBookmark,
  onJumpBookmark,
  onDeleteBookmark,
}) => {
  const [tab, setTab] = useState<'layers' | 'bookmarks'>('layers');
  const [query, setQuery] = useState('');
  const [bookmarkName, setBookmarkName] = useState('');
  const bookmarkConfirm = useTwoStepConfirm();

  useEffect(() => {
    if (!open || tab !== 'bookmarks') {
      bookmarkConfirm.reset();
    }
  }, [open, tab, bookmarkConfirm.reset]);

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...elements]
      .filter((el) => el.type !== 'connector')
      .sort((a, b) => b.zIndex - a.zIndex)
      .filter((el) => {
        if (!q) return true;
        return (
          getElementLabel(el).toLowerCase().includes(q) ||
          el.type.toLowerCase().includes(q)
        );
      });
  }, [elements, query]);

  if (!open) return null;

  return (
    <aside
      aria-label="Layers and Bookmarks"
      className={`fixed top-20 left-7 z-30 w-64 max-h-[calc(100vh-150px)] flex flex-col rounded-2xl border backdrop-blur-md shadow-xl overflow-hidden ${
        darkMode
          ? 'bg-zinc-900/92 border-zinc-800 text-zinc-100'
          : 'bg-white/92 border-zinc-200 text-zinc-900'
      }`}
    >
      <div className="p-3 border-b border-zinc-500/15 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <Layers className="w-3.5 h-3.5 text-indigo-500" />
          <span>Outline & Views</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-zinc-500/15 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2 flex items-center gap-1 border-b border-zinc-500/15">
        <button
          type="button"
          onClick={() => setTab('layers')}
          className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition ${
            tab === 'layers'
              ? 'bg-indigo-600 text-white'
              : 'opacity-70 hover:opacity-100'
          }`}
        >
          Layers ({ordered.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition ${
            tab === 'bookmarks'
              ? 'bg-indigo-600 text-white'
              : 'opacity-70 hover:opacity-100'
          }`}
        >
          Bookmarks ({bookmarks.length})
        </button>
      </div>

      {tab === 'layers' ? (
        <>
          <div className="p-2 border-b border-zinc-500/10">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border ${
                darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
              }`}
            >
              <Search className="w-3 h-3 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter layers..."
                className="bg-transparent text-[11px] outline-none w-full"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {ordered.map((el) => {
              const selected = selectedIds.includes(el.id);
              return (
                <div
                  key={el.id}
                  onClick={() => onSelectAndFocus(el)}
                  className={`px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer text-[11px] transition ${
                    selected
                      ? 'bg-indigo-600 text-white'
                      : darkMode
                      ? 'hover:bg-zinc-800 text-zinc-300'
                      : 'hover:bg-zinc-100 text-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                      style={{ backgroundColor: el.color }}
                    />
                    <span className="truncate font-medium">{getElementLabel(el)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLock(el.id);
                    }}
                    title={el.locked ? 'Unlock' : 'Lock'}
                    className="p-1 rounded hover:bg-black/15 shrink-0"
                  >
                    {el.locked ? (
                      <Lock className="w-3 h-3 text-amber-400" />
                    ) : (
                      <Unlock className="w-3 h-3 opacity-45" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const label = bookmarkName.trim() || `View ${bookmarks.length + 1}`;
              onAddBookmark(label);
              setBookmarkName('');
            }}
            className="flex items-center gap-1"
          >
            <input
              type="text"
              value={bookmarkName}
              onChange={(e) => setBookmarkName(e.target.value)}
              placeholder="Bookmark name..."
              className={`flex-1 px-2.5 py-1.5 rounded-xl border text-[11px] outline-none ${
                darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
            <button
              type="submit"
              title="Save current camera view"
              className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
            </button>
          </form>

          {bookmarks.length === 0 ? (
            <p className="text-[11px] text-zinc-500 text-center py-6">
              Save camera bookmarks to jump instantly across large boards.
            </p>
          ) : (
            bookmarks.map((bm) => {
              const armed = bookmarkConfirm.isArmed(bm.id);
              const deleteBtnProps = bookmarkConfirm.getButtonProps(bm.id, {
                idleLabel: `Delete bookmark ${bm.name}`,
                armedLabel: `Confirm delete bookmark ${bm.name}`,
                onConfirm: () => onDeleteBookmark(bm.id),
                stopPropagation: true,
              });
              return (
                <div
                  key={bm.id}
                  onClick={() => onJumpBookmark(bm)}
                  className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer text-[11px] transition ${
                    darkMode
                      ? 'border-zinc-800 bg-zinc-800/50 hover:border-indigo-500/50'
                      : 'border-zinc-200 bg-zinc-50 hover:bg-white hover:border-indigo-400'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Bookmark className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="truncate font-semibold">{bm.name}</span>
                  </div>
                  <button
                    type="button"
                    {...deleteBtnProps}
                    className={`rounded text-[10px] font-semibold flex items-center gap-1 shrink-0 transition ${
                      armed
                        ? 'px-1.5 py-0.5 bg-rose-600 text-white hover:bg-rose-500'
                        : 'p-1 hover:bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    {armed && <span>Confirm?</span>}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
});
