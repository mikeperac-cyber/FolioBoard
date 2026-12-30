import React, { useEffect, useRef } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  BookmarkPlus,
  Copy,
  Group,
  Link2,
  Lock,
  Paintbrush,
  Pipette,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';

interface CanvasContextMenuProps {
  open: boolean;
  screenX: number;
  screenY: number;
  darkMode: boolean;
  selectedCount: number;
  hasGroup: boolean;
  hasLocked: boolean;
  hasCopiedStyle: boolean;
  onClose: () => void;
  onDuplicate: () => void;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onToggleLock: () => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onAddBookmark: () => void;
  onDelete: () => void;
  onSelectSameColor?: () => void;
  onSelectSameType?: () => void;
  onSaveComponent?: () => void;
  canConnectFromSelected?: boolean;
  onStartConnect?: () => void;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  open,
  screenX,
  screenY,
  darkMode,
  selectedCount,
  hasGroup,
  hasLocked,
  hasCopiedStyle,
  onClose,
  onDuplicate,
  onCopyStyle,
  onPasteStyle,
  onGroup,
  onUngroup,
  onToggleLock,
  onBringFront,
  onSendBack,
  onAddBookmark,
  onDelete,
  onSelectSameColor,
  onSelectSameType,
  onSaveComponent,
  canConnectFromSelected,
  onStartConnect,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const firstBtn = menuRef.current?.querySelector<HTMLButtonElement>('button');
    firstBtn?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const estHeight = selectedCount > 0 ? 340 : 52;
  const left = Math.max(12, Math.min(vw - 224, screenX));
  const top = Math.max(12, Math.min(vh - estHeight, screenY));

  const itemCls = `w-full px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between gap-3 transition ${
    darkMode
      ? 'hover:bg-zinc-800 text-zinc-200'
      : 'hover:bg-zinc-100 text-zinc-800'
  }`;

  return (
    <div
      className="fixed inset-0 z-50"
      onPointerDown={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={menuRef}
        role="menu"
        aria-label="Canvas context menu"
        onPointerDown={(e) => e.stopPropagation()}
        style={{ left, top }}
        className={`fixed w-52 p-1.5 rounded-2xl border backdrop-blur-md shadow-2xl ${
          darkMode
            ? 'bg-zinc-900/95 border-zinc-700/90 text-zinc-100'
            : 'bg-white/95 border-zinc-200 text-zinc-900'
        }`}
      >
        {selectedCount > 0 ? (
          <>
            {canConnectFromSelected && onStartConnect && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onStartConnect();
                    onClose();
                  }}
                  className={itemCls}
                >
                  <span className="flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5 text-indigo-500" /> Connect to element…
                  </span>
                </button>
                <div className="my-1 border-t border-zinc-500/15" />
              </>
            )}
            <button
              type="button"
              onClick={() => {
                onDuplicate();
                onClose();
              }}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </span>
              <kbd className="text-[10px] font-mono opacity-55">⌘D</kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                onCopyStyle();
                onClose();
              }}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <Pipette className="w-3.5 h-3.5" /> Copy Style
              </span>
              <kbd className="text-[10px] font-mono opacity-55">⌥C</kbd>
            </button>
            {hasCopiedStyle && (
              <button
                type="button"
                onClick={() => {
                  onPasteStyle();
                  onClose();
                }}
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Paintbrush className="w-3.5 h-3.5 text-indigo-500" /> Paste Style
                </span>
                <kbd className="text-[10px] font-mono opacity-55">⌥V</kbd>
              </button>
            )}
            <div className="my-1 border-t border-zinc-500/15" />
            {selectedCount >= 2 && (
              <button
                type="button"
                onClick={() => {
                  onGroup();
                  onClose();
                }}
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Group className="w-3.5 h-3.5" /> Group
                </span>
                <kbd className="text-[10px] font-mono opacity-55">⌘G</kbd>
              </button>
            )}
            {hasGroup && (
              <button
                type="button"
                onClick={() => {
                  onUngroup();
                  onClose();
                }}
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Ungroup className="w-3.5 h-3.5" /> Ungroup
                </span>
                <kbd className="text-[10px] font-mono opacity-55">⇧⌘G</kbd>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onToggleLock();
                onClose();
              }}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                {hasLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {hasLocked ? 'Unlock' : 'Lock'}
              </span>
              <kbd className="text-[10px] font-mono opacity-55">⇧⌘L</kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                onBringFront();
                onClose();
              }}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowUpToLine className="w-3.5 h-3.5" /> Bring to Front
              </span>
              <kbd className="text-[10px] font-mono opacity-55">⇧]</kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                onSendBack();
                onClose();
              }}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowDownToLine className="w-3.5 h-3.5" /> Send to Back
              </span>
              <kbd className="text-[10px] font-mono opacity-55">⇧[</kbd>
            </button>
            <div className="my-1 border-t border-zinc-500/15" />
            {onSelectSameColor && (
              <button
                type="button"
                onClick={() => {
                  onSelectSameColor();
                  onClose();
                }}
                className={itemCls}
              >
                <span>Select Same Color</span>
              </button>
            )}
            {onSelectSameType && (
              <button
                type="button"
                onClick={() => {
                  onSelectSameType();
                  onClose();
                }}
                className={itemCls}
              >
                <span>Select Same Type</span>
              </button>
            )}
            {onSaveComponent && (
              <button
                type="button"
                onClick={() => {
                  onSaveComponent();
                  onClose();
                }}
                className={itemCls}
              >
                <span>Save as Component…</span>
              </button>
            )}
            <div className="my-1 border-t border-zinc-500/15" />
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="w-full px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/12 flex items-center justify-between gap-3 transition"
            >
              <span className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </span>
              <kbd className="text-[10px] font-mono opacity-65">Del</kbd>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              onAddBookmark();
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <BookmarkPlus className="w-3.5 h-3.5 text-indigo-500" /> Save Camera Bookmark
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
