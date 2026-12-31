import React, { useEffect, useMemo, useState } from 'react';
import { GitBranch, GitMerge, History, Pause, Play, X } from 'lucide-react';
import type {
  CanvasBranch,
  CanvasElement,
  TimelineKeyframe,
} from '../../types/whiteboard';
import { diffCanvasBranches } from '../../services/timeTravel';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput, AccessibleSelect } from '../ui/FormField';

interface TimelineScrubberBarProps {
  open: boolean;
  darkMode: boolean;
  keyframes: TimelineKeyframe[];
  activeFrameIndex: number;
  branches: CanvasBranch[];
  activeBranchId: string; // 'main' or branch.id
  mainHeadElements: CanvasElement[];
  onScrubFrame: (index: number) => void;
  onSelectBranch: (branchId: string) => void;
  onForkFromCurrent: (branchName: string) => void;
  onMergeActiveBranchIntoMain: () => void;
  onClose: () => void;
}

export const TimelineScrubberBar: React.FC<TimelineScrubberBarProps> = ({
  open,
  darkMode,
  keyframes,
  activeFrameIndex,
  branches,
  activeBranchId,
  mainHeadElements,
  onScrubFrame,
  onSelectBranch,
  onForkFromCurrent,
  onMergeActiveBranchIntoMain,
  onClose,
}) => {
  const [playing, setPlaying] = useState(false);
  const [forkName, setForkName] = useState('');
  const [showForkInput, setShowForkInput] = useState(false);

  const safeMax = Math.max(0, keyframes.length - 1);
  const clampedIdx = Math.min(safeMax, Math.max(0, activeFrameIndex));
  const currentKeyframe = keyframes[clampedIdx];

  useEffect(() => {
    if (!playing || keyframes.length <= 1) return;
    const timer = window.setInterval(() => {
      onScrubFrame(clampedIdx >= safeMax ? 0 : clampedIdx + 1);
    }, 280);
    return () => window.clearInterval(timer);
  }, [playing, clampedIdx, safeMax, keyframes.length, onScrubFrame]);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) || null,
    [branches, activeBranchId]
  );

  const diffSummary = useMemo(() => {
    if (!activeBranch) return null;
    return diffCanvasBranches(mainHeadElements, activeBranch.headElements);
  }, [activeBranch, mainHeadElements]);

  if (!open) return null;

  return (
    <div
      role="region"
      aria-label="Time-Travel Replay Scrubber"
      data-chrome-occluder="bottom"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,840px)] px-4 py-2.5 rounded-2xl border shadow-2xl backdrop-blur-xl flex flex-wrap items-center gap-3 ${
        darkMode
          ? 'bg-zinc-950/92 border-zinc-800 text-zinc-100'
          : 'bg-white/92 border-zinc-200 text-zinc-900'
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-500">
        <History className="w-4 h-4" />
        <span>Time-Travel</span>
      </div>

      {/* Play / Pause */}
      <button
        onClick={() => setPlaying((p) => !p)}
        disabled={keyframes.length <= 1}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition"
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        {playing ? 'Pause' : 'Replay'}
      </button>

      {/* Range Slider */}
      <div className="flex-1 min-w-[180px] flex items-center gap-2.5">
        <AccessibleInput
          srOnlyLabel="Timeline keyframe scrubber"
          type="range"
          min={0}
          max={safeMax}
          value={clampedIdx}
          onChange={(e) => {
            setPlaying(false);
            onScrubFrame(Number(e.target.value));
          }}
          className="flex-1 accent-indigo-600 cursor-pointer"
        />
        <span className="text-[11px] font-mono opacity-75 whitespace-nowrap">
          {keyframes.length === 0 ? '0/0' : `${clampedIdx + 1}/${keyframes.length}`}
        </span>
      </div>

      {currentKeyframe && (
        <span className="text-[11px] opacity-65 max-w-[140px] truncate hidden sm:inline">
          {currentKeyframe.label}
        </span>
      )}

      {/* Branch Selector */}
      <div className="flex items-center gap-1.5">
        <GitBranch className="w-3.5 h-3.5 text-fuchsia-500" aria-hidden="true" />
        <AccessibleSelect
          srOnlyLabel="Active canvas branch"
          value={activeBranchId}
          onChange={(e) => onSelectBranch(e.target.value)}
          className={`px-2 py-1 rounded-lg text-xs font-semibold border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
            darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-zinc-100 border-zinc-200'
          }`}
        >
          <option value="main">main</option>
          {branches.map((br) => (
            <option key={br.id} value={br.id}>
              {br.name}
            </option>
          ))}
        </AccessibleSelect>

        {showForkInput ? (
          <div className="flex items-center gap-1">
            <AccessibleInput
              srOnlyLabel="New fork branch name"
              type="text"
              value={forkName}
              onChange={(e) => setForkName(e.target.value)}
              placeholder="Branch name…"
              className={`w-28 px-2 py-1 text-xs rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
            <button
              onClick={() => {
                onForkFromCurrent(forkName.trim() || `Option ${branches.length + 1}`);
                setForkName('');
                setShowForkInput(false);
              }}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-fuchsia-600 text-white hover:bg-fuchsia-500"
            >
              Create
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowForkInput(true)}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-fuchsia-500/15 text-fuchsia-500 hover:bg-fuchsia-500/25 transition"
          >
            Fork Branch
          </button>
        )}

        {activeBranch && diffSummary && (
          <>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-zinc-500/15">
              +{diffSummary.addedIds.length} / ~{diffSummary.modifiedIds.length} / -
              {diffSummary.removedIds.length}
            </span>
            <button
              onClick={onMergeActiveBranchIntoMain}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition"
            >
              <GitMerge className="w-3 h-3" />
              Merge into Main
            </button>
          </>
        )}
      </div>

      <IconButton
        label="Hide Time-Travel Bar"
        onClick={onClose}
        className="p-1 rounded-lg opacity-60 hover:opacity-100 hover:bg-zinc-500/15"
      >
        <X className="w-3.5 h-3.5" />
      </IconButton>
    </div>
  );
};
