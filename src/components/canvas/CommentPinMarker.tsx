import React, { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, Mic, Send, Square } from 'lucide-react';
import type { CommentPinElement } from '../../types/whiteboard';
import {
  appendCommentReply,
  extractMentions,
  togglePinReaction,
  togglePinResolved,
} from '../../services/commentThreads';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

interface CommentPinMarkerProps {
  element: CommentPinElement;
  darkMode: boolean;
  currentAuthor: string;
  currentColor: string;
  onUpdate: (next: CommentPinElement) => void;
}

const EMOJI_STAMPS = ['👍', '🔥', '💡', '✅', '❓'];

export const CommentPinMarker: React.FC<CommentPinMarkerProps> = ({
  element,
  darkMode,
  currentAuthor,
  currentColor,
  onUpdate,
}) => {
  const [expanded, setExpanded] = useState(element.thread[0]?.text === 'New comment…');
  const [replyText, setReplyText] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        try {
          recorderRef.current.stop();
        } catch {}
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleSendReply = (audioDataUrl?: string) => {
    if (!replyText.trim() && !audioDataUrl) return;
    const text = replyText.trim() || (audioDataUrl ? 'Voice note attached' : '');
    const isInitialPlaceholder =
      element.thread.length === 1 && element.thread[0]?.text === 'New comment…';
    const next: CommentPinElement = isInitialPlaceholder
      ? {
          ...element,
          updatedAt: Date.now(),
          thread: [
            {
              id: element.thread[0].id,
              author: currentAuthor,
              color: currentColor,
              text,
              mentions: extractMentions(text),
              audioDataUrl,
              createdAt: Date.now(),
            },
          ],
        }
      : appendCommentReply(element, {
          author: currentAuthor,
          color: currentColor,
          text,
          audioDataUrl,
        });
    onUpdate(next);
    setReplyText('');
  };

  const toggleVoiceNote = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (streamRef.current === stream) streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            handleSendReply(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setTimeout(() => {
        if (rec.state === 'recording') {
          rec.stop();
          setRecording(false);
        }
      }, 15000);
    } catch {
      setRecording(false);
    }
  };

  const reactionEntries = Object.entries(element.reactions).filter(([, c]) => c > 0);

  return (
    <div className="relative select-none">
      {/* Pin Marker Button */}
      <IconButton
        label={
          element.resolved
            ? 'Open resolved review thread'
            : `Open async review thread (${element.thread.length} comment${element.thread.length === 1 ? '' : 's'})`
        }
        tooltip="Open Async Review Thread"
        expanded={expanded}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((v) => !v);
        }}
        className={`w-9 h-9 rounded-full rounded-bl-xs border-2 border-white shadow-lg flex items-center justify-center text-white text-xs font-bold transition hover:scale-105 ${
          element.resolved ? 'opacity-65' : ''
        }`}
        style={{ backgroundColor: element.resolved ? '#10b981' : element.color }}
      >
        {element.resolved ? (
          <Check className="w-4 h-4" />
        ) : (
          <span>{element.thread.length}</span>
        )}
      </IconButton>

      {/* Reaction Summary Pills */}
      {reactionEntries.length > 0 && !expanded && (
        <div className="absolute -bottom-5 left-0 flex items-center gap-0.5">
          {reactionEntries.map(([emoji, count]) => (
            <span
              key={emoji}
              className="px-1.5 py-0.5 rounded-full text-[10px] bg-zinc-900/85 text-white shadow"
            >
              {emoji} {count}
            </span>
          ))}
        </div>
      )}

      {/* Floating Thread Popover */}
      {expanded && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute left-11 top-0 z-50 w-72 rounded-2xl border shadow-2xl p-3 space-y-2.5 ${
            darkMode
              ? 'bg-zinc-950/95 border-zinc-800 text-zinc-100'
              : 'bg-white/95 border-zinc-200 text-zinc-900'
          }`}
        >
          <div className="flex items-center justify-between border-b border-zinc-500/15 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <MessageCircle className="w-3.5 h-3.5 text-pink-500" />
              <span>Review Thread ({element.thread.length})</span>
            </div>
            <button
              type="button"
              onClick={() => onUpdate(togglePinResolved(element))}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition ${
                element.resolved
                  ? 'bg-emerald-500/20 text-emerald-500'
                  : 'bg-zinc-500/15 hover:bg-emerald-500/20 hover:text-emerald-500'
              }`}
            >
              {element.resolved ? 'Resolved ✓' : 'Resolve'}
            </button>
          </div>

          {/* Replies */}
          <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
            {element.thread.map((reply) => (
              <div
                key={reply.id}
                className={`p-2 rounded-xl text-xs space-y-1 ${
                  darkMode ? 'bg-zinc-900' : 'bg-zinc-100/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px]" style={{ color: reply.color }}>
                    {reply.author}
                  </span>
                  {reply.mentions.length > 0 && (
                    <div className="flex items-center gap-1">
                      {reply.mentions.map((m) => (
                        <span
                          key={m}
                          className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-indigo-500/15 text-indigo-500"
                        >
                          @{m}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-[11px] leading-snug">{reply.text}</p>
                {reply.audioDataUrl && (
                  <audio
                    controls
                    src={reply.audioDataUrl}
                    className="w-full h-7 mt-1"
                  />
                )}
              </div>
            ))}
          </div>

          {/* 1-Click Emoji Stamps */}
          <div className="flex items-center gap-1 pt-0.5">
            {EMOJI_STAMPS.map((emoji) => {
              const active = Boolean(element.reactions[emoji]);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onUpdate(togglePinReaction(element, emoji))}
                  className={`px-2 py-0.5 rounded-lg text-xs border transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/15'
                      : 'border-transparent bg-zinc-500/10 hover:bg-zinc-500/20'
                  }`}
                >
                  {emoji} {element.reactions[emoji] || ''}
                </button>
              );
            })}
          </div>

          {/* Reply Input + Voice Note */}
          <div className="flex items-center gap-1.5">
            <AccessibleInput
              srOnlyLabel="Reply to review thread"
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Reply or @mention…"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendReply();
              }}
              className={`flex-1 px-2.5 py-1.5 rounded-xl text-xs border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
            <IconButton
              label={recording ? 'Stop recording voice note' : 'Record 15s Voice Note'}
              tooltip="Record 15s Voice Note"
              pressed={recording}
              onClick={toggleVoiceNote}
              className={`p-1.5 rounded-xl border transition ${
                recording
                  ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                  : 'border-zinc-500/20 hover:bg-zinc-500/15'
              }`}
            >
              {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </IconButton>
            <IconButton
              label="Send Reply"
              onClick={() => handleSendReply()}
              className="p-1.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500"
            >
              <Send className="w-3.5 h-3.5" />
            </IconButton>
          </div>
        </div>
      )}
    </div>
  );
};
