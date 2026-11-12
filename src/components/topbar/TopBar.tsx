import React, { useState } from 'react';
import {
  Check,
  Cpu,
  Download,
  History,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  Play,
  Presentation,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  WandSparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AIAuthSession, RemotePeer, UserProfile } from '../../types/whiteboard';
import { DESIGN_PALETTE } from '../../data/settingsRegistry';
import { BOARD_TEMPLATES } from '../../data/templates';
import { AI_PROVIDERS } from '../../data/aiProviders';
import { VoiceHuddleBar } from './VoiceHuddleBar';

interface TopBarProps {
  boardTitle: string;
  onChangeBoardTitle: (title: string) => void;
  workspaceBoardCount: number;
  onOpenWorkspace: () => void;
  roomId: string;
  connectionStatus: 'connected' | 'local-tab-sync' | 'connecting';
  profile: UserProfile;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  peers: RemotePeer[];
  followingPeerId: string | null;
  onToggleFollowPeer: (peerId: string) => void;
  configuredAICount: number;
  authSession: AIAuthSession | null;
  frameCount: number;
  isPresenting: boolean;
  onTogglePresentation: () => void;
  onOpenPrototypePlayer: () => void;
  isTimelineOpen: boolean;
  onToggleTimeline: () => void;
  inHuddle: boolean;
  huddleMuted: boolean;
  huddlePeerCount: number;
  onVoiceTranscript: (transcript: string) => void;
  onJoinHuddle: () => void;
  onLeaveHuddle: () => void;
  onToggleHuddleMute: () => void;
  activeSettingsCount: number;
  isAICopilotOpen: boolean;
  onToggleAICopilot: () => void;
  zoom: number;
  darkMode: boolean;
  glassmorphism: boolean;
  reducedMotion: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onOpenTemplates: () => void;
  onOpenAIModal: () => void;
  onOpenExportModal: () => void;
  onOpenShareModal: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  boardTitle,
  onChangeBoardTitle,
  workspaceBoardCount,
  onOpenWorkspace,
  roomId,
  connectionStatus,
  profile,
  onUpdateProfile,
  peers,
  followingPeerId,
  onToggleFollowPeer,
  configuredAICount,
  authSession,
  frameCount,
  isPresenting,
  onTogglePresentation,
  onOpenPrototypePlayer,
  isTimelineOpen,
  onToggleTimeline,
  inHuddle,
  huddleMuted,
  huddlePeerCount,
  onVoiceTranscript,
  onJoinHuddle,
  onLeaveHuddle,
  onToggleHuddleMute,
  activeSettingsCount,
  isAICopilotOpen,
  onToggleAICopilot,
  zoom,
  darkMode,
  glassmorphism,
  reducedMotion,
  onZoomIn,
  onZoomOut,
  onResetView,
  onOpenTemplates,
  onOpenAIModal,
  onOpenExportModal,
  onOpenShareModal,
  onOpenSettings,
}) => {
  const [editingProfile, setEditingProfile] = useState(false);
  const [quickCopied, setQuickCopied] = useState(false);

  const islandCls = [
    'pointer-events-auto flex items-center gap-1 px-2 py-1.5 rounded-2xl border transition-all',
    glassmorphism ? 'backdrop-blur-2xl' : '',
    darkMode
      ? 'bg-zinc-900/88 border-zinc-800/90 text-zinc-100 shadow-[0_12px_34px_rgba(0,0,0,0.5)] ring-1 ring-white/5'
      : 'bg-white/90 border-zinc-200/85 text-zinc-900 shadow-[0_10px_30px_rgba(15,23,42,0.07)] ring-1 ring-black/[0.02]',
  ].join(' ');

  const btnCls = darkMode
    ? 'hover:bg-zinc-800 text-zinc-300 hover:text-white'
    : 'hover:bg-zinc-100/90 text-zinc-600 hover:text-zinc-950';

  const copyInviteQuick = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setQuickCopied(true);
    setTimeout(() => setQuickCopied(false), 1800);
  };

  return (
    <header className="fixed top-3.5 inset-x-4 z-40 pointer-events-none flex items-center justify-between gap-3 flex-wrap">
      {/* Left Brand + Board + AI Copilot + Templates + Sign-In/Keys + Present + Export Island */}
      <div className={islandCls}>
        <button
          type="button"
          onClick={onOpenWorkspace}
          title="Multi-Board Workspace, Folders & Named Snapshots"
          className={`px-2 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${btnCls}`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden xl:inline">Workspace</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-indigo-500/12 text-indigo-500">
            {workspaceBoardCount}
          </span>
        </button>

        <div className="flex items-center gap-2 pl-1 pr-2.5 border-l border-r border-zinc-500/15">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-xs">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <input
            type="text"
            value={boardTitle}
            onChange={(e) => onChangeBoardTitle(e.target.value)}
            aria-label="Board title"
            className="text-xs font-semibold tracking-tight bg-transparent outline-none w-28 sm:w-36 truncate focus:underline"
          />
        </div>

        {/* AI Design Copilot Trigger */}
        <button
          type="button"
          onClick={onToggleAICopilot}
          title="Open AI Design & Ideation Copilot (Ctrl/Cmd + K)"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
            isAICopilotOpen
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
              : darkMode
              ? 'bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25'
              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80'
          }`}
        >
          <WandSparkles className="w-3.5 h-3.5" />
          <span>AI Assist</span>
          <kbd
            className={`hidden md:inline text-[9px] font-mono px-1 py-0.2 rounded ${
              isAICopilotOpen ? 'bg-white/20 text-white' : 'bg-indigo-500/12 text-indigo-500'
            }`}
          >
            ⌘K
          </kbd>
        </button>

        {/* Templates */}
        <button
          type="button"
          onClick={onOpenTemplates}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden lg:inline">Templates</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-indigo-500/12 text-indigo-500">
            {BOARD_TEMPLATES.length}
          </span>
        </button>

        {/* AI Sign-In / 25 Provider Keys */}
        <button
          type="button"
          onClick={onOpenAIModal}
          title={`Quick Browser Sign-In (No Key) or ${AI_PROVIDERS.length}-Provider API Key Vault`}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
        >
          {authSession ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden xl:inline text-emerald-600 dark:text-emerald-400 font-semibold">
                Signed In
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-500">
                {authSession.providerBadge}
              </span>
            </>
          ) : (
            <>
              <Cpu className="w-3.5 h-3.5 text-violet-500" />
              <span className="hidden xl:inline">AI Sign-In</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-violet-500/12 text-violet-500">
                {configuredAICount}/{AI_PROVIDERS.length}
              </span>
            </>
          )}
        </button>

        {/* Cinematic Frame Presentation Mode */}
        <button
          type="button"
          onClick={onTogglePresentation}
          title="Present Section Frames as Slides"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
            isPresenting
              ? 'bg-emerald-600 text-white shadow-xs'
              : btnCls
          }`}
        >
          <Presentation className={`w-3.5 h-3.5 ${isPresenting ? 'text-white' : 'text-emerald-500'}`} />
          <span className="hidden md:inline">{isPresenting ? 'Presenting' : 'Present'}</span>
          {frameCount > 0 && (
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                isPresenting ? 'bg-white/20 text-white' : 'bg-emerald-500/12 text-emerald-500'
              }`}
            >
              {frameCount}
            </span>
          )}
        </button>

        {/* Interactive Multi-Screen Prototype Player */}
        <button
          type="button"
          onClick={onOpenPrototypePlayer}
          title="Play Interactive Multi-Screen Prototype"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
        >
          <Play className="w-3.5 h-3.5 text-fuchsia-500" />
          <span className="hidden lg:inline">Prototype</span>
        </button>

        {/* Time-Travel Replay & Visual Branching */}
        <button
          type="button"
          onClick={onToggleTimeline}
          title="Time-Travel Replay Scrubber & Visual Canvas Branching"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
            isTimelineOpen ? 'bg-indigo-600 text-white shadow-xs' : btnCls
          }`}
        >
          <History className={`w-3.5 h-3.5 ${isTimelineOpen ? 'text-white' : 'text-amber-500'}`} />
          <span className="hidden xl:inline">Replay</span>
        </button>

        {/* Export Studio */}
        <button
          type="button"
          onClick={onOpenExportModal}
          title="Export PNG / SVG / PDF Deck / React Code / .atelier"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
        >
          <Download className="w-3.5 h-3.5 text-sky-500" />
          <span className="hidden xl:inline">Export</span>
        </button>
      </div>

      {/* Right Collaboration + Voice/Huddle + Zoom + Settings Island */}
      <div className="flex items-center gap-2 pointer-events-none flex-wrap">
        <div className={islandCls}>
          <VoiceHuddleBar
            darkMode={darkMode}
            inHuddle={inHuddle}
            muted={huddleMuted}
            huddlePeerCount={huddlePeerCount}
            onVoiceTranscript={onVoiceTranscript}
            onJoinHuddle={onJoinHuddle}
            onLeaveHuddle={onLeaveHuddle}
            onToggleMute={onToggleHuddleMute}
          />
        </div>
        {/* Zoom Pill */}
        <div className={`${islandCls} hidden sm:flex`}>
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom Out"
            className={`p-1.5 rounded-lg transition ${btnCls}`}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            title="Reset Zoom to 100%"
            className={`px-2 py-1 rounded-lg text-[11px] font-mono font-medium transition ${btnCls}`}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom In"
            className={`p-1.5 rounded-lg transition ${btnCls}`}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Collaborators (Click Avatar to Follow!) + Named Cursor Profile + Share + Settings */}
        <div className={`${islandCls} relative`}>
          <div className="flex items-center -space-x-1.5 pr-0.5">
            {peers.slice(0, 4).map((peer) => {
              const isFollowing = followingPeerId === peer.peerId;
              return (
                <button
                  key={peer.peerId}
                  type="button"
                  onClick={() => onToggleFollowPeer(peer.peerId)}
                  title={
                    isFollowing
                      ? `Following ${peer.name} — click to stop following`
                      : `Click to follow ${peer.name}'s viewport`
                  }
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white transition-transform hover:scale-115 shadow-xs ${
                    isFollowing
                      ? 'ring-2 ring-offset-1 ring-emerald-400 scale-115 z-10'
                      : 'ring-2 ring-white dark:ring-zinc-900'
                  }`}
                  style={{ backgroundColor: peer.color }}
                >
                  {peer.name.slice(0, 1).toUpperCase()}
                </button>
              );
            })}
          </div>

          {/* Own Named Cursor Badge */}
          <button
            type="button"
            onClick={() => setEditingProfile((v) => !v)}
            className={`px-2.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
            title="Customize your named cursor"
          >
            <span
              className="w-2.5 h-2.5 rounded-full ring-2 ring-offset-1 ring-offset-transparent"
              style={{ backgroundColor: profile.color }}
            />
            <span className="max-w-[92px] truncate font-medium">{profile.name}</span>
          </button>

          {/* Profile Popover */}
          <AnimatePresence>
            {editingProfile && (
              <motion.div
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className={`absolute right-12 top-12 w-64 p-3.5 rounded-2xl border z-50 ${
                  darkMode
                    ? 'bg-zinc-900 border-zinc-700 text-zinc-100 shadow-2xl'
                    : 'bg-white border-zinc-200 text-zinc-900 shadow-xl'
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  Your Named Cursor
                </div>
                <input
                  type="text"
                  value={profile.name}
                  maxLength={24}
                  onChange={(e) => onUpdateProfile({ name: e.target.value })}
                  placeholder="Your display name..."
                  className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-medium outline-none mb-2.5 ${
                    darkMode
                      ? 'bg-zinc-800 border-zinc-700 text-white'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {DESIGN_PALETTE.slice(1).map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => onUpdateProfile({ color: sw.hex })}
                      className={`w-5 h-5 rounded-full transition-transform ${
                        profile.color === sw.hex
                          ? 'scale-125 ring-2 ring-offset-1 ring-indigo-500'
                          : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Share Session Link Button */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={onOpenShareModal}
              className="px-3 py-1.5 rounded-l-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-emerald-300 animate-pulse'
                    : 'bg-amber-300'
                }`}
              />
              <Users className="w-3.5 h-3.5" />
              <span>Share</span>
              {peers.length > 0 && (
                <span className="px-1.5 rounded-full bg-white/20 text-[10px] font-mono">
                  +{peers.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={copyInviteQuick}
              title="Copy session invite URL"
              className="px-2 py-1.5 rounded-r-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs border-l border-white/15 transition"
            >
              {quickCopied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Settings (20 Feature Toggles) Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="Studio Settings (20 Feature Toggles)"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="text-[10px] font-mono opacity-75">{activeSettingsCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
