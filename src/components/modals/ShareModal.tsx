import React, { useId, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Share2,
  Users,
  X,
} from 'lucide-react';
import type { RemotePeer, UserProfile } from '../../types/whiteboard';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput, FieldLabel } from '../ui/FormField';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  roomId: string;
  onSwitchRoom: (newRoomId: string) => void;
  connectionStatus: 'connected' | 'local-tab-sync' | 'connecting';
  profile: UserProfile;
  peers: RemotePeer[];
  simulatePeer: boolean;
  onToggleSimulatePeer: () => void;
  darkMode: boolean;
  reducedMotion: boolean;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onClose,
  roomId,
  onSwitchRoom,
  connectionStatus,
  profile,
  peers,
  simulatePeer,
  onToggleSimulatePeer,
  darkMode,
  reducedMotion,
}) => {
  const [copied, setCopied] = useState(false);
  const [customRoom, setCustomRoom] = useState(roomId);
  const inviteLinkId = useId();
  const inviteLabelId = useId();
  const roomCodeId = useId();
  const roomLabelId = useId();

  const shareUrl = (() => {
    if (typeof window === 'undefined') return `http://localhost:5173/?room=${roomId}`;
    const u = new URL(window.location.href);
    u.searchParams.set('room', roomId);
    return u.toString();
  })();

  const handleCopy = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`relative z-10 w-[min(94vw,520px)] rounded-3xl border p-6 space-y-5 ${
              darkMode
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 shadow-2xl'
                : 'bg-white border-zinc-200 text-zinc-900 shadow-2xl'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Live Multiplayer Session Link</h2>
                  <p className="text-xs text-zinc-500">
                    Anyone opening this link joins room <span className="font-mono">#{roomId}</span> in real time
                  </p>
                </div>
              </div>
              <IconButton
                label="Close Live Multiplayer Session Link"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-zinc-500/15 transition"
              >
                <X className="w-4 h-4" />
              </IconButton>
            </div>

            {/* Shareable Session Link */}
            <div className="space-y-2">
              <FieldLabel id={inviteLabelId} htmlFor={inviteLinkId} className="text-xs font-semibold block">
                Session Invite Link
              </FieldLabel>
              <div className="flex items-center gap-2">
                <AccessibleInput
                  id={inviteLinkId}
                  labelledBy={inviteLabelId}
                  type="text"
                  readOnly
                  value={shareUrl}
                  className={`flex-1 px-3 py-2.5 rounded-xl border text-xs font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                    darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy Link'}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {connectionStatus === 'connected'
                    ? 'WebSocket Room Server + Cross-Tab Sync Active'
                    : 'Cross-Tab Instant Sync Ready'}
                </span>

                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-semibold text-indigo-500 hover:underline flex items-center gap-1"
                >
                  Open 2nd Tab to Test Live <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Switch or Generate Room Code */}
            <div className="space-y-1.5">
              <FieldLabel id={roomLabelId} htmlFor={roomCodeId} className="text-xs font-semibold block">
                Switch or Create Room Code
              </FieldLabel>
              <div className="flex items-center gap-2">
                <AccessibleInput
                  id={roomCodeId}
                  labelledBy={roomLabelId}
                  type="text"
                  value={customRoom}
                  onChange={(e) =>
                    setCustomRoom(e.target.value.replace(/[^a-zA-Z0-9-_]/g, '').slice(0, 32))
                  }
                  placeholder="studio-sprint-01"
                  className={`flex-1 px-3 py-2 rounded-xl border text-xs font-mono focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] ${
                    darkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customRoom.trim()) onSwitchRoom(customRoom.trim());
                  }}
                  className="px-3 py-2 rounded-xl border border-zinc-500/25 text-xs font-medium hover:bg-zinc-500/10"
                >
                  Join Room
                </button>
                <IconButton
                  label="Generate new random room"
                  onClick={() => {
                    const fresh = `studio-${Math.random().toString(36).slice(2, 7)}`;
                    setCustomRoom(fresh);
                    onSwitchRoom(fresh);
                  }}
                  className="p-2 rounded-xl border border-zinc-500/25 hover:bg-zinc-500/10"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </IconButton>
              </div>
            </div>

            {/* Active Session Roster + Co-Designer Demo Bot */}
            <div
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                darkMode ? 'bg-zinc-800/50 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-indigo-500" />
                  In This Session ({1 + peers.length})
                </span>
                <button
                  type="button"
                  onClick={onToggleSimulatePeer}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition ${
                    simulatePeer
                      ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                      : 'border border-zinc-500/25 hover:bg-zinc-500/10'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  {simulatePeer ? 'Demo Cursor Active' : 'Simulate Co-Designer'}
                </button>
              </div>

              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                <div className="flex items-center justify-between text-xs py-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: profile.color }}
                    />
                    <span className="font-medium">{profile.name} (You)</span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-500">HOST</span>
                </div>

                {peers.map((p) => (
                  <div key={p.peerId} className="flex items-center justify-between text-xs py-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-medium">{p.name}</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {p.isSimulated ? 'DEMO BOT' : 'LIVE PEER'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
