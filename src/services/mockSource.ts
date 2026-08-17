import type { RealtimePoint, RealtimePointProperties } from '@/types/gis';
import type { RealtimeSourceHandle } from './realtimeSource';

interface MutablePoint {
  lng: number; lat: number; vx: number; vy: number;
  props: RealtimePointProperties;
}

const PREFAB: Pick<RealtimePointProperties, 'status' | 'speed'> = {
  status: 'online', speed: 0
};

const NAMES = ['车辆', '无人机', '传感器', '巡检员', '摄像头', '充电桩', '环境站', '井盖'] as const;
const STATUS: RealtimePointProperties['status'][] = ['online', 'online', 'online', 'online', 'warning', 'offline'];

function pick<T>(arr: readonly T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function makePoint(lng: number, lat: number, idx: number): MutablePoint {
  const vx = (Math.random() - 0.5) * 0.0008;
  const vy = (Math.random() - 0.5) * 0.0008;
  return {
    lng, lat, vx, vy,
    props: {
      ...PREFAB,
      id: `pt-${idx.toString().padStart(5, '0')}`,
      name: `${pick(NAMES)}-${(idx + 1).toString().padStart(3, '0')}`,
      value: Number((Math.random() * 100).toFixed(1)),
      speed: 0,
      updatedAt: Date.now()
    }
  };
}

/** Default center: Shenzhen Software Park Phase 1 */
export const MOCK_DEFAULT_CENTER: [number, number] = [113.9469, 22.5390];

export class MockRealtimeSource implements RealtimeSourceHandle {
  readonly source = 'mock' as const;
  private points: MutablePoint[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private bytesWindow: number[] = [];
  private center: [number, number] = MOCK_DEFAULT_CENTER;

  seed(count: number, center?: [number, number]): RealtimePoint[] {
    this.center = center ?? MOCK_DEFAULT_CENTER;
    this.points = [];
    for (let i = 0; i < count; i++) {
      const lng = this.center[0] + (Math.random() - 0.5) * 0.05;
      const lat = this.center[1] + (Math.random() - 0.5) * 0.05;
      this.points.push(makePoint(lng, lat, i));
    }
    return this.snapshot();
  }

  start(onMessage: (points: RealtimePoint[]) => void): void {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      for (const p of this.points) {
        p.lng += p.vx; p.lat += p.vy;
        if (p.lng < 113.90 || p.lng > 113.99) p.vx *= -1;
        if (p.lat < 22.50 || p.lat > 22.58) p.vy *= -1;
        p.props.value = Math.max(0, Math.min(100, p.props.value + (Math.random() - 0.5) * 2));
        p.props.speed = Math.hypot(p.vx, p.vy) * 111_000;
        p.props.status = pick(STATUS);
        p.props.updatedAt = Date.now();
      }
      const snap = this.snapshot();
      this.bytesWindow.push(snap.length * 120);
      if (this.bytesWindow.length > 10) this.bytesWindow.shift();
      onMessage(snap);
    }, 1000);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.running = false;
  }

  isRunning(): boolean { return this.running; }

  getBytesPerSec(): number {
    if (this.bytesWindow.length === 0) return 0;
    const sum = this.bytesWindow.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.bytesWindow.length);
  }

  private snapshot(): RealtimePoint[] {
    return this.points.map(p => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { ...p.props }
    }));
  }
}