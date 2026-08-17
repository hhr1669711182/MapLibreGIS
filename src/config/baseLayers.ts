/**
 * Base layer style URLs.
 *
 * Note: https://demotiles.maplibre.org/*.json style URLs are no longer available
 * (404). Use the stable public styles below.
 *
 *   - Offline MBTiles (WMS): local GeoServer MVT raster tiles.
 *   - OpenFreeMap / Carto: no key, CORS-enabled.
 *   - Thunderforest: raster tiles, requires an API key (VITE_THUNDERFOREST_API_KEY).
 */
import type { StyleSpecification } from "maplibre-gl";
import type { BaseLayerKey, BaseLayerOption } from "@/types/gis";
import { mbtilesStyle } from "./mbtiles";

const THUNDERFOREST_API_KEY =
  (import.meta.env.VITE_THUNDERFOREST_API_KEY as string | undefined) ??
  "6a53e8b25d114a5e9216df5bf9b5e9c8";

const THUNDERFOREST_ATTRIBUTION =
  '&copy; <a href="https://www.thunderforest.com/">Thunderforest</a>, &copy; OpenStreetMap contributors';

function thunderforestStyle(styleName: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      thunderforest: {
        type: "raster",
        tiles: [
          `https://{b-c}.tile.thunderforest.com/${styleName}/{z}/{x}/{y}.png?apikey=${THUNDERFOREST_API_KEY}`
        ],
        tileSize: 256,
        attribution: THUNDERFOREST_ATTRIBUTION,
        maxzoom: 22
      }
    },
    layers: [
      {
        id: "thunderforest-raster",
        type: "raster",
        source: "thunderforest",
        minzoom: 0,
        maxzoom: 22
      }
    ]
  };
}

export const THUNDERFOREST_LAYERS: Record<string, StyleSpecification> = {
  atlas: thunderforestStyle("atlas"),
  cycle: thunderforestStyle("cycle"),
  transport: thunderforestStyle("transport"),
  landscape: thunderforestStyle("landscape"),
  outdoors: thunderforestStyle("outdoors"),
  transport_dark: thunderforestStyle("transport-dark"),
  spinal: thunderforestStyle("spinal-map"),
  pioneer: thunderforestStyle("pioneer")
};

export const BASE_LAYERS: Record<BaseLayerKey, string | StyleSpecification> = {
  // Offline MBTiles (WMS) — local GeoServer MVT raster
  offline: mbtilesStyle() as StyleSpecification,
  // Thunderforest (raster tiles via API key)
  atlas: THUNDERFOREST_LAYERS.atlas,
  cycle: THUNDERFOREST_LAYERS.cycle,
  transport: THUNDERFOREST_LAYERS.transport,
  landscape: THUNDERFOREST_LAYERS.landscape,
  outdoors: THUNDERFOREST_LAYERS.outdoors,
  // OpenFreeMap: open-source vector tiles, no key
  streets: "https://tiles.openfreemap.org/styles/liberty",
  // Carto basemaps (no key)
  positron: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  dark: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
  light: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  topo: "https://tiles.openfreemap.org/styles/liberty",
  // Esri World Imagery via inline StyleSpecification
  satellite: {
    version: 8,
    sources: {
      "esri-world-imagery": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        ],
        tileSize: 256,
        attribution:
          "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
      }
    },
    layers: [
      { id: "esri-world-imagery", type: "raster", source: "esri-world-imagery" }
    ]
  } as StyleSpecification
};

export const BASE_LAYER_OPTIONS: BaseLayerOption[] = [
  { key: "offline", label: "本地离线瓦片" },
  { key: "atlas", label: "Thunder Atlas" },
  { key: "streets", label: "街道" },
  { key: "satellite", label: "卫星" },
  { key: "topo", label: "地形" },
  { key: "dark", label: "深色" },
  { key: "light", label: "浅色" },
  { key: "positron", label: "Positron" }
];
