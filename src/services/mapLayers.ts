/**
 * Realtime data layers.
 *
 * Layers (in z-order, lowest first):
 *   - realtime-points-halo  : circle halo (faint)
 *   - realtime-points-circle: solid circle (thin)
 *   - realtime-points-icon  : symbol with custom PNG (top-most)
 *
 * Symbol icons live in src/assets/imgs and are loaded via Vite's `?url`
 * import so the bundle ships a hashed asset URL.
 */
import type { Map as MaplibreMap } from "maplibre-gl";
import onlinePng from "@/assets/imgs/poi.png";
import warningPng from "@/assets/imgs/poi1.png";
import offlinePng from "@/assets/imgs/alarm.png";
import defaultPng from "@/assets/imgs/car.png";

export const REALTIME_SOURCE_ID = "realtime-points";
export const REALTIME_HALO_LAYER_ID = "realtime-points-halo";
export const REALTIME_CIRCLE_LAYER_ID = "realtime-points-circle";
export const REALTIME_ICON_LAYER_ID = "realtime-points-icon";

/** status -> image id */
const STATUS_IMG: Record<string, string> = {
  online: "realtime-online",
  warning: "realtime-warning",
  offline: "realtime-offline"
};
const DEFAULT_IMG = "realtime-default";

const ICONS: Array<[string, string]> = [
  [STATUS_IMG.online, onlinePng],
  [STATUS_IMG.warning, warningPng],
  [STATUS_IMG.offline, offlinePng],
  [DEFAULT_IMG, defaultPng]
];

export function ensureRealtimeLayer(map: MaplibreMap): void {
  if (!map.getSource(REALTIME_SOURCE_ID)) {
    map.addSource(REALTIME_SOURCE_ID, {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] }
    });
  }

  // Load each icon synchronously: we wait for one frame to register the
  // first matching ImageData so maplibre has something to render immediately,
  // then swap to the real image as soon as it loads.
  for (const [id, url] of ICONS) {
    if (map.hasImage(id)) continue;
    loadImage(url)
      .then((img) => {
        if (!map.hasImage(id)) {
          try { map.addImage(id, img, { sdf: false }); }
          catch (e) { console.warn("[realtime] addImage failed", id, e); }
        }
      })
      .catch((e) => console.warn("[realtime] icon load failed", id, e));
  }

  if (!map.getLayer(REALTIME_HALO_LAYER_ID)) {
    map.addLayer({
      id: REALTIME_HALO_LAYER_ID,
      type: "circle",
      source: REALTIME_SOURCE_ID,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 8, 14, 22, 18, 32],
        "circle-color": [
          "match", ["get", "status"],
          "warning", "#ffc107",
          "offline", "#dc3545",
          "#28a745"
        ],
        "circle-opacity": 0.18,
        "circle-blur": 0.7
      }
    });
  }
  if (!map.getLayer(REALTIME_CIRCLE_LAYER_ID)) {
    map.addLayer({
      id: REALTIME_CIRCLE_LAYER_ID,
      type: "circle",
      source: REALTIME_SOURCE_ID,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 1.5, 14, 4],
        "circle-color": [
          "match", ["get", "status"],
          "warning", "#ffc107",
          "offline", "#dc3545",
          "#28a745"
        ],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 0.8
      }
    });
  }
  if (!map.getLayer(REALTIME_ICON_LAYER_ID)) {
    map.addLayer({
      id: REALTIME_ICON_LAYER_ID,
      type: "symbol",
      source: REALTIME_SOURCE_ID,
      layout: {
        "icon-image": [
          "match", ["get", "status"],
          "warning", STATUS_IMG.warning,
          "offline", STATUS_IMG.offline,
          "online", STATUS_IMG.online,
          DEFAULT_IMG
        ],
        // Larger default size so icons are clearly visible.
        "icon-size": ["interpolate", ["linear"], ["zoom"], 6, 0.55, 12, 0.9, 16, 1.2, 18, 1.4],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-anchor": "center",
        "symbol-sort-key": [
          "match", ["get", "status"],
          "warning", 30,
          "offline", 20,
          10
        ]
      }
    });
  }

  // Push realtime layers on top of every other layer (highest z-index).
  moveLayersToTop(map);
}

export function moveLayersToTop(map: MaplibreMap): void {
  if (map.getLayer(REALTIME_HALO_LAYER_ID)) map.moveLayer(REALTIME_HALO_LAYER_ID);
  if (map.getLayer(REALTIME_CIRCLE_LAYER_ID)) map.moveLayer(REALTIME_CIRCLE_LAYER_ID);
  if (map.getLayer(REALTIME_ICON_LAYER_ID)) map.moveLayer(REALTIME_ICON_LAYER_ID);
}

export function clearRealtime(map: MaplibreMap): void {
  const src = map.getSource(REALTIME_SOURCE_ID) as { setData?: (fc: unknown) => void } | undefined;
  src?.setData?.({ type: "FeatureCollection", features: [] });
}

// ---- helpers ------------------------------------------------------------

async function loadImage(url: string): Promise<ImageBitmap | HTMLImageElement> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`image fetch failed: ${res.status}`);
  const blob = await res.blob();
  if (typeof createImageBitmap === "function") {
    return await createImageBitmap(blob);
  }
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(blob);
  });
}