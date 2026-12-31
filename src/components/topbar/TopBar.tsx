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
import { VoiceHuddleBar } from './VoiceHuddleBar';
import { IconButton } from '../ui/IconButton';
import { AccessibleInput } from '../ui/FormField';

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
  isWorkspaceOpen?: boolean;
  isTemplatesOpen?: boolean;
  isAIModalOpen?: boolean;
  isPrototypeOpen?: boolean;
  isExportOpen?: boolean;
  isCommandPaletteOpen?: boolean;
  isCustomizeOpen?: boolean;
  isShareOpen?: boolean;
  isSettingsOpen?: boolean;
  isShortcutsOpen?: boolean;
  isZenMode?: boolean;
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
  isWorkspaceOpen = false,
  isTemplatesOpen = false,
  isAIModalOpen = false,
  isPrototypeOpen = false,
  isExportOpen = false,
  isCommandPaletteOpen = false,
  isCustomizeOpen = false,
  isShareOpen = false,
  isSettingsOpen = false,
  isShortcutsOpen = false,
  isZenMode = false,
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
        <IconButton
          data-slot-trigger="workspace"
          onClick={onOpenWorkspace}
          label="Multi-Board Workspace"
          tooltip="Multi-Board Workspace, Folders & Named Snapshots"
          expanded={isWorkspaceOpen}
          className={`px-1.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${btnCls}`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden 2xl:inline">Workspace</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-indigo-500/12 text-indigo-500">
            {workspaceBoardCount}
          </span>
        </IconButton>

        <div className="flex items-center gap-1.5 pl-1 pr-2 border-l border-r border-zinc-500/15">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-xs shrink-0">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
          </div>
          <AccessibleInput
            type="text"
            value={boardTitle}
            onChange={(e) => onChangeBoardTitle(e.target.value)}
            srOnlyLabel="Board title"
            className="text-xs font-semibold tracking-tight bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] w-20 sm:w-24 2xl:w-36 truncate focus:underline"
          />
        </div>

        {/* AI Design Copilot Trigger */}
        <IconButton
          data-slot-trigger="aiCopilot"
          onClick={onToggleAICopilot}
          label="AI Design & Ideation Copilot"
          tooltip="Open AI Design & Ideation Copilot (Ctrl/Cmd + K)"
          expanded={isAICopilotOpen}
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
          <kbd
            className={`hidden 2xl:inline text-[9px] font-mono px-1 py-0.2 rounded ${
              isAICopilotOpen ? 'bg-white/20 text-white' : 'bg-indigo-500/12 text-indigo-500'
            }`}
          >
            ⌘K
          </kbd>
        </IconButton>

        {/* Templates */}
        <IconButton
          onClick={onOpenTemplates}
          label="Starter Templates"
          tooltip="55 Starter Templates"
          expanded={isTemplatesOpen}
          className={`px-1.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-indigo-500" />
          <span className="hidden 2xl:inline">Templates</span>
          <span className="text-[10px] font-mono px-1 rounded-full bg-indigo-500/12 text-indigo-500">
            {BOARD_TEMPLATE_COUNT}
          </span>
        </IconButton>

        {/* AI Sign-In / 25 Provider Keys */}
        <IconButton
          onClick={onOpenAIModal}
          label={
            authSession
              ? `AI Account (${authSession.providerBadge})`
              : `AI Provider Keys (${configuredAICount} of ${AI_PROVIDERS.length} configured)`
          }
          tooltip={`Quick Browser Sign-In (No Key) or ${AI_PROVIDERS.length}-Provider API Key Vault`}
          expanded={isAIModalOpen}
          className={`px-1.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          {authSession ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-[10px] font-mono px-1 rounded-full bg-emerald-500/15 text-emerald-500">
                {authSession.providerBadge}
              </span>
            </>
          ) : (
            <>
              <Cpu className="w-3.5 h-3.5 text-violet-500" />
              <span className="text-[10px] font-mono px-1 rounded-full bg-violet-500/12 text-violet-500">
                {configuredAICount}/{AI_PROVIDERS.length}
              </span>
            </>
          )}
        </IconButton>

        {/* Cinematic Frame Presentation Mode */}
        <IconButton
          onClick={onTogglePresentation}
          label={isPresenting ? 'Stop presenting slides' : 'Present Section Frames as Slides'}
          tooltip="Present Section Frames as Slides"
          pressed={isPresenting}
          className={`px-1.5 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${
            isPresenting
              ? 'bg-emerald-600 text-white shadow-xs'
              : btnCls
          }`}
        >
          <Presentation className={`w-3.5 h-3.5 ${isPresenting ? 'text-white' : 'text-emerald-500'}`} />
          <span className="hidden 2xl:inline">{isPresenting ? 'Presenting' : 'Present'}</span>
          {frameCount > 0 && (
            <span
              className={`text-[10px] font-mono px-1 rounded-full ${
                isPresenting ? 'bg-white/20 text-white' : 'bg-emerald-500/12 text-emerald-500'
              }`}
            >
              {frameCount}
            </span>
          )}
        </IconButton>

        {/* Interactive Multi-Screen Prototype Player */}
        <IconButton
          onClick={onOpenPrototypePlayer}
          label="Play Interactive Multi-Screen Prototype"
          expanded={isPrototypeOpen}
          className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          <Play className="w-3.5 h-3.5 text-fuchsia-500" />
          <span className="hidden 2xl:inline">Prototype</span>
        </IconButton>

        {/* Time-Travel Replay & Visual Branching */}
        <IconButton
          data-slot-trigger="timeline"
          onClick={onToggleTimeline}
          label="Time-Travel Replay Scrubber & Visual Canvas Branching"
          expanded={isTimelineOpen}
          className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${
            isTimelineOpen ? 'bg-indigo-600 text-white shadow-xs' : btnCls
          }`}
        >
          <History className={`w-3.5 h-3.5 ${isTimelineOpen ? 'text-white' : 'text-amber-500'}`} />
          <span className="hidden 2xl:inline">Replay</span>
        </IconButton>

        {/* Export Studio */}
        <IconButton
          onClick={onOpenExportModal}
          label="Export Studio"
          tooltip="Export PNG / SVG / PDF Deck / React Code / .folio"
          expanded={isExportOpen}
          className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
        >
          <Download className="w-3.5 h-3.5 text-sky-500" />
          <span className="hidden 2xl:inline">Export</span>
        </IconButton>

        {/* v4 Studio Quick Launchers */}
        <div className="flex items-center gap-0.5 pl-1 border-l border-zinc-500/15">
          <IconButton
            onClick={onOpenCommandPalette}
            label="Spotlight Command Palette"
            tooltip="Spotlight Command Palette (Ctrl/Cmd + P)"
            expanded={isCommandPaletteOpen}
            className={`p-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
          >
            <Command className="w-3.5 h-3.5 text-indigo-500" />
            <kbd className="hidden 2xl:inline text-[9px] font-mono opacity-70">⌘P</kbd>
          </IconButton>
          <IconButton
            data-slot-trigger="layers"
            onClick={onToggleLayers}
            label="Layers & Camera Bookmarks"
            tooltip="Layers & Camera Bookmarks (Ctrl+Shift+O)"
            expanded={isLayersOpen}
            className={`p-1.5 rounded-xl text-xs font-medium transition ${
              isLayersOpen ? 'bg-indigo-600 text-white' : btnCls
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={onOpenCustomizeModal}
            label="Customize Studio Themes, Grids, Rulers & Dock"
            expanded={isCustomizeOpen}
            className={`p-1.5 rounded-xl text-xs font-medium transition ${btnCls}`}
          >
            <Palette className="w-3.5 h-3.5 text-pink-500" />
          </IconButton>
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
          <IconButton
            onClick={onZoomOut}
            label="Zoom Out"
            className={`hidden xl:inline-flex p-1.5 rounded-lg transition ${btnCls}`}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={onResetView}
            label={`Reset Zoom to 100% (currently ${Math.round(zoom * 100)}%)`}
            tooltip="Reset Zoom to 100%"
            className={`px-2 py-1 rounded-lg text-[11px] font-mono font-medium transition ${btnCls}`}
          >
            {Math.round(zoom * 100)}%
          </IconButton>
          <IconButton
            onClick={onZoomIn}
            label="Zoom In"
            className={`hidden xl:inline-flex p-1.5 rounded-lg transition ${btnCls}`}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={onFitBoard}
            label="Fit All Elements"
            tooltip="Fit All Elements (Shift+1)"
            className={`p-1.5 rounded-lg transition ${btnCls}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={onToggleZenMode}
            label="Zen Focus Mode"
            tooltip="Zen Focus Mode (Shift+Z)"
            pressed={isZenMode}
            className={`p-1.5 rounded-lg transition ${btnCls}`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </IconButton>
        </div>

        {/* Solo Personal Workspace / Live Collab + Settings */}
        <div className={`${islandCls} relative`}>
          {soloMode ? (
            <>
              <span
                className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-semibold text-emerald-500"
                title="Saved automatically to this device"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Saved
              </span>

              <IconButton
                data-slot-trigger="notes"
                onClick={onToggleNotes}
                label="Personal Scratchpad, Checklist & Focus Timer"
                expanded={isNotesOpen}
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
              </IconButton>

              <IconButton
                onClick={onToggleSoloMode}
                label="Switch to Live Multiplayer Collab"
                tooltip="Personal Solo Mode — click to switch to Live Multiplayer Collab"
                pressed={soloMode}
                className={`px-2 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${
                  darkMode
                    ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80'
                }`}
              >
                <User className="w-3 h-3 text-indigo-500" />
                <span>Solo</span>
              </IconButton>
            </>
          ) : (
            <>
              <div className="flex items-center -space-x-1.5 pr-0.5">
                {peers.slice(0, 4).map((peer) => {
                  const isFollowing = followingPeerId === peer.peerId;
                  return (
                    <IconButton
                      key={peer.peerId}
                      onClick={() => onToggleFollowPeer(peer.peerId)}
                      label={
                        isFollowing
                          ? `Following ${peer.name} — click to stop following`
                          : `Follow ${peer.name}'s viewport`
                      }
                      tooltip={
                        isFollowing
                          ? `Following ${peer.name} — click to stop following`
                          : `Click to follow ${peer.name}'s viewport`
                      }
                      pressed={isFollowing}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white transition-transform hover:scale-115 shadow-xs ${
                        isFollowing
                          ? 'ring-2 ring-offset-1 ring-emerald-400 scale-115 z-10'
                          : 'ring-2 ring-white dark:ring-zinc-900'
                      }`}
                      style={{ backgroundColor: peer.color }}
                    >
                      {peer.name.slice(0, 1).toUpperCase()}
                    </IconButton>
                  );
                })}
              </div>

              <IconButton
                onClick={() => setEditingProfile((v) => !v)}
                className={`px-2 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${btnCls}`}
                label="Customize your named cursor"
                expanded={editingProfile}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full ring-2 ring-offset-1 ring-offset-transparent"
                  style={{ backgroundColor: profile.color }}
                />
                <span className="max-w-[82px] truncate font-medium">{profile.name}</span>
              </IconButton>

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
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                        Your Named Cursor
                      </div>
                      <AccessibleInput
                        autoFocus
                        type="text"
                        value={profile.name}
                        maxLength={24}
                        onChange={(e) => onUpdateProfile({ name: e.target.value })}
                        placeholder="Your display name..."
                        srOnlyLabel="Your display name"
                        className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--studio-focus-ring)] mb-2.5 ${
                          darkMode
                            ? 'bg-zinc-800 border-zinc-700 text-white'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                        }`}
                      />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {DESIGN_PALETTE.slice(1).map((sw) => (
                          <IconButton
                            key={sw.hex}
                            label={`Cursor color ${sw.name} (${sw.hex})`}
                            pressed={profile.color === sw.hex}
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
                <IconButton
                  onClick={onOpenShareModal}
                  label="Share live multiplayer session"
                  expanded={isShareOpen}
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
                    <span className="px-1 rounded-full bg-white/20 text-[10px] font-mono">
                      +{peers.length}
                    </span>
                  )}
                </IconButton>
                <IconButton
                  onClick={copyInviteQuick}
                  label={quickCopied ? 'Session invite URL copied' : 'Copy session invite URL'}
                  tooltip="Copy session invite URL"
                  className="px-2 py-1 rounded-r-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs border-l border-white/15 transition"
                >
                  {quickCopied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                </IconButton>
              </div>

              <IconButton
                onClick={onToggleSoloMode}
                label="Switch back to Personal Solo Mode"
                tooltip="Switch back to distraction-free Personal Solo Mode"
                pressed={soloMode}
                className={`px-2 py-1 rounded-xl text-[11px] font-semibold transition ${btnCls}`}
              >
                Solo
              </IconButton>
            </>
          )}

          {/* Settings (20 Feature Toggles) Button */}
          <IconButton
            data-slot-trigger="settings"
            onClick={onOpenSettings}
            label="Studio Settings (20 Feature Toggles)"
            expanded={isSettingsOpen}
            className={`px-2 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${btnCls}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="text-[10px] font-mono opacity-75">{activeSettingsCount}</span>
          </IconButton>

          {/* Shortcuts & Analytics */}
          <IconButton
            onClick={onOpenShortcutsModal}
            label="Keyboard Shortcuts & Live Board Analytics"
            tooltip="Keyboard Shortcuts & Live Board Analytics (?)"
            expanded={isShortcutsOpen}
            className={`p-1.5 rounded-xl text-xs font-medium transition ${btnCls}`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </IconButton>
        </div>
      </div>
    </header>
  );
});
