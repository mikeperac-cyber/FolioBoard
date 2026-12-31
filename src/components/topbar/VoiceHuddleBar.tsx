import React, { useRef, useState } from 'react';
import { Headphones, Mic, MicOff, PhoneOff, Send, Sparkles } from 'lucide-react';
import { startPushToTalkRecognition } from '../../services/voiceAndHuddle';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

interface VoiceHuddleBarProps {
  darkMode: boolean;
  inHuddle: boolean;
  muted: boolean;
  huddlePeerCount: number;
  onVoiceTranscript: (transcript: string) => void;
  onJoinHuddle: () => void;
  onLeaveHuddle: () => void;
  onToggleMute: () => void;
}

export const VoiceHuddleBar: React.FC<VoiceHuddleBarProps> = ({
  darkMode,
  inHuddle,
  muted,
  huddlePeerCount,
  onVoiceTranscript,
  onJoinHuddle,
  onLeaveHuddle,
  onToggleMute,
}) => {
  const [listening, setListening] = useState(false);
  const [showPromptPopover, setShowPromptPopover] = useState(false);
  const [manualText, setManualText] = useState('');
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const handleToggleSpeakToDraw = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const session = startPushToTalkRecognition(
      (transcript) => {
        setListening(false);
        onVoiceTranscript(transcript);
      },
      () => {
        setListening(false);
        setShowPromptPopover(true);
      }
    );

    if (session) {
      recognitionRef.current = session;
      setListening(true);
    } else {
      setShowPromptPopover((v) => !v);
    }
  };

  return (
    <div className="relative flex items-center gap-1.5">
      {/* Speak-to-Draw Push-to-Talk */}
      <IconButton
        onClick={handleToggleSpeakToDraw}
        label={listening ? 'Stop listening for voice command' : 'Speak to Draw'}
        tooltip="Speak to Draw — dictate visuals, charts, or tool switches"
        pressed={listening}
        expanded={showPromptPopover}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
          listening
            ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
            : darkMode
            ? 'bg-zinc-900/90 border-zinc-800 hover:border-indigo-500/60 text-zinc-200'
            : 'bg-white/90 border-zinc-200 hover:border-indigo-400 text-zinc-800'
        }`}
      >
        <Mic className="w-3.5 h-3.5 text-indigo-500" />
        <span className="hidden xl:inline">{listening ? 'Listening…' : 'Speak'}</span>
      </IconButton>

      {/* Live Room Audio Huddle */}
      {!inHuddle ? (
        <IconButton
          onClick={onJoinHuddle}
          label="Join Live Room Audio Huddle"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
            darkMode
              ? 'bg-zinc-900/90 border-zinc-800 hover:border-emerald-500/60 text-zinc-200'
              : 'bg-white/90 border-zinc-200 hover:border-emerald-400 text-zinc-800'
          }`}
        >
          <Headphones className="w-3.5 h-3.5 text-emerald-500" />
          <span className="hidden xl:inline">Huddle</span>
          {huddlePeerCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-500">
              {huddlePeerCount}
            </span>
          )}
        </IconButton>
      ) : (
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 text-xs font-semibold">
          <IconButton
            onClick={onToggleMute}
            label={muted ? 'Unmute Mic' : 'Mute Mic'}
            pressed={muted}
            className="p-1 rounded-lg hover:bg-emerald-500/20"
          >
            {muted ? <MicOff className="w-3.5 h-3.5 text-rose-500" /> : <Mic className="w-3.5 h-3.5" />}
          </IconButton>
          <span className="text-[11px] font-bold">{Math.max(1, huddlePeerCount)} live</span>
          <IconButton
            onClick={onLeaveHuddle}
            label="Leave Audio Huddle"
            className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/20"
          >
            <PhoneOff className="w-3.5 h-3.5" />
          </IconButton>
        </div>
      )}

      {/* Fallback / Quick Voice Command Input Popover */}
      {showPromptPopover && (
        <div
          className={`absolute top-11 right-0 z-50 w-72 p-3 rounded-2xl border shadow-2xl space-y-2 ${
            darkMode
              ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
              : 'bg-white border-zinc-200 text-zinc-900'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-indigo-500">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Speak-to-Draw Command
            </span>
            <IconButton
              label="Close Speak-to-Draw Command"
              onClick={() => setShowPromptPopover(false)}
              className="opacity-60 hover:opacity-100"
            >
              ✕
            </IconButton>
          </div>
          <div className="flex items-center gap-1.5">
            <AccessibleInput
              autoFocus
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="e.g. Draw a funnel chart for signup"
              srOnlyLabel="Speak-to-Draw command"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && manualText.trim()) {
                  onVoiceTranscript(manualText.trim());
                  setManualText('');
                  setShowPromptPopover(false);
                }
              }}
              className={`flex-1 px-2.5 py-1.5 rounded-xl text-xs border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
              }`}
            />
            <IconButton
              label="Run voice command"
              onClick={() => {
                if (!manualText.trim()) return;
                onVoiceTranscript(manualText.trim());
                setManualText('');
                setShowPromptPopover(false);
              }}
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
