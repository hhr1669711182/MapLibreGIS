import type { RealtimePoint, RealtimeSource, RealtimePointProperties } from '@/types/gis';

export interface RealtimeSourceHandle {
  source: RealtimeSource;
  /** 设置点总数（mock 用于一次性铺点，WS 模式下按服务器返回） */
  seed(count: number, center?: [number, number]): RealtimePoint[];
  start(onMessage: (points: RealtimePoint[]) => void): void;
  stop(): void;
  isRunning(): boolean;
  /** 推算的瞬时字节速率，由内部维护 */
  getBytesPerSec(): number;
}
