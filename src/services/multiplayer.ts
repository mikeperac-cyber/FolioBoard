import type { CanvasElement, RemotePeer, UserProfile, Viewport } from '../types/whiteboard';

export type SyncMessage =
  | { type: 'room-init'; roomId: string; elements: CanvasElement[]; peers: RemotePeer[] }
  | { type: 'peer-join'; peer: RemotePeer }
  | { type: 'peer-leave'; peerId: string }
  | {
      type: 'cursor';
      peerId: string;
      name: string;
      color: string;
      x: number;
      y: number;
      chatText?: string;
      selectedIds?: string[];
      viewport?: Viewport;
    }
  | { type: 'element-upsert'; peerId: string; element: CanvasElement }
  | { type: 'elements-batch'; peerId: string; elements: CanvasElement[]; replaceAll?: boolean }
  | { type: 'element-delete'; peerId: string; ids: string[] }
  | { type: 'rtc-signal'; peerId: string; targetPeerId: string; signal: any }
  | { type: 'huddle-state'; peerId: string; inHuddle: boolean; muted: boolean };

export type SyncTransport = 'websocket' | 'broadcast-channel';

export function shouldSyncBoardOnPeerJoin(
  transport: SyncTransport,
  isWebSocketConnected: boolean
): boolean {
  return transport === 'broadcast-channel' && !isWebSocketConnected;
}

export interface MultiplayerCallbacks {
  onInitRoom: (elements: CanvasElement[], peers: RemotePeer[]) => void;
  onPeerJoin: (peer: RemotePeer, transport: SyncTransport) => void;
  onPeerLeave: (peerId: string) => void;
  onRemoteCursor: (peer: RemotePeer) => void;
  onElementUpsert: (element: CanvasElement) => void;
  onElementsBatch: (elements: CanvasElement[], replaceAll: boolean) => void;
  onElementDelete: (ids: string[]) => void;
  onConnectionChange: (status: 'connected' | 'local-tab-sync' | 'connecting') => void;
  onRtcSignal?: (fromPeerId: string, signal: any) => void;
  onHuddleState?: (peerId: string, inHuddle: boolean, muted: boolean) => void;
}

export class MultiplayerSessionClient {
  private roomId: string;
  private profile: UserProfile;
  private callbacks: MultiplayerCallbacks;
  private ws: WebSocket | null = null;
  private channel: BroadcastChannel | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private lastCursorSentAt = 0;
  private destroyed = false;

  constructor(roomId: string, profile: UserProfile, callbacks: MultiplayerCallbacks) {
    this.roomId = roomId;
    this.profile = profile;
    this.callbacks = callbacks;
  }

