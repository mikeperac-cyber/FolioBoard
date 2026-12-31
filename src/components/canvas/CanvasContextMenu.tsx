import React from 'react';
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
import {
  AccessibleMenu,
  AccessibleMenuItem,
  AccessibleMenuSeparator,
} from '../ui/AccessibleMenu';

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
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const estHeight = selectedCount > 0 ? 340 : 52;
  const left = Math.max(12, Math.min(vw - 224, screenX));
  const top = Math.max(12, Math.min(vh - estHeight, screenY));

  const itemCls = `w-full px-3 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between gap-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
    darkMode
      ? 'hover:bg-zinc-800 focus-visible:bg-zinc-800 text-zinc-200'
      : 'hover:bg-zinc-100 focus-visible:bg-zinc-100 text-zinc-800'
  }`;

  return (
    <AccessibleMenu
      open={open}
      onClose={onClose}
      ariaLabel="Canvas actions"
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
              <AccessibleMenuItem
                onClick={() => {
                  onStartConnect();
                  onClose();
                }}
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Link2 className="w-3.5 h-3.5 text-indigo-500" /> Connect to element…
                </span>
              </AccessibleMenuItem>
              <AccessibleMenuSeparator />
            </>
          )}
          <AccessibleMenuItem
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
          </AccessibleMenuItem>
          <AccessibleMenuItem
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
          </AccessibleMenuItem>
          {hasCopiedStyle && (
            <AccessibleMenuItem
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
            </AccessibleMenuItem>
          )}
          <AccessibleMenuSeparator />
          {selectedCount >= 2 && (
            <AccessibleMenuItem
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
            </AccessibleMenuItem>
          )}
          {hasGroup && (
            <AccessibleMenuItem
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
            </AccessibleMenuItem>
          )}
          <AccessibleMenuItem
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
          </AccessibleMenuItem>
          <AccessibleMenuItem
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
          </AccessibleMenuItem>
          <AccessibleMenuItem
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
          </AccessibleMenuItem>
          <AccessibleMenuSeparator />
          {onSelectSameColor && (
            <AccessibleMenuItem
              onClick={() => {
                onSelectSameColor();
                onClose();
              }}
              className={itemCls}
            >
              <span>Select Same Color</span>
            </AccessibleMenuItem>
          )}
          {onSelectSameType && (
            <AccessibleMenuItem
              onClick={() => {
                onSelectSameType();
                onClose();
              }}
              className={itemCls}
            >
              <span>Select Same Type</span>
            </AccessibleMenuItem>
          )}
          {onSaveComponent && (
            <AccessibleMenuItem
              onClick={() => {
                onSaveComponent();
                onClose();
              }}
              className={itemCls}
            >
              <span>Save as Component…</span>
            </AccessibleMenuItem>
          )}
          <AccessibleMenuSeparator />
          <AccessibleMenuItem
            onClick={() => {
              onDelete();
              onClose();
            }}
            className="w-full px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/12 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:bg-rose-500/12 flex items-center justify-between gap-3 transition"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </span>
            <kbd className="text-[10px] font-mono opacity-65">Del</kbd>
          </AccessibleMenuItem>
        </>
      ) : (
        <AccessibleMenuItem
          onClick={() => {
            onAddBookmark();
            onClose();
          }}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <BookmarkPlus className="w-3.5 h-3.5 text-indigo-500" /> Save Camera Bookmark
          </span>
        </AccessibleMenuItem>
      )}
    </AccessibleMenu>
  );
};
