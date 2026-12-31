import React from 'react';
import { GitFork, Plus, Sparkles } from 'lucide-react';
import type { MindMapNodeElement } from '../../types/whiteboard';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

interface MindMapNodeCardProps {
  element: MindMapNodeElement;
  darkMode: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onStopEdit: () => void;
  onChangeText: (text: string) => void;
  onAddChild: () => void;
  onTidyTree: () => void;
}

export const MindMapNodeCard: React.FC<MindMapNodeCardProps> = ({
  element,
  darkMode,
  isEditing,
  onStartEdit,
  onStopEdit,
  onChangeText,
  onAddChild,
  onTidyTree,
}) => {
  const isRoot = element.level === 0;
  const isLeaf = element.level === 2;

  return (
    <div
      className={`relative w-full h-full flex items-center justify-between gap-2 px-3.5 transition-all border-2 ${
        isRoot
          ? 'text-white shadow-lg'
          : darkMode
          ? 'bg-zinc-900/95 text-zinc-100'
          : 'bg-white/95 text-zinc-900'
      }`}
      style={{
        borderRadius: element.cornerRadius ?? (isRoot ? 999 : isLeaf ? 12 : 16),
        borderColor: element.color,
        backgroundColor: isRoot ? element.color : undefined,
        borderStyle: element.borderStyle || 'solid',
      }}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {isRoot && <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-90" />}
        {isEditing ? (
          <AccessibleInput
            srOnlyLabel="Mind-map node text"
            autoFocus
            type="text"
            value={element.text}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Tab') {
                e.preventDefault();
                onStopEdit();
                onAddChild();
                return;
              }
              if (e.key === 'Enter' || e.key === 'Escape') {
                onStopEdit();
              }
            }}
            onBlur={onStopEdit}
            className="w-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] text-xs font-bold"
          />
        ) : (
          <span
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!element.locked) onStartEdit();
            }}
            className={`truncate font-semibold cursor-text ${
              isRoot ? 'text-[13px]' : isLeaf ? 'text-[11px]' : 'text-xs'
            }`}
          >
            {element.text || 'Mind Node'}
          </span>
        )}
      </div>

      <div
        className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <IconButton
          label="Add Child Branch (Tab)"
          onClick={(e) => {
            e.stopPropagation();
            onAddChild();
          }}
          className={`p-1 rounded-lg text-[10px] font-semibold transition ${
            isRoot
              ? 'bg-white/20 hover:bg-white/30 text-white'
              : 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-500'
          }`}
        >
          <Plus className="w-3 h-3" />
        </IconButton>
        {isRoot && (
          <IconButton
            label="Auto-Tidy Mind-Map Tree"
            onClick={(e) => {
              e.stopPropagation();
              onTidyTree();
            }}
            className="p-1 rounded-lg bg-white/20 hover:bg-white/30 text-white transition"
          >
            <GitFork className="w-3 h-3" />
          </IconButton>
        )}
      </div>
    </div>
  );
};
