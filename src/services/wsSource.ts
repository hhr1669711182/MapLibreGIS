import type { RealtimePoint } from "@/types/gis";
import type { RealtimeSourceHandle } from "./realtimeSource";

export interface WsSourceOptions {
  url: string;
  topic?: string;
  maxBackoffMs?: number;
}

interface ServerMessage {
  type?: string;
  topic?: string;
  features?: RealtimePoint[];
  feature?: RealtimePoint;
}

/**
 * Realtime WebSocket data source.
 * Server is expected to push messages like:
 *   { type: "features", features: RealtimePoint[] }  // batch / full snapshot
 *   { type: "update",   feature: RealtimePoint }     // single point update
 * Client sends { type: "subscribe", topic } on open.
 */
export class WsRealtimeSource implements RealtimeSourceHandle {
  readonly source = "websocket" as const;
  private ws: WebSocket | null = null;
  private cache = new Map<string, RealtimePoint>();
  private listeners: Set<(points: RealtimePoint[]) => void> = new Set();
  private opts: Required<WsSourceOptions>;
  private retries = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private bytesWindow: number[] = [];

  constructor(options: WsSourceOptions) {
    this.opts = { topic: "realtime.points", maxBackoffMs: 15000, ...options };
  }

  seed(_count: number, _center?: [number, number]): RealtimePoint[] {
    return Array.from(this.cache.values());
  }

  start(onMessage: (points: RealtimePoint[]) => void): void {
    if (this.running) return;
    this.running = true;
    this.listeners.add(onMessage);
    this.connect();
  }

  stop(): void {
    this.running = false;
    this.listeners.clear();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.ws) { try { this.ws.close(); } catch { /* noop */ } this.ws = null; }
  }

  isRunning(): boolean { return this.running; }

  getBytesPerSec(): number {
    if (this.bytesWindow.length === 0) return 0;
    const sum = this.bytesWindow.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.bytesWindow.length);
  }

  private connect(): void {
    if (!this.running) return;
    try { this.ws = new WebSocket(this.opts.url); }
    catch (e) { console.warn("[ws] connect failed", e); this.scheduleReconnect(); return; }
    this.ws.onopen = () => { this.retries = 0; this.send({ type: "subscribe", topic: this.opts.topic }); };
    this.ws.onmessage = (evt) => {
      const text = typeof evt.data === "string" ? evt.data : "";
      this.bytesWindow.push(text.length);
      if (this.bytesWindow.length > 30) this.bytesWindow.shift();
      let msg: ServerMessage | null = null;
      try { msg = JSON.parse(text) as ServerMessage; } catch { return; }
      if (!msg) return;
      if (msg.type === "features" && Array.isArray(msg.features)) {
        for (const f of msg.features) if (f.properties?.id) this.cache.set(f.properties.id, f);
        this.emit();
      } else if (msg.type === "update" && msg.feature?.properties?.id) {
        this.cache.set(msg.feature.properties.id, msg.feature);
        this.emit();
      }
    };
    this.ws.onerror = () => { /* handled by onclose */ };
    this.ws.onclose = () => { this.ws = null; this.scheduleReconnect(); };
  }

  private scheduleReconnect(): void {
    if (!this.running) return;
    const delay = Math.min(1000 * 2 ** this.retries, this.opts.maxBackoffMs);
    this.retries++;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send(JSON.stringify(payload)); } catch { /* noop */ }
    }
  }

  private emit(): void {
    const arr = Array.from(this.cache.values());
    for (const cb of this.listeners) cb(arr);
  }
}
