import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  FilePlus2,
  NotebookPen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { useTwoStepConfirm } from '../../hooks/useTwoStepConfirm';

interface PersonalTask {
  id: string;
  text: string;
  done: boolean;
}

interface PersonalNotesDrawerProps {
  open: boolean;
  darkMode: boolean;
  focusDurationSec: number;
  focusRemainingSec: number;
  focusRunning: boolean;
  onSelectFocusPreset: (sec: number) => void;
  onToggleFocusRunning: () => void;
  onResetFocusTimer: () => void;
  onDropNoteToCanvas: (text: string) => void;
  onNewBlankBoard: () => void;
  onClose: () => void;
}

const NOTES_STORAGE_KEY = 'atelier_personal_notes_v1';

interface PersistedPersonalData {
  scratchpad: string;
  tasks: PersonalTask[];
}

function loadPersonalData(): PersistedPersonalData {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        scratchpad: typeof parsed?.scratchpad === 'string' ? parsed.scratchpad : '',
        tasks: Array.isArray(parsed?.tasks) ? parsed.tasks : [],
      };
    }
  } catch {}
  return {
    scratchpad: '',
    tasks: [
      { id: 't-1', text: 'Sketch initial layout ideas', done: false },
      { id: 't-2', text: 'Connect key flows & review', done: false },
    ],
  };
}

