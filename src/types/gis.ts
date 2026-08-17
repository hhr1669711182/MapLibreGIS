import type { Feature, FeatureCollection, Point, LineString, Polygon, Position } from 'geojson';

export type LngLat = [number, number];

export type BaseLayerKey = 'streets' | 'atlas' | 'cycle' | 'transport' | 'landscape' | 'outdoors' | 'satellite' | 'topo' | 'dark' | 'light' | 'positron' | 'offline';

export interface BaseLayerOption { key: BaseLayerKey; label: string; }

export type DrawTool = 'point' | 'line' | 'polygon' | 'circle' | 'rect' | 'distance' | 'area' | 'angle' | 'azimuth' | 'buffer' | 'heatmap' | null;

export interface DrawProps { id: string; coordinates: Position[]; properties: Record<string, unknown>; }

export type DrawFeature = Feature<Point | LineString | Polygon, Record<string, unknown>>;

export interface RealtimePointProperties {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'warning';
  value: number;
  speed: number;
  updatedAt: number;
  [k: string]: unknown;
}

export type RealtimePoint = Feature<Point, RealtimePointProperties>;

export type RealtimeSource = 'mock' | 'websocket';

export interface RealtimeStats {
  source: RealtimeSource;
  connected: boolean;
  points: number;
  fps: number;
  bytesPerSec: number;
  lastUpdate: number | null;
  useDeckGl: boolean;
}

export interface ReplayEvent<T = unknown> { topic: string; payload: T; }


