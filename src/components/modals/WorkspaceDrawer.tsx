import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookmarkPlus,
  FolderPlus,
  History,
  LayoutGrid,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';
import type {
  BoardSnapshot,
  CanvasElement,
  WorkspaceBoardMeta,
  WorkspaceFolder,
} from '../../types/whiteboard';
import { AccessibleActionRow } from '../a11y/AccessibleActionRow';
import { FOCUS_REVEAL_CLASS } from '../a11y/focusReveal';
import { loadBoardPreviewFromWorkspace } from '../../services/workspaceStore';

interface WorkspaceDrawerProps {
  open: boolean;
  darkMode: boolean;
  activeBoardId: string;
  folders: WorkspaceFolder[];
  boards: WorkspaceBoardMeta[];
  currentElements: CanvasElement[];
  authorName: string;
  onClose: () => void;
  onSelectBoard: (board: WorkspaceBoardMeta) => void;
  onCreateBoard: (title: string, folderId: string | null, blank?: boolean) => void;
  onCreateFolder: (name: string, color: string) => void;
  onDeleteBoard: (boardId: string) => void;
  onSaveSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: BoardSnapshot) => void;
}

const FOLDER_COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4'];

export const WorkspaceDrawer: React.FC<WorkspaceDrawerProps> = ({
  open,
  darkMode,
  activeBoardId,
  folders,
  boards,
  currentElements,
  authorName,
  onClose,
  onSelectBoard,
  onCreateBoard,
  onCreateFolder,
  onDeleteBoard,
  onSaveSnapshot,
  onRestoreSnapshot,
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [addingFolder, setAddingFolder] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [pendingDeleteBoard, setPendingDeleteBoard] = useState<WorkspaceBoardMeta | null>(null);

  useEffect(() => {
    if (!open) {
      setPendingDeleteBoard(null);
    }
  }, [open]);

  const filteredBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boards.filter((b) => {
      if (selectedFolderId && b.folderId !== selectedFolderId) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.roomId.toLowerCase().includes(q) ||
        b.snapshots.some((s) => s.label.toLowerCase().includes(q))
      );
    });
  }, [boards, selectedFolderId, query]);

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) || null,
    [boards, activeBoardId]
  );

  const boardPreviewUris = useMemo(() => {
    const map = new Map<string, string>();
    if (!open) return map;
    for (const board of filteredBoards) {
      const svg = board.previewSvg ?? loadBoardPreviewFromWorkspace(board.id);
      if (svg) {
        map.set(board.id, `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
      }
    }
    return map;
  }, [open, filteredBoards]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.aside
            aria-label="Multi-Board Workspace"
            data-chrome-occluder="left"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }
            }}
            initial={{ x: -420, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -420, opacity: 0.6 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className={`relative z-10 w-full max-w-md h-full flex flex-col border-r shadow-2xl ${
              darkMode
                ? 'bg-zinc-950/95 border-zinc-800 text-zinc-100'
                : 'bg-white/95 border-zinc-200 text-zinc-900'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-500/15">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold tracking-tight">Studio Workspace</h2>
                  <p className="text-[11px] opacity-60">
                    {boards.length} boards · {folders.length} folders · local & room sync
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-zinc-500/15 transition"
                title="Close Workspace"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search + New Board */}
            <div className="px-5 pt-4 pb-3 space-y-2.5 border-b border-zinc-500/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-45" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search boards, rooms, or checkpoints…"
                  className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 focus:border-indigo-500'
                      : 'bg-zinc-50 border-zinc-200 focus:border-indigo-500'
                  }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  placeholder="New board title…"
                  className={`flex-1 px-3 py-1.5 text-xs rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                    darkMode
                      ? 'bg-zinc-900 border-zinc-800 focus:border-indigo-500'
                      : 'bg-zinc-50 border-zinc-200 focus:border-indigo-500'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newBoardTitle.trim()) {
                      onCreateBoard(newBoardTitle.trim(), selectedFolderId);
                      setNewBoardTitle('');
                    }
                  }}
                />
                <button
                  onClick={() => {
                    onCreateBoard(newBoardTitle.trim() || 'Untitled Studio Board', selectedFolderId, false);
                    setNewBoardTitle('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500 transition shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
                <button
                  onClick={() => {
                    onCreateBoard(newBoardTitle.trim() || 'Blank Canvas', selectedFolderId, true);
                    setNewBoardTitle('');
                  }}
                  title="Create an empty, distraction-free blank board"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition shrink-0 ${
                    darkMode
                      ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200'
                      : 'border-zinc-200 hover:bg-zinc-100 text-zinc-800'
                  }`}
                >
                  Blank
                </button>
              </div>

              {/* Folder pills */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <button
                  onClick={() => setSelectedFolderId(null)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    selectedFolderId === null
                      ? 'bg-indigo-600 text-white'
                      : 'bg-zinc-500/10 hover:bg-zinc-500/20'
                  }`}
                >
                  All Boards
                </button>
                {folders.map((fld) => (
                  <button
                    key={fld.id}
                    onClick={() =>
                      setSelectedFolderId((prev) => (prev === fld.id ? null : fld.id))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                      selectedFolderId === fld.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-zinc-500/10 hover:bg-zinc-500/20'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: fld.color }}
                    />
                    {fld.name}
                  </button>
                ))}
                <button
                  onClick={() => setAddingFolder((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] opacity-75 hover:opacity-100 hover:bg-zinc-500/15"
                >
                  <FolderPlus className="w-3 h-3" />
                  Folder
                </button>
              </div>

              {addingFolder && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name (e.g. Q4 Product)"
                    className={`flex-1 px-2.5 py-1 text-xs rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                      darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                    }`}
                  />
                  <button
                    onClick={() => {
                      if (!newFolderName.trim()) return;
                      const color = FOLDER_COLORS[folders.length % FOLDER_COLORS.length];
                      onCreateFolder(newFolderName.trim(), color);
                      setNewFolderName('');
                      setAddingFolder(false);
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            {/* Boards Grid */}
            <div className="flex-1 overflow-y-auto drawer-scroll-region px-5 py-3 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                Boards ({filteredBoards.length})
              </div>
              {filteredBoards.map((board) => {
                const isActive = board.id === activeBoardId;
                const svgDataUri = boardPreviewUris.get(board.id) ?? null;
                return (
                  <AccessibleActionRow
                    key={board.id}
                    onActivate={() => onSelectBoard(board)}
                    primaryAriaCurrent={isActive ? 'true' : undefined}
                    className={`group flex items-center gap-3 p-2.5 rounded-2xl border transition ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : darkMode
                        ? 'border-zinc-800/80 bg-zinc-900/60 hover:border-zinc-700'
                        : 'border-zinc-200/80 bg-zinc-50/70 hover:border-zinc-300'
                    }`}
                    primaryClassName="flex items-center gap-3 rounded-xl cursor-pointer"
                    primaryContent={
                      <>
                        <div className="w-20 h-14 rounded-xl overflow-hidden bg-zinc-900/20 border border-zinc-500/15 shrink-0 flex items-center justify-center">
                          {svgDataUri ? (
                            <img
                              src={svgDataUri}
                              alt={board.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <LayoutGrid className="w-4 h-4 opacity-30" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold truncate">{board.title}</span>
                            {isActive && (
                              <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-full bg-indigo-600 text-white">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] opacity-60 truncate">
                            Room #{board.roomId} · {board.elementCount} items ·{' '}
                            {board.snapshots.length} snaps
                          </div>
                        </div>
                      </>
                    }
                    secondaryActions={
                      boards.length > 1 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteBoard(board);
                          }}
                          aria-label={`Delete board ${board.title}`}
                          className={`${FOCUS_REVEAL_CLASS} p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 transition`}
                          title="Delete Board"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ) : undefined
                    }
                  />
                );
              })}
            </div>

            {/* Named Snapshots / Checkpoints Footer */}
            <div className="px-5 py-3.5 border-t border-zinc-500/15 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <History className="w-3.5 h-3.5 text-indigo-500" />
                  Named Checkpoints ({activeBoard?.snapshots.length || 0})
                </div>
                <span className="text-[10px] opacity-55">
                  {currentElements.length} live items · {authorName}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder="e.g. Before Design Critique"
                  className={`flex-1 px-2.5 py-1.5 text-xs rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                    darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                  }`}
                />
                <button
                  onClick={() => {
                    onSaveSnapshot(snapshotLabel.trim() || 'Manual Checkpoint');
                    setSnapshotLabel('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save Checkpoint
                </button>
              </div>

              {activeBoard && activeBoard.snapshots.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                  {activeBoard.snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs ${
                        darkMode ? 'bg-zinc-900/80' : 'bg-zinc-100/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{snap.label}</div>
                        <div className="text-[10px] opacity-55">
                          {snap.author} · {snap.elementCount ?? snap.elements?.length ?? 0} items
                        </div>
                      </div>
                      <button
                        onClick={() => onRestoreSnapshot(snap)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-indigo-500 hover:bg-indigo-500/15"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>

          <ConfirmDialog
            open={pendingDeleteBoard !== null}
            darkMode={darkMode}
            variant="danger"
            title={
              pendingDeleteBoard
                ? `Delete board "${pendingDeleteBoard.title}"?`
                : 'Delete board?'
            }
            description="This permanently removes the board, its elements, and its saved checkpoints from local storage. This action cannot be undone."
            confirmLabel="Delete Board"
            cancelLabel="Cancel"
            onCancel={() => setPendingDeleteBoard(null)}
            onConfirm={() => {
              if (!pendingDeleteBoard) return;
              const targetId = pendingDeleteBoard.id;
              setPendingDeleteBoard(null);
              onDeleteBoard(targetId);
            }}
          />
        </div>
      )}
    </AnimatePresence>
  );
};
