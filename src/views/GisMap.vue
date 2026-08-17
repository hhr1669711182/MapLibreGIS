<script setup lang="ts">
import { ref } from "vue";
import TopBar from "@/components/TopBar.vue";
import ToolPanel from "@/components/ToolPanel.vue";
import BaseLayerPanel from "@/components/BaseLayerPanel.vue";
import RealtimePanel from "@/components/RealtimePanel.vue";
import BuildingsPanel from "@/components/BuildingsPanel.vue";
import OfflineLayerPanel from "@/components/OfflineLayerPanel.vue";
import MapStatus from "@/components/MapStatus.vue";
import { useMap } from "@/composables/useMap";
import { useRealtime } from "@/composables/useRealtime";
import { useBuildings } from "@/composables/useBuildings";
import { useDraw } from "@/composables/useDraw";
import { useOrbit } from "@/composables/useOrbit";
import { useMapStore } from "@/stores/map";
import { useDrawStore } from "@/stores/draw";
import { ensureRealtimeLayer, moveLayersToTop, clearRealtime } from "@/services/mapLayers";
import { ensureBuildingLayers } from "@/services/extrusionLayers";
import { BASE_LAYERS } from "@/config/baseLayers";
import { MBTILES, mbtilesTransformRequest } from "@/config/mbtiles";
import type { DrawTool } from "@/types/gis";

const mapStore = useMapStore();
const drawStore = useDrawStore();
const mapContainer = ref<HTMLElement | null>(null);

const { map, is3D, baseLayer, setBaseLayer, switchMode } = useMap({
  container: mapContainer,
  transformRequest: mbtilesTransformRequest,
  onStyleLoaded: (m) => { ensureRealtimeLayer(m); ensureBuildingLayers(m); }
});

const realtime = useRealtime();
const buildings = useBuildings();
const draw = useDraw();
const orbit = useOrbit({ mapInstance: mapStore.map, isReady: mapStore.isReady, degPerSec: 8, pitchMin: 0, pitchMax: 60 });

function onZoomWorld() { map.value && map.value.flyTo({ center: [0, 20], zoom: 1.5 }); }
function onClearRealtime() { if (map.value) clearRealtime(map.value); }
function onToolPick(t: string) {
  if (drawStore.activeTool === t) { drawStore.activeTool = null; draw.setMode("off"); return; }
  drawStore.activeTool = t as DrawTool;
  draw.setMode(t as never);
}
function onClearAll() { draw.clearAll(); drawStore.activeTool = null; draw.setMode("off"); }
function onExport() {
  const fc = draw.exportGeoJson();
  const blob = new Blob([JSON.stringify(fc, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "drawn-features-" + Date.now() + ".geojson";
  a.click(); URL.revokeObjectURL(a.href);
}
function onImport() {
  const input = document.createElement("input");
  input.type = "file"; input.accept = ".geojson,.json,application/json";
  input.onchange = async () => {
    const file = input.files && input.files[0]; if (!file) return;
    try { draw.importGeoJson(JSON.parse(await file.text())); } catch (e) { console.error(e); }
  };
  input.click();
}
function onToggleOrbit() {
  if (orbit.running.value) { orbit.stop(); mapStore.orbitOn = false; }
  else { orbit.start(); mapStore.orbitOn = true; }
}
function onFlyTo(lngLat: [number, number], zoom: number) { map.value && map.value.flyTo({ center: lngLat, zoom, duration: 1200 }); }
function onLoadOffline() {
  const m = map.value; if (!m) return;
  m.setStyle(BASE_LAYERS.offline as any);
  m.once("styledata", () => { m.flyTo({ center: MBTILES.shenzhenCenter, zoom: 13 }); });
}
function onSwitchMode(mode: "2d" | "3d") {
  switchMode(mode);
  if (mode === "3d") { map.value && map.value.easeTo({ pitch: 60, duration: 600 }); buildings.switch3D(true); }
  else {
    buildings.switch3D(false);
    if (orbit.running.value) { orbit.stop(); mapStore.orbitOn = false; }
  }
}
</script>

<template>
  <div id="map" ref="mapContainer" class="w-full h-full"></div>
  <TopBar :is3d="is3D" :orbit-on="mapStore.orbitOn" @switch-mode="onSwitchMode" @toggle-orbit="onToggleOrbit" />
  <ToolPanel :active="drawStore.activeTool" @pick="onToolPick" @zoom-world="onZoomWorld" @clear="onClearAll" @export="onExport" @import="onImport" />
  <div class="right-panel fixed top-3 right-3 flex flex-col gap-2 z-10">
    <OfflineLayerPanel :map-instance="map" @fly-to="onFlyTo" @load-offline="onLoadOffline" />
    <BaseLayerPanel :active="baseLayer" @pick="setBaseLayer" />
    <BuildingsPanel :buildings="buildings" />
    <RealtimePanel :realtime="realtime" @clear="onClearRealtime" />
  </div>
  <MapStatus :map="map" :is-ready="mapStore.isReady" />
</template>