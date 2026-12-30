import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Eye, EyeOff, Globe } from 'lucide-react';
import { FormFieldError } from '../common/FormFieldError';
import type { EmbedCardElement } from '../../types/whiteboard';
import { sanitizeEmbedUrl } from '../../services/embedAndCodeEngine';
import { AccessibleInput, AccessibleTextarea } from '../ui/FormField';

interface EmbedCardProps {
  element: EmbedCardElement;
  darkMode: boolean;
  onChange: (patch: Partial<EmbedCardElement>) => void;
}

export const EmbedCard: React.FC<EmbedCardProps> = ({
  element,
  darkMode,
  onChange,
}) => {
  const [urlDraft, setUrlDraft] = useState(element.url);
  useEffect(() => {
    setUrlDraft(element.url);
  }, [element.url]);
  const sanitized = useMemo(() => sanitizeEmbedUrl(element.url), [element.url]);
  const isInvalidUrl = sanitized.provider === 'invalid';
  const urlErrorId = `embed-url-error-${element.id}`;

  return (
    <div
      className={`w-full h-full flex flex-col overflow-hidden border ${
        darkMode
          ? 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
          : 'bg-white border-zinc-200 text-zinc-900'
      }`}
      style={{
        borderRadius: element.cornerRadius ?? 16,
        borderStyle: element.borderStyle || 'solid',
        borderTopColor: element.color,
        borderTopWidth: 3,
      }}
    >
      {/* Top Bar (draggable handle area) */}
      <div className="px-3 py-2 border-b border-zinc-500/15 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: element.color }} aria-hidden="true" />
          <AccessibleInput
            srOnlyLabel="Embed title"
            type="text"
            disabled={Boolean(element.locked)}
            value={element.title}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onChange({ title: e.target.value })}
            className="bg-transparent text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] truncate w-full"
          />
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {sanitized.embedUrl && (
            <button
              type="button"
              disabled={Boolean(element.locked)}
              title={element.showIframe ? 'Hide embedded player' : 'Load interactive embed'}
              onClick={() => onChange({ showIframe: !element.showIframe })}
              className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-500/15 text-indigo-500 hover:bg-indigo-500/25 disabled:opacity-40 flex items-center gap-1"
            >
              {element.showIframe ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{element.showIframe ? 'Card' : 'Embed'}</span>
            </button>
          )}
          {sanitized.safeUrl && (
            <a
              href={sanitized.safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open external HTTPS link"
              className="p-1 rounded-md hover:bg-zinc-500/15 transition"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* URL Input */}
      <div className="px-3 py-1.5 border-b border-zinc-500/10 flex items-center gap-1.5">
        <AccessibleInput
          srOnlyLabel="Embed URL"
          type="url"
          disabled={Boolean(element.locked)}
          value={urlDraft}
          aria-invalid={isInvalidUrl ? true : undefined}
          aria-describedby={isInvalidUrl ? urlErrorId : undefined}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => setUrlDraft(e.target.value)}
          onBlur={() => {
            const trimmed = urlDraft.trim();
            if (trimmed === element.url) return;
            const next = sanitizeEmbedUrl(trimmed);
            onChange({
              url: trimmed,
              title:
                element.title === 'Web Reference' && next.titleGuess
                  ? next.titleGuess
                  : element.title,
            });
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              const trimmed = urlDraft.trim();
              if (trimmed === element.url) return;
              const next = sanitizeEmbedUrl(trimmed);
              onChange({
                url: trimmed,
                title:
                  element.title === 'Web Reference' && next.titleGuess
                    ? next.titleGuess
                    : element.title,
              });
            }
          }}
          placeholder="https://figma.com/... or https://youtube.com/..."
          className={`w-full text-[10px] font-mono px-2 py-1 rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
            isInvalidUrl
              ? 'border-rose-500 bg-rose-500/5 text-rose-500'
              : darkMode
              ? 'bg-zinc-800 border-zinc-700 text-zinc-200'
              : 'bg-zinc-50 border-zinc-200 text-zinc-700'
          }`}
        />
      </div>

      {/* Body */}
      <div className="flex-1 overflow-hidden p-2.5 flex flex-col justify-between">
        {isInvalidUrl ? (
          <FormFieldError
            id={urlErrorId}
            variant="banner"
            className="text-[11px] p-2"
            message="Enter a valid public HTTPS URL (YouTube, Figma, Loom, CodePen, or web link)."
          />
        ) : element.showIframe && sanitized.embedUrl ? (
          <iframe
            src={sanitized.embedUrl}
            title={element.title}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-xl border border-zinc-500/20 bg-black/5"
          />
        ) : (
          <div className="flex flex-col justify-between h-full gap-1.5">
            <div className="flex items-center gap-1.5">
              <span
                className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase text-white"
                style={{ backgroundColor: element.color }}
              >
                {sanitized.provider}
              </span>
              <span className="text-[11px] font-mono opacity-65 truncate">
                {sanitized.domain}
              </span>
            </div>
            <AccessibleTextarea
              srOnlyLabel="Embed research notes"
              disabled={Boolean(element.locked)}
              value={element.notes || ''}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => onChange({ notes: e.target.value })}
              placeholder="Add research notes or design takeaway…"
              className="w-full flex-1 bg-transparent resize-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--studio-focus-ring)] text-[11px] leading-snug opacity-85"
            />
          </div>
        )}
      </div>
    </div>
  );
};