export function formatFocusCountdown(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PersonalNotesDrawer: React.FC<PersonalNotesDrawerProps> = React.memo(
  ({
    open,
    darkMode,
    focusDurationSec,
    focusRemainingSec,
    focusRunning,
    onSelectFocusPreset,
    onToggleFocusRunning,
    onResetFocusTimer,
    onDropNoteToCanvas,
    onNewBlankBoard,
    onClose,
  }) => {
    const [data, setData] = useState<PersistedPersonalData>(loadPersonalData);
    const [taskDraft, setTaskDraft] = useState('');
    const dataRef = useRef(data);
    dataRef.current = data;
    const taskConfirm = useTwoStepConfirm();

    useEffect(() => {
      if (!open) {
        taskConfirm.reset();
      }
    }, [open, taskConfirm.reset]);

    useEffect(() => {
      const timer = window.setTimeout(() => {
        try {
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(dataRef.current));
        } catch {}
      }, 300);
      return () => window.clearTimeout(timer);
    }, [data]);

    useEffect(() => {
      return () => {
        try {
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(dataRef.current));
        } catch {}
      };
    }, []);

    const cardCls = darkMode
      ? 'bg-zinc-800/65 border-zinc-700/80 text-zinc-100'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900';

    return (
      <AccessibleDialog
        open={open}
        onClose={onClose}
        variant="floating"
        modal={false}
        as="aside"
        chromeOccluder="right"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 24 }}
        transition={{ duration: 0.16 }}
        className={`fixed top-20 right-4 z-30 w-72 max-h-[calc(100vh-140px)] flex flex-col rounded-2xl border backdrop-blur-md shadow-xl overflow-hidden ${
          darkMode
            ? 'bg-zinc-900/94 border-zinc-800 text-zinc-100'
            : 'bg-white/95 border-zinc-200 text-zinc-900'
        }`}
      >
        {({ titleId }) => (
          <>
            <div className="px-3.5 py-2.5 border-b border-zinc-500/15 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <NotebookPen className="w-3.5 h-3.5 text-indigo-500" />
                <h2 id={titleId}>Personal Workspace</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Personal Workspace"
                className="p-1 rounded-lg hover:bg-zinc-500/15 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Personal workspace notes and tasks"
              className="flex-1 overflow-y-auto drawer-scroll-region p-3 space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            >
          {/* Quick Blank Board */}
          <button
            type="button"
            onClick={onNewBlankBoard}
            className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New Blank Board</span>
          </button>

          {/* Solo Focus Timer */}
          <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5 text-amber-500" />
                Focus Timer
              </span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {formatFocusCountdown(focusRemainingSec)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {[
                { label: '25m', sec: 1500 },
                { label: '15m', sec: 900 },
                { label: '5m', sec: 300 },
              ].map((p) => (
                <button
                  key={p.sec}
                  type="button"
                  onClick={() => onSelectFocusPreset(p.sec)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-mono font-semibold border transition ${
                    focusDurationSec === p.sec
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-zinc-500/20 opacity-75 hover:opacity-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleFocusRunning}
                className="flex-1 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-bold flex items-center justify-center gap-1 transition"
              >
                {focusRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{focusRunning ? 'Pause' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={onResetFocusTimer}
                title="Reset timer"
                className="p-1.5 rounded-xl border border-zinc-500/25 hover:bg-zinc-500/15 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Personal Scratchpad */}
          <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold">Scratchpad</span>
              <button
                type="button"
                onClick={() => {
                  const text = data.scratchpad.trim();
                  if (!text) return;
                  onDropNoteToCanvas(text);
                }}
                disabled={!data.scratchpad.trim()}
                className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-500 hover:bg-indigo-500/25 disabled:opacity-40 text-[10px] font-semibold flex items-center gap-1 transition"
              >
                <StickyNote className="w-3 h-3" />
                <span>Drop to Canvas</span>
              </button>
            </div>
            <textarea
              rows={4}
              value={data.scratchpad}
              onChange={(e) =>
                setData((prev) => ({ ...prev, scratchpad: e.target.value }))
              }
              placeholder="Jot down private thoughts, outline steps, or paste rough notes..."
              className="w-full bg-transparent resize-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] text-xs leading-relaxed"
            />
          </div>

          {/* Solo Task Checklist */}
          <div className={`p-3 rounded-2xl border space-y-2 ${cardCls}`}>
            <div className="text-[11px] font-semibold flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
              <span>Session Checklist</span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = taskDraft.trim();
                if (!text) return;
                setData((prev) => ({
                  ...prev,
                  tasks: [
                    ...prev.tasks,
                    { id: `t-${Date.now()}`, text, done: false },
                  ],
                }));
                setTaskDraft('');
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={taskDraft}
                onChange={(e) => setTaskDraft(e.target.value)}
                placeholder="Add task..."
                className={`flex-1 px-2 py-1 rounded-lg border text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                  darkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-zinc-200'
                }`}
              />
              <button
                type="submit"
                aria-label="Add task"
                className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500"
              >
                <Plus className="w-3 h-3" />
              </button>
            </form>

            <div
              tabIndex={0}
              role="region"
              aria-label="Personal task checklist"
              className="space-y-1 max-h-36 overflow-y-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
            >
              {data.tasks.map((task) => {
                const armed = taskConfirm.isArmed(task.id);
                const deleteBtnProps = taskConfirm.getButtonProps(task.id, {
                  idleLabel: `Delete task ${task.text}`,
                  armedLabel: `Confirm delete task ${task.text}`,
                  onConfirm: () =>
                    setData((prev) => ({
                      ...prev,
                      tasks: prev.tasks.filter((t) => t.id !== task.id),
                    })),
                });
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-1.5 text-[11px] py-0.5"
                  >
                    <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() =>
                          setData((prev) => ({
                            ...prev,
                            tasks: prev.tasks.map((t) =>
                              t.id === task.id ? { ...t, done: !t.done } : t
                            ),
                          }))
                        }
                        className="accent-indigo-600 shrink-0"
                      />
                      <span
                        className={`truncate ${task.done ? 'line-through opacity-50' : ''}`}
                      >
                        {task.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      {...deleteBtnProps}
                      className={`rounded text-[10px] font-semibold flex items-center gap-1 shrink-0 transition ${
                        armed
                          ? 'px-1.5 py-0.5 bg-rose-600 text-white hover:bg-rose-500'
                          : 'p-0.5 text-zinc-400 hover:text-rose-500'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      {armed && <span>Confirm?</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
          </>
        )}
      </AccessibleDialog>
    );
  }
);
