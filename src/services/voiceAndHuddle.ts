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
    for (const entry of TOOL_ALIASES) {
      if (entry.keywords.some((kw) => lower.includes(kw))) {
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
  private audioElements = new Map<string, HTMLAudioElement>();
  private sendSignal: (targetPeerId: string, signal: any) => void;
  private onStateBroadcast: (inHuddle: boolean, muted: boolean) => void;
  private muted = false;
  private active = false;

  constructor(
    sendSignal: (targetPeerId: string, signal: any) => void,
    onStateBroadcast: (inHuddle: boolean, muted: boolean) => void
  ) {
    this.sendSignal = sendSignal;
    this.onStateBroadcast = onStateBroadcast;
  }

  async join(remotePeerIds: string[]): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.active = true;
      this.onStateBroadcast(true, this.muted);
      return true;
    }
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.active = true;
      this.onStateBroadcast(true, this.muted);

      for (const remoteId of remotePeerIds) {
        await this.initiateOffer(remoteId);
      }
      return true;
    } catch {
      // Allow listen-only huddle participation even if mic permission is declined
      this.active = true;
      this.muted = true;
      this.onStateBroadcast(true, true);
      return true;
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

  async handleSignal(fromPeerId: string, signal: any) {
    if (!this.active || !signal) return;
    if (signal.type === 'offer') {
      const existing = this.peers.get(fromPeerId);
      if (existing && existing.signalingState !== 'stable') {
        try {
          existing.close();
        } catch {}
        this.peers.delete(fromPeerId);
      }
    }
    const pc = this.getOrCreatePeerConnection(fromPeerId);
    if (!pc) return;

    if (signal.type === 'offer' && signal.sdp) {
      await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.sendSignal(fromPeerId, { type: 'answer', sdp: answer.sdp });
    } else if (signal.type === 'answer' && signal.sdp) {
      await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
    } else if (signal.type === 'candidate' && signal.candidate) {
      await pc.addIceCandidate(signal.candidate);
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
    this.active = false;
    for (const pc of this.peers.values()) {
      try {
        pc.close();
      } catch {}
    }
    this.peers.clear();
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
