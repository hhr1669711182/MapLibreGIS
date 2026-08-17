import { MapboxOverlay } from "@deck.gl/mapbox";
import { ScatterplotLayer } from "@deck.gl/layers";
import type { Map as MaplibreMap } from "maplibre-gl";
import type { RealtimePoint } from "@/types/gis";

export interface DeckOverlay {
  setData(points: RealtimePoint[]): void;
  remove(): void;
}

const STATUS_COLOR: Record<string, [number, number, number]> = {
  online: [40, 167, 69],
  warning: [255, 193, 7],
  offline: [220, 53, 69]
};

export function createDeckOverlay(map: MaplibreMap): DeckOverlay {
  const overlay = new MapboxOverlay({
    interleaved: false,
    layers: []
  });
  map.addControl(overlay as unknown as maplibregl.IControl);
  let current: RealtimePoint[] = [];
  function rebuild() {
    const layer = new ScatterplotLayer({
      id: "realtime-deck",
      data: current,
      getPosition: (d: RealtimePoint) => [d.geometry.coordinates[0], d.geometry.coordinates[1]],
      getFillColor: (d: RealtimePoint) => STATUS_COLOR[d.properties.status] ?? STATUS_COLOR.online,
      getRadius: (d: RealtimePoint) => Math.max(40, Math.min(400, d.properties.value * 4)),
      radiusUnits: "meters",
      radiusMinPixels: 2,
      radiusMaxPixels: 8,
      pickable: true,
      updateTriggers: { getFillColor: current, getRadius: current }
    });
    overlay.setProps({ layers: [layer] });
  }
  return {
    setData(points) { current = points; rebuild(); },
    remove() { overlay.finalize(); }
  };
}
