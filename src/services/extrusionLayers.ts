/**
 * maplibre 3D building layers (fill-extrusion).
 *
 * Layer strategy:
 *   - <SOURCE_ID>:            GeoJSONSource holding the building polygons
 *   - <SHADOW_LAYER_ID>:      fill-extrusion base (slight darker tone)
 *   - <LAYER_ID>:             fill-extrusion main faces
 *   - <OUTLINE_LAYER_ID>:     line layer for roof/perimeter highlight on hover/selection
 *
 * Height = (met_upfloors or 1) * floorHeightMeters, in map meters.
 */
import type { Map as MaplibreMap, LayerSpecification } from "maplibre-gl";
import type { BuildingCollection } from "./wfsBuilding";

export const BUILDING_SOURCE_ID = "env-buildings";
export const BUILDING_LAYER_ID = "env-buildings-extrusion";
export const BUILDING_BASE_LAYER_ID = "env-buildings-base";
export const BUILDING_OUTLINE_LAYER_ID = "env-buildings-outline";

export const DEFAULT_FLOOR_HEIGHT_M = 3;

export interface ExtrusionLayerOptions {
  floorHeightMeters?: number;
  baseColor?: string;
  highlightColor?: string;
  baseOpacity?: number;
}

const FLOOR_HEIGHT_EXPR = (h: number): unknown => [
  "*",
  ["coalesce", ["to-number", ["get", "met_upfloors"]], 1],
  h
];

export function ensureBuildingLayers(map: MaplibreMap, opts: ExtrusionLayerOptions = {}): void {
  const floorHeight = opts.floorHeightMeters ?? DEFAULT_FLOOR_HEIGHT_M;
  const baseColor = opts.baseColor ?? "#e8eef7";
  const highlight = opts.highlightColor ?? "#ff7043";

  if (!map.getSource(BUILDING_SOURCE_ID)) {
    map.addSource(BUILDING_SOURCE_ID, {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
      promoteId: "building_id"
    });
  }

  const baseLayer: LayerSpecification = {
    id: BUILDING_BASE_LAYER_ID,
    source: BUILDING_SOURCE_ID,
    type: "fill-extrusion",
    paint: {
      "fill-extrusion-color": baseColor,
      "fill-extrusion-height": FLOOR_HEIGHT_EXPR(floorHeight) as unknown as number,
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": opts.baseOpacity ?? 0.95,
      "fill-extrusion-vertical-gradient": true
    }
  };

  const mainLayer: LayerSpecification = {
    id: BUILDING_LAYER_ID,
    source: BUILDING_SOURCE_ID,
    type: "fill-extrusion",
    paint: {
      "fill-extrusion-color": [
        "case",
        ["boolean", ["feature-state", "selected"], false], highlight,
        ["boolean", ["feature-state", "hover"], false], "#ffd180",
        baseColor
      ],
      "fill-extrusion-height": FLOOR_HEIGHT_EXPR(floorHeight) as unknown as number,
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": 0.85,
      "fill-extrusion-vertical-gradient": true
    }
  };

  const outlineLayer: LayerSpecification = {
    id: BUILDING_OUTLINE_LAYER_ID,
    source: BUILDING_SOURCE_ID,
    type: "line",
    paint: {
      "line-color": [
        "case",
        ["boolean", ["feature-state", "selected"], false], highlight,
        "#5a6b85"
      ],
      "line-width": [
        "case",
        ["boolean", ["feature-state", "selected"], false], 2.5,
        0.6
      ]
    }
  };

  for (const spec of [baseLayer, mainLayer, outlineLayer]) {
    if (!map.getLayer(spec.id)) map.addLayer(spec);
  }

  // Keep buildings on top
  if (map.getLayer(BUILDING_OUTLINE_LAYER_ID)) map.moveLayer(BUILDING_OUTLINE_LAYER_ID);
  if (map.getLayer(BUILDING_BASE_LAYER_ID)) map.moveLayer(BUILDING_BASE_LAYER_ID);
  if (map.getLayer(BUILDING_LAYER_ID)) map.moveLayer(BUILDING_LAYER_ID);
}

export function setBuildingData(map: MaplibreMap, data: BuildingCollection): void {
  const src = map.getSource(BUILDING_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
  src?.setData(data);
}

export function setFloorHeight(map: MaplibreMap, floorHeightMeters: number): void {
  const expr = FLOOR_HEIGHT_EXPR(floorHeightMeters);
  for (const id of [BUILDING_LAYER_ID, BUILDING_BASE_LAYER_ID]) {
    if (map.getLayer(id)) map.setPaintProperty(id, "fill-extrusion-height", expr as unknown as number);
  }
}

export function setSelectedBuilding(map: MaplibreMap, prevId: string | null, nextId: string | null): void {
  if (prevId) map.setFeatureState({ source: BUILDING_SOURCE_ID, id: prevId }, { selected: false });
  if (nextId) map.setFeatureState({ source: BUILDING_SOURCE_ID, id: nextId }, { selected: true });
}

export function setHoverBuilding(map: MaplibreMap, prevId: string | null, nextId: string | null): void {
  if (prevId) map.setFeatureState({ source: BUILDING_SOURCE_ID, id: prevId }, { hover: false });
  if (nextId) map.setFeatureState({ source: BUILDING_SOURCE_ID, id: nextId }, { hover: true });
}