  connect() {
    this.callbacks.onConnectionChange('connecting');

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`atelier-room-${this.roomId}`);
      this.channel.onmessage = (ev) => {
        const msg = ev.data as SyncMessage;
        if (!msg || ('peerId' in msg && msg.peerId === this.profile.peerId)) return;
        this.handleMessage(msg, 'broadcast-channel');
      };
      this.channel.postMessage({
        type: 'peer-join',
        peer: {
          peerId: this.profile.peerId,
          name: this.profile.name,
          color: this.profile.color,
          x: 240,
          y: 220,
          lastSeen: Date.now(),
        },
      });
    }

    this.connectWebSocket();
  }

  private connectWebSocket() {
    if (
      this.destroyed ||
      typeof window === 'undefined' ||
      typeof WebSocket === 'undefined' ||
      window.location.protocol === 'tauri:' ||
      window.location.protocol === 'file:'
    ) {
      this.callbacks.onConnectionChange('local-tab-sync');
      return;
    }

    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        room: this.roomId,
        peerId: this.profile.peerId,
        name: this.profile.name,
        color: this.profile.color,
      });
      const wsUrl = `${proto}//${window.location.host}/ws-whiteboard?${params.toString()}`;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (!this.destroyed) {
          this.reconnectAttempts = 0;
          this.callbacks.onConnectionChange('connected');
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as SyncMessage;
          this.handleMessage(msg, 'websocket');
        } catch {}
      };

      ws.onerror = () => {
        if (!this.destroyed) {
          this.callbacks.onConnectionChange('local-tab-sync');
        }
      };

      ws.onclose = () => {
        if (!this.destroyed) {
          this.callbacks.onConnectionChange('local-tab-sync');
          if (this.reconnectAttempts < 3) {
            const delay = 3000 * Math.pow(2, this.reconnectAttempts);
            this.reconnectAttempts += 1;
            if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
            this.reconnectTimer = window.setTimeout(() => this.connectWebSocket(), delay);
          }
        }
      };
    } catch {
      this.callbacks.onConnectionChange('local-tab-sync');
    }
  }

  isWebSocketConnected(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  private handleMessage(msg: SyncMessage, transport: SyncTransport = 'broadcast-channel') {
    switch (msg.type) {
      case 'room-init':
        this.callbacks.onInitRoom(
          msg.elements || [],
          (msg.peers || []).map((p) => ({ ...p, lastSeen: Date.now() }))
        );
        break;
      case 'peer-join':
        if (msg.peer.peerId !== this.profile.peerId) {
          this.callbacks.onPeerJoin({ ...msg.peer, lastSeen: Date.now() }, transport);
        }
        break;
      case 'peer-leave':
        this.callbacks.onPeerLeave(msg.peerId);
        break;
      case 'cursor':
        if (msg.peerId !== this.profile.peerId) {
          this.callbacks.onRemoteCursor({
            peerId: msg.peerId,
            name: msg.name,
            color: msg.color,
            x: msg.x,
            y: msg.y,
            chatText: msg.chatText,
            selectedIds: msg.selectedIds,
            viewport: msg.viewport,
            lastSeen: Date.now(),
          });
        }
        break;
      case 'element-upsert':
        if (msg.peerId !== this.profile.peerId) {
          this.callbacks.onElementUpsert(msg.element);
        }
        break;
      case 'elements-batch':
        if (msg.peerId !== this.profile.peerId) {
          this.callbacks.onElementsBatch(msg.elements, Boolean(msg.replaceAll));
        }
        break;
      case 'element-delete':
        if (msg.peerId !== this.profile.peerId) {
          this.callbacks.onElementDelete(msg.ids);
        }
        break;
      case 'rtc-signal':
        if (
          msg.peerId !== this.profile.peerId &&
          msg.targetPeerId === this.profile.peerId
        ) {
          this.callbacks.onRtcSignal?.(msg.peerId, msg.signal);
        }
        break;
      case 'huddle-state':
        if (msg.peerId !== this.profile.peerId) {
          this.callbacks.onHuddleState?.(msg.peerId, msg.inHuddle, msg.muted);
        }
        break;
    }
  }

  updateProfile(profile: UserProfile) {
    this.profile = profile;
  }

  private sendRaw(msg: SyncMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return;
    }
    if (this.channel) {
      this.channel.postMessage(msg);
    }
  }

  sendCursor(
    x: number,
    y: number,
    chatText?: string,
    selectedIds?: string[],
    viewport?: Viewport
  ) {
    const now = Date.now();
    if (!chatText && now - this.lastCursorSentAt < 50) return;
    this.lastCursorSentAt = now;
    this.sendRaw({
      type: 'cursor',
      peerId: this.profile.peerId,
      name: this.profile.name,
      color: this.profile.color,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      chatText,
      selectedIds,
      viewport,
    });
  }

  sendElementUpsert(element: CanvasElement) {
    this.sendRaw({
      type: 'element-upsert',
      peerId: this.profile.peerId,
      element,
    });
  }

  sendElementsBatch(elements: CanvasElement[], replaceAll = false) {
    this.sendRaw({
      type: 'elements-batch',
      peerId: this.profile.peerId,
      elements,
      replaceAll,
    });
  }

  sendElementDelete(ids: string[]) {
    this.sendRaw({
      type: 'element-delete',
      peerId: this.profile.peerId,
      ids,
    });
  }

  sendRtcSignal(targetPeerId: string, signal: any) {
    this.sendRaw({
      type: 'rtc-signal',
      peerId: this.profile.peerId,
      targetPeerId,
      signal,
    });
  }

  sendHuddleState(inHuddle: boolean, muted: boolean) {
    this.sendRaw({
      type: 'huddle-state',
      peerId: this.profile.peerId,
      inHuddle,
      muted,
    });
  }

  disconnect() {
    this.destroyed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.channel) {
      this.channel.postMessage({ type: 'peer-leave', peerId: this.profile.peerId });
      this.channel.close();
    }
    if (this.ws) {
      this.ws.close();
    }
  }
}
