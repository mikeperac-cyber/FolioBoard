import React, { useState } from 'react';
import {
  Check,
  Command,
  Cpu,
  Download,
  HelpCircle,
  History,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  Maximize2,
  Minimize2,
  NotebookPen,
  Palette,
  Play,
  Presentation,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
  WandSparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AIAuthSession, RemotePeer, UserProfile } from '../../types/whiteboard';
import { DESIGN_PALETTE } from '../../data/settingsRegistry';
import { BOARD_TEMPLATE_COUNT } from '../../data/templateMeta';
import { AI_PROVIDERS } from '../../data/aiProviders';
import { getAccessibleTextColor } from '../../utils/geometry';
import { StatusBadge, ThemePill } from '../ui/ContrastBadges';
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
  isLayersOpen: boolean;
  onToggleLayers: () => void;
  onOpenCommandPalette: () => void;
  onOpenCustomizeModal: () => void;
  onOpenShortcutsModal: () => void;
  onFitBoard: () => void;
  onToggleZenMode: () => void;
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
  showRulers?: boolean;
  soloMode: boolean;
  onToggleSoloMode: () => void;
  isNotesOpen: boolean;
  onToggleNotes: () => void;
  focusTimerLabel?: string | null;
}

export const TopBar: React.FC<TopBarProps> = React.memo(({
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
  isLayersOpen,
  onToggleLayers,
  onOpenCommandPalette,
  onOpenCustomizeModal,
  onOpenShortcutsModal,
  onFitBoard,
  onToggleZenMode,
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
  showRulers = false,
  soloMode,
  onToggleSoloMode,
  isNotesOpen,
  onToggleNotes,
  focusTimerLabel,
}) => {
  const [editingProfile, setEditingProfile] = useState(false);
  const [quickCopied, setQuickCopied] = useState(false);

  const islandCls = [
    'pointer-events-auto flex items-center gap-0.5 px-1.5 py-1 rounded-2xl border transition-all shrink-0',
    glassmorphism ? 'backdrop-blur-md' : '',
    darkMode
      ? 'bg-zinc-900/94 border-zinc-800/90 text-zinc-100 shadow-[0_10px_28px_rgba(0,0,0,0.45)] ring-1 ring-white/5'
      : 'bg-white/94 border-zinc-200/85 text-zinc-900 shadow-[0_8px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/[0.02]',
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
    <header
      data-chrome-occluder="top"
      className={`fixed ${showRulers ? 'top-6 left-6 right-3' : 'top-3 inset-x-3'} z-40 pointer-events-none flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar`}
    >
      {/* Left Brand + Board + AI Copilot + Templates + Sign-In/Keys + Present + Export Island */}
      <div className={islandCls}>
        <button
          type="button"
          data-slot-trigger="workspace"
          onClick={onOpenWorkspace}
          title="Multi-Board Workspace, Folders & Named Snapshots"
          className={`px-1.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${btnCls}`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden 2xl:inline">Workspace</span>
          <StatusBadge
            tone="indigo"
            darkMode={darkMode}
            className="text-[10px] font-mono px-1.5 py-0.2 rounded-full"
          >
            {workspaceBoardCount}
          </StatusBadge>
        </button>

        <div className="flex items-center gap-1.5 pl-1 pr-2 border-l border-r border-zinc-500/15">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-xs shrink-0">
            <Sparkles className="w-3 h-3" />
          </div>
          <input
            type="text"
            value={boardTitle}
            onChange={(e) => onChangeBoardTitle(e.target.value)}
            aria-label="Board title"
            className="text-xs font-semibold tracking-tight bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] w-20 sm:w-24 2xl:w-36 truncate focus:underline"
          />
        </div>

        {/* AI Design Copilot Trigger */}
        <button
          type="button"
          data-slot-trigger="aiCopilot"
          onClick={onToggleAICopilot}
          title="Open AI Design & Ideation Copilot (Ctrl/Cmd + K)"
          className={`px-2 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${
            isAICopilotOpen
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
              : darkMode
              ? 'bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25'
              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80'
          }`}
        >
          <WandSparkles className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">AI</span>
          <ThemePill
            as="kbd"
            active={isAICopilotOpen}
            tone="indigo"
            darkMode={darkMode}
            className="hidden 2xl:inline text-[9px] font-mono px-1 py-0.2 rounded"
          >
            ⌘K
          </ThemePill>
        </button>

        {/* Templates */}
        <button
          type="button"
          onClick={onOpenTemplates}
          title="55 Starter Templates"
          className={`px-1.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden 2xl:inline">Templates</span>
          <StatusBadge
            tone="indigo"
            darkMode={darkMode}
            className="text-[10px] font-mono px-1 rounded-full"
          >
            {BOARD_TEMPLATE_COUNT}
          </StatusBadge>
        </button>

        {/* AI Sign-In / 25 Provider Keys */}
        <button
          type="button"
          onClick={onOpenAIModal}
          title={`Quick Browser Sign-In (No Key) or ${AI_PROVIDERS.length}-Provider API Key Vault`}
          className={`px-1.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          {authSession ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <StatusBadge
                tone="emerald"
                darkMode={darkMode}
                className="text-[10px] font-mono px-1 rounded-full"
              >
                {authSession.providerBadge}
              </StatusBadge>
            </>
          ) : (
            <>
              <Cpu className="w-3.5 h-3.5 text-violet-500" />
              <StatusBadge
                tone="violet"
                darkMode={darkMode}
                className="text-[10px] font-mono px-1 rounded-full"
              >
                {configuredAICount}/{AI_PROVIDERS.length}
              </StatusBadge>
            </>
          )}
        </button>

        {/* Cinematic Frame Presentation Mode */}
        <button
          type="button"
          onClick={onTogglePresentation}
          title="Present Section Frames as Slides"
          className={`px-1.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${
            isPresenting
              ? 'bg-emerald-700 text-white shadow-xs'
              : btnCls
          }`}
        >
          <Presentation className={`w-3.5 h-3.5 ${isPresenting ? 'text-white' : 'text-emerald-500'}`} />
          <span className="hidden 2xl:inline">{isPresenting ? 'Presenting' : 'Present'}</span>
          {frameCount > 0 && (
            <ThemePill
              active={isPresenting}
              tone="emerald"
              darkMode={darkMode}
              className="text-[10px] font-mono px-1 rounded-full"
            >
              {frameCount}
            </ThemePill>
          )}
        </button>

        {/* Interactive Multi-Screen Prototype Player */}
        <button
          type="button"
          onClick={onOpenPrototypePlayer}
          title="Play Interactive Multi-Screen Prototype"
          className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          <Play className="w-3.5 h-3.5 text-fuchsia-500" />
          <span className="hidden 2xl:inline">Prototype</span>
        </button>

        {/* Time-Travel Replay & Visual Branching */}
        <button
          type="button"
          data-slot-trigger="timeline"
          onClick={onToggleTimeline}
          title="Time-Travel Replay Scrubber & Visual Canvas Branching"
          className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${
            isTimelineOpen ? 'bg-indigo-600 text-white shadow-xs' : btnCls
          }`}
        >
          <History className={`w-3.5 h-3.5 ${isTimelineOpen ? 'text-white' : 'text-amber-500'}`} />
          <span className="hidden 2xl:inline">Replay</span>
        </button>

        {/* Export Studio */}
        <button
          type="button"
          onClick={onOpenExportModal}
          title="Export PNG / SVG / PDF Deck / React Code / .folio"
          className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          <Download className="w-3.5 h-3.5 text-sky-500" />
          <span className="hidden 2xl:inline">Export</span>
        </button>

        {/* v4 Studio Quick Launchers */}
        <div className="flex items-center gap-0.5 pl-1 border-l border-zinc-500/15">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Spotlight Command Palette (Ctrl/Cmd + P)"
            className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
          >
            <Command className="w-3.5 h-3.5 text-indigo-500" />
            <kbd className="hidden 2xl:inline text-[9px] font-mono opacity-70">⌘P</kbd>
          </button>
          <button
            type="button"
            data-slot-trigger="layers"
            onClick={onToggleLayers}
            title="Layers & Camera Bookmarks (Ctrl+Shift+O)"
            className={`p-1.5 rounded-xl text-xs font-medium transition ${
              isLayersOpen ? 'bg-indigo-600 text-white' : btnCls
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenCustomizeModal}
            title="Customize Studio Themes, Grids, Rulers & Dock"
            className={`p-1.5 rounded-xl text-xs font-medium transition ${btnCls}`}
          >
            <Palette className="w-3.5 h-3.5 text-pink-500" />
          </button>
        </div>
      </div>

      {/* Right Solo/Collab + Zoom + Settings Island */}
      <div className="flex items-center gap-1.5 pointer-events-none shrink-0">
        {!soloMode && (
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
        )}

        {/* Zoom Pill */}
        <div className={`${islandCls} hidden sm:flex`}>
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom Out"
            className={`hidden xl:inline-flex p-1.5 rounded-lg transition ${btnCls}`}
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
            className={`hidden xl:inline-flex p-1.5 rounded-lg transition ${btnCls}`}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitBoard}
            title="Fit All Elements (Shift+1)"
            className={`p-1.5 rounded-lg transition ${btnCls}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleZenMode}
            title="Zen Focus Mode (Shift+Z)"
            className={`p-1.5 rounded-lg transition ${btnCls}`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Solo Personal Workspace / Live Collab + Settings */}
        <div className={`${islandCls} relative`}>
          {soloMode ? (
            <>
              <span
                className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-semibold ${
                  darkMode ? 'text-emerald-300' : 'text-emerald-700'
                }`}
                title="Saved automatically to this device"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Saved
              </span>

              <button
                type="button"
                data-slot-trigger="notes"
                onClick={onToggleNotes}
                title="Personal Scratchpad, Checklist & Focus Timer"
                className={`px-2 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  isNotesOpen
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : btnCls
                }`}
              >
                <NotebookPen className="w-3.5 h-3.5 text-amber-500" style={isNotesOpen ? { color: '#fff' } : undefined} />
                {focusTimerLabel ? (
                  <span
                    className={`font-mono text-[11px] tabular-nums font-bold ${
                      isNotesOpen ? 'text-white' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {focusTimerLabel}
                  </span>
                ) : (
                  <span className="hidden lg:inline">Notes</span>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleSoloMode}
                title="Personal Solo Mode — click to switch to Live Multiplayer Collab"
                className={`px-2 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${
                  darkMode
                    ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80'
                }`}
              >
                <User className="w-3 h-3 text-indigo-500" />
                <span>Solo</span>
              </button>
            </>
          ) : (
            <>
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
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-transform hover:scale-115 shadow-xs ${
                        isFollowing
                          ? 'ring-2 ring-offset-1 ring-emerald-400 scale-115 z-10'
                          : 'ring-2 ring-white dark:ring-zinc-900'
                      }`}
                      style={{
                        backgroundColor: peer.color,
                        color: getAccessibleTextColor(peer.color),
                      }}
                    >
                      {peer.name.slice(0, 1).toUpperCase()}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setEditingProfile((v) => !v)}
                className={`px-2 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
                title="Customize your named cursor"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full ring-2 ring-offset-1 ring-offset-transparent"
                  style={{ backgroundColor: profile.color }}
                />
                <span className="max-w-[82px] truncate font-medium">{profile.name}</span>
              </button>

              <AnimatePresence>
                {editingProfile && (
                  <>
                    <div
                      className="fixed inset-0 z-40 pointer-events-auto"
                      onPointerDown={() => setEditingProfile(false)}
                    />
                    <motion.div
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEditingProfile(false);
                      }}
                      className={`fixed right-12 top-16 w-64 p-3.5 rounded-2xl border z-50 pointer-events-auto ${
                        darkMode
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-100 shadow-2xl'
                          : 'bg-white border-zinc-200 text-zinc-900 shadow-xl'
                      }`}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--studio-text-muted)] mb-2">
                        Your Named Cursor
                      </div>
                      <input
                        autoFocus
                        type="text"
                        value={profile.name}
                        maxLength={24}
                        onChange={(e) => onUpdateProfile({ name: e.target.value })}
                        placeholder="Your display name..."
                        className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] mb-2.5 ${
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
                  </>
                )}
              </AnimatePresence>

              <div className="flex items-center">
                <button
                  type="button"
                  onClick={onOpenShareModal}
                  className="px-2.5 py-1 rounded-l-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 transition shadow-xs"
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
                    <ThemePill
                      active
                      tone="indigo"
                      darkMode={darkMode}
                      className="px-1 rounded-full text-[10px] font-mono"
                    >
                      +{peers.length}
                    </ThemePill>
                  )}
                </button>
                <button
                  type="button"
                  onClick={copyInviteQuick}
                  title="Copy session invite URL"
                  className="px-2 py-1 rounded-r-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs border-l border-white/15 transition"
                >
                  {quickCopied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleSoloMode}
                title="Switch back to distraction-free Personal Solo Mode"
                className={`px-2 py-1 rounded-xl text-[11px] font-semibold transition ${btnCls}`}
              >
                Solo
              </button>
            </>
          )}

          {/* Settings (20 Feature Toggles) Button */}
          <button
            type="button"
            data-slot-trigger="settings"
            onClick={onOpenSettings}
            title="Studio Settings (20 Feature Toggles)"
            className={`px-2 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="text-[10px] font-mono text-[var(--studio-text-muted)]">{activeSettingsCount}</span>
          </button>

          {/* Shortcuts & Analytics */}
          <button
            type="button"
            onClick={onOpenShortcutsModal}
            title="Keyboard Shortcuts & Live Board Analytics (?)"
            className={`p-1.5 rounded-xl text-xs font-medium transition ${btnCls}`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
});
