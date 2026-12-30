import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Code2, Copy, Moon, Sun } from 'lucide-react';
import type { CodeBlockElement, CodeLanguage } from '../../types/whiteboard';
import { tokenizeCodeLines } from '../../services/embedAndCodeEngine';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput, AccessibleSelect, AccessibleTextarea } from '../ui/FormField';

interface CodeBlockCardProps {
  element: CodeBlockElement;
  darkMode: boolean;
  onChange: (patch: Partial<CodeBlockElement>) => void;
}

const LANGUAGES: CodeLanguage[] = ['typescript', 'python', 'html', 'sql', 'json', 'mermaid'];

export const CodeBlockCard: React.FC<CodeBlockCardProps> = ({
  element,
  darkMode,
  onChange,
}) => {
  const [editingCode, setEditingCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const isCodeDark = (element.theme ?? (darkMode ? 'dark' : 'light')) === 'dark';

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const tokenized = useMemo(
    () => tokenizeCodeLines(element.code, element.language),
    [element.code, element.language]
  );

  const copyCode = () => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(element.code)
      .then(() => {
        setCopied(true);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 1400);
      })
      .catch(() => {});
  };

  return (
    <div
      className={`w-full h-full flex flex-col overflow-hidden border transition-colors ${
        isCodeDark
          ? 'bg-[#0f172a] border-slate-700/90 text-slate-100'
          : 'bg-white border-zinc-200 text-zinc-900'
      }`}
      style={{
        borderRadius: element.cornerRadius ?? 16,
        borderStyle: element.borderStyle || 'solid',
        borderTopColor: element.color,
        borderTopWidth: 3,
      }}
    >
      {/* Header (draggable by empty area; interactive controls stop propagation) */}
      <div
        className={`px-3 py-2 flex items-center justify-between gap-2 border-b ${
          isCodeDark ? 'bg-slate-900/80 border-slate-800' : 'bg-zinc-50 border-zinc-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Code2 className="w-3.5 h-3.5 shrink-0" style={{ color: element.color }} aria-hidden="true" />
          <AccessibleInput
            srOnlyLabel="Code snippet title"
            type="text"
            disabled={Boolean(element.locked)}
            value={element.title}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onChange({ title: e.target.value })}
            className="bg-transparent text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] truncate w-28"
          />
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <AccessibleSelect
            srOnlyLabel="Code language"
            disabled={Boolean(element.locked)}
            value={element.language}
            onChange={(e) => onChange({ language: e.target.value as CodeLanguage })}
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
              isCodeDark
                ? 'bg-slate-800 border-slate-700 text-slate-200'
                : 'bg-white border-zinc-200 text-zinc-700'
            }`}
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </AccessibleSelect>

          <IconButton
            label="Toggle code block theme"
            pressed={isCodeDark}
            disabled={Boolean(element.locked)}
            onClick={() => onChange({ theme: isCodeDark ? 'light' : 'dark' })}
            className="p-1 rounded-md hover:bg-zinc-500/20 disabled:opacity-40 transition"
          >
            {isCodeDark ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
          </IconButton>

          <IconButton
            label={copied ? 'Code copied' : 'Copy code'}
            tooltip="Copy code"
            onClick={copyCode}
            className="p-1 rounded-md hover:bg-zinc-500/20 transition"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          </IconButton>
        </div>
      </div>

      {/* Body */}
      <div
        onPointerDown={(e) => {
          if (editingCode) e.stopPropagation();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!element.locked) setEditingCode(true);
        }}
        className="flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed"
      >
        {editingCode ? (
          <AccessibleTextarea
            srOnlyLabel="Code snippet source"
            autoFocus
            value={element.code}
            onChange={(e) => onChange({ code: e.target.value })}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') {
                setEditingCode(false);
                return;
              }
              if (e.key === 'Tab') {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const nextCode =
                  element.code.slice(0, start) + '  ' + element.code.slice(end);
                onChange({ code: nextCode });
                requestAnimationFrame(() => {
                  el.selectionStart = el.selectionEnd = start + 2;
                });
              }
            }}
            onBlur={() => setEditingCode(false)}
            spellCheck={false}
            className="w-full h-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] resize-none font-mono text-[11px] leading-relaxed"
          />
        ) : (
          <div className="space-y-0.5 cursor-text" title="Double-click to edit code">
            {tokenized.map((spans, lineIdx) => (
              <div key={lineIdx} className="flex gap-3">
                <span className="select-none opacity-35 w-5 text-right shrink-0">
                  {lineIdx + 1}
                </span>
                <span className="whitespace-pre-wrap break-all">
                  {spans.map((sp, sIdx) => {
                    const cls =
                      sp.type === 'keyword'
                        ? isCodeDark
                          ? 'text-violet-400 font-semibold'
                          : 'text-indigo-600 font-semibold'
                        : sp.type === 'string'
                        ? isCodeDark
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                        : sp.type === 'comment'
                        ? 'opacity-50 italic'
                        : sp.type === 'number'
                        ? isCodeDark
                          ? 'text-amber-300'
                          : 'text-amber-700'
                        : '';
                    return (
                      <span key={sIdx} className={cls}>
                        {sp.text}
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
