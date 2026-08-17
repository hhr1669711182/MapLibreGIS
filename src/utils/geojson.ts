import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import * as turf from '@turf/turf';

export function emptyFc<G = unknown>(): FeatureCollection<never> { return { type: 'FeatureCollection', features: [] }; }

export function makePointFeature<G>(lng: number, lat: number, props: G): Feature<Point, G> {
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: props };
}

export function bufferPolygon(lng: number, lat: number, radiusKm: number, steps = 64): Feature<Polygon> {
  return turf.buffer(turf.point([lng, lat]), radiusKm, { units: 'kilometers', steps }) as Feature<Polygon>;
}

export function formatLength(meters: number): string {
  if (meters < 1000) return `${meters.toFixed(2)} m`;
  return `${(meters / 1000).toFixed(3)} km`;
}

export function formatArea(m2: number): string {
  if (m2 < 10_000) return `${m2.toFixed(2)} m²`;
  return `${(m2 / 1_000_000).toFixed(4)} km²`;
}
