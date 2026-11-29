import type { ToolType } from '../types/whiteboard';
import type { AIAssistIntent } from './aiAssistant';

const TOOL_ALIASES: Array<{ keywords: string[]; tool: ToolType }> = [
  { keywords: ['pen', 'draw freehand', 'ink'], tool: 'pen' },
  { keywords: ['highlighter', 'marker'], tool: 'highlighter' },
  { keywords: ['eraser', 'erase'], tool: 'eraser' },
  { keywords: ['sticky', 'note'], tool: 'sticky' },
  { keywords: ['frame', 'slide', 'artboard'], tool: 'frame' },
  { keywords: ['connector', 'wire', 'line'], tool: 'connector' },
  { keywords: ['hand', 'pan'], tool: 'hand' },
  { keywords: ['select', 'pointer', 'cursor'], tool: 'select' },
  { keywords: ['agent', 'pipeline'], tool: 'agent' },
  { keywords: ['swimlane', 'kanban', 'table'], tool: 'swimlane' },
  { keywords: ['comment', 'pin'], tool: 'comment' },
];

export function parseVoiceCanvasCommand(transcript: string): {
  intent: AIAssistIntent;
  cleanPrompt: string;
  toolSwitch?: ToolType;
} {
  const cleanPrompt = transcript.trim();
  const lower = cleanPrompt.toLowerCase();

  if (/^(switch to|select|activate|use|open)\b/.test(lower)) {
    const rest = lower.replace(/^(switch to|select|activate|use|open)\b\s*/, '');
    for (const entry of TOOL_ALIASES) {
      if (
        entry.keywords.some((kw) => {
          const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`\\b${escaped}\\b`, 'i').test(rest);
        })
      ) {
        return {
          intent: 'chat',
          cleanPrompt,
          toolSwitch: entry.tool,
        };
      }
    }
  }

  if (/\b(funnel|bar chart|pie chart|chart|kpi|metrics graph)\b/.test(lower)) {
    return { intent: 'chart-svg', cleanPrompt };
  }

  if (/\b(ui card|live ui|screen mockup|component card|pricing card)\b/.test(lower)) {
    return { intent: 'sketch-to-ui', cleanPrompt };
  }

  if (/\b(arrange|align|circle layout|grid layout|recolor)\b/.test(lower)) {
    return { intent: 'co-edit', cleanPrompt };
  }

  if (/\b(critique|review|audit)\b/.test(lower)) {
    return { intent: 'critique', cleanPrompt };
  }

  return { intent: 'create-visual', cleanPrompt };
}

export function startPushToTalkRecognition(
  onTranscript: (transcript: string) => void,
  onError: (reason: string) => void
): { stop: () => void } | null {
  if (typeof window === 'undefined') return null;
  const SpeechCtor =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SpeechCtor) return null;

  try {
    const recognition = new SpeechCtor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const text = event?.results?.[0]?.[0]?.transcript;
      if (typeof text === 'string' && text.trim()) {
        onTranscript(text.trim());
      }
    };
    recognition.onerror = (ev: any) => {
      onError(String(ev?.error || 'Speech recognition error'));
    };
    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {}
      },
    };
  } catch {
    return null;
  }
}

export class RoomAudioHuddleManager {
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private pendingCandidates = new Map<string, RTCIceCandidateInit[]>();
  private audioElements = new Map<string, HTMLAudioElement>();
  private sendSignal: (targetPeerId: string, signal: any) => void;
  private onStateBroadcast: (inHuddle: boolean, muted: boolean) => void;
  private muted = false;
  private active = false;
  private joinGeneration = 0;

  constructor(
    sendSignal: (targetPeerId: string, signal: any) => void,
    onStateBroadcast: (inHuddle: boolean, muted: boolean) => void
  ) {
    this.sendSignal = sendSignal;
    this.onStateBroadcast = onStateBroadcast;
  }

  async join(remotePeerIds: string[]): Promise<boolean> {
    const gen = ++this.joinGeneration;
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      if (gen !== this.joinGeneration) return false;
      this.active = true;
      this.onStateBroadcast(true, this.muted);
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gen !== this.joinGeneration) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      this.localStream = stream;
      for (const track of stream.getAudioTracks()) {
        track.enabled = !this.muted;
      }
      this.active = true;
      this.onStateBroadcast(true, this.muted);

      for (const remoteId of remotePeerIds) {
        try {
          await this.initiateOffer(remoteId);
        } catch {
          // Continue connecting remaining peers
        }
      }
      return true;
    } catch {
      if (gen !== this.joinGeneration) return false;
      // Allow listen-only huddle participation even if mic permission is declined
      this.active = true;
      this.muted = true;
      this.onStateBroadcast(true, true);
      return true;
    }
  }

  removePeer(remotePeerId: string) {
    const pc = this.peers.get(remotePeerId);
    if (pc) {
      try {
        pc.close();
      } catch {}
      this.peers.delete(remotePeerId);
    }
    this.pendingCandidates.delete(remotePeerId);
    const audio = this.audioElements.get(remotePeerId);
    if (audio) {
      audio.srcObject = null;
      this.audioElements.delete(remotePeerId);
    }
  }

  private getOrCreatePeerConnection(remotePeerId: string): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') return null;
    const existing = this.peers.get(remotePeerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal(remotePeerId, { type: 'candidate', candidate: ev.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed' ||
        pc.connectionState === 'disconnected'
      ) {
        if (this.peers.get(remotePeerId) === pc) {
          this.removePeer(remotePeerId);
        }
      }
    };

    pc.ontrack = (ev) => {
      if (typeof document === 'undefined') return;
      const stream = ev.streams?.[0];
      if (!stream) return;
      let audio = this.audioElements.get(remotePeerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        this.audioElements.set(remotePeerId, audio);
      }
      audio.srcObject = stream;
    };

    this.peers.set(remotePeerId, pc);
    return pc;
  }

  private async initiateOffer(remotePeerId: string) {
    const pc = this.getOrCreatePeerConnection(remotePeerId);
    if (!pc) return;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.sendSignal(remotePeerId, { type: 'offer', sdp: offer.sdp });
  }

  private async flushPendingCandidates(remotePeerId: string, pc: RTCPeerConnection) {
    const queued = this.pendingCandidates.get(remotePeerId);
    if (!queued || queued.length === 0) return;
    this.pendingCandidates.delete(remotePeerId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(cand);
      } catch {}
    }
  }

  async handleSignal(fromPeerId: string, signal: any) {
    if (!this.active || !signal) return;
    try {
      if (signal.type === 'offer') {
        const existing = this.peers.get(fromPeerId);
        if (existing && existing.signalingState !== 'stable') {
          try {
            await existing.setLocalDescription({ type: 'rollback' });
          } catch {
            this.removePeer(fromPeerId);
          }
        }
      }
      const pc = this.getOrCreatePeerConnection(fromPeerId);
      if (!pc) return;

      if (signal.type === 'offer' && signal.sdp) {
        await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        await this.flushPendingCandidates(fromPeerId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignal(fromPeerId, { type: 'answer', sdp: answer.sdp });
      } else if (signal.type === 'answer' && signal.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
          await this.flushPendingCandidates(fromPeerId, pc);
        }
      } else if (signal.type === 'candidate' && signal.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(signal.candidate);
        } else {
          const list = this.pendingCandidates.get(fromPeerId) || [];
          list.push(signal.candidate);
          this.pendingCandidates.set(fromPeerId, list);
        }
      }
    } catch {
      // Ignore transient signaling race errors
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.muted;
      }
    }
    if (this.active) {
      this.onStateBroadcast(true, this.muted);
    }
    return this.muted;
  }

  leave() {
    this.joinGeneration += 1;
    this.active = false;
    this.muted = false;
    for (const pc of this.peers.values()) {
      try {
        pc.close();
      } catch {}
    }
    this.peers.clear();
    this.pendingCandidates.clear();
    for (const audio of this.audioElements.values()) {
      audio.srcObject = null;
    }
    this.audioElements.clear();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.onStateBroadcast(false, false);
  }
}
