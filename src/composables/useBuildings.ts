import maplibregl from 'maplibre-gl';
﻿/**
 * useBuildings: load GeoServer building features and wire up maplibre
 * fill-extrusion layers, with click/hover selection.
 *
 * Loading model:
 *   - Data is only fetched when the map is in 3D mode (`switch3D(true)`).
 *   - While in 3D, data is re-queried (debounced) on map moveend/zoomend.
 *   - Switch back to 2D clears the GeoJSON source and keeps listeners idle.
 */
import { ref, computed, onBeforeUnmount, watch, type Ref } from 'vue';
import type { MapGeoJSONFeature } from 'maplibre-gl';
import type { Map as MaplibreMap } from "maplibre-gl";
import {
  loadEnvBuildings,
  parseFloorCount,
  viewportBbox,
  type BuildingFeature,
  type LoadBuildingsOptions
} from "@/services/wfsBuilding";
import {
  ensureBuildingLayers,
  BUILDING_LAYER_ID,
  setBuildingData,
  setSelectedBuilding,
  setHoverBuilding,
  setFloorHeight,
  DEFAULT_FLOOR_HEIGHT_M
} from "@/services/extrusionLayers";
import type { BuildingProperties } from "@/services/wfsBuilding";
import { useMapStore } from "@/stores/map";
import { useBuildingsStore } from "@/stores/buildings";

export interface SelectedBuildingInfo {
  id: string;
  name?: string;
  floors: number;
  heightMeters: number;
  properties: BuildingProperties;
  lngLat: [number, number];
}

export interface UseBuildingsOptions {
  map?: Ref<MaplibreMap | null>;
  isReady?: Ref<boolean>;
  viewportDebounceMs?: number;
  debug?: boolean;
}

export function useBuildings(options: UseBuildingsOptions = {}) {
  const mapStore = useMapStore();
  const store = useBuildingsStore();
  const map = options.map || (computed(() => mapStore.map) as unknown as Ref<MaplibreMap | null>);
  const isReady = options.isReady || (computed(() => mapStore.isReady) as unknown as Ref<boolean>);
  const features = ref<BuildingFeature[]>([]);
  const selected = ref<SelectedBuildingInfo | null>(null);
  const loading = ref(store.loading);
  const error = ref<string | null>(null);
  const lastFetchAt = ref<number | null>(store.lastFetchAt);
  const lastRequestUrl = ref<string | null>(null);
  const useViewport = ref(store.useViewport);
  const is3D = ref(false);
  const floorHeight = ref(store.floorHeight);

  let hoverId: string | null = null;
  let selectedId: string | null = null;
  let installed = false;
  let activePopup: any = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastViewportKey: string | null = null;

  const debug = options.debug ?? false;
  watch(useViewport, (v) => { store.useViewport = v; });
  watch(floorHeight, (v) => { store.floorHeight = v; });
  watch(loading, (v) => { store.loading = v; });
  watch(lastFetchAt, (v) => { store.lastFetchAt = v; });
  const log = (...args: unknown[]) => { if (debug) console.debug("[buildings]", ...args); };


function renderBuildingHtml(info: SelectedBuildingInfo): string {
  const escape = (v: unknown) => {
    const s = v === undefined || v === null ? "" : String(v);
    return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c] || c));
  };
  const rows = Object.entries(info.properties || {})
    .map(([k, v]) => `<tr><td class="k">${escape(k)}</td><td class="v">${escape(v)}</td></tr>`)
    .join("");
  return `
    <div class="building-popup">
      <button class="bp-close" type="button" aria-label="close">x</button>
      <div class="bp-header">
        <span class="bp-icon">&#x1F3E2;</span>
        <div>
          <div class="bp-title">${escape(info.name ?? info.id)}</div>
          <div class="bp-subtitle">ID: ${escape(info.id)}</div>
        </div>
      </div>
      <div class="bp-row"><span>层数</span><span class="bp-v">${info.floors}</span></div>
      <div class="bp-row"><span>高度</span><span class="bp-v">${info.heightMeters} 米</span></div>
      <div class="bp-row"><span>经度</span><span class="bp-v">${info.lngLat[0].toFixed(5)}</span></div>
      <div class="bp-row"><span>纬度</span><span class="bp-v">${info.lngLat[1].toFixed(5)}</span></div>
      <div class="bp-props">
        <div class="bp-props-title">全部字段</div>
        <table>${rows}</table>
      </div>
    </div>
    <style>
      .building-popup { position: relative; width: 300px; max-height: 320px; overflow-y: auto; box-sizing: border-box;
        background: rgba(255,255,255,0.98); border-radius: 8px; padding: 10px 12px 12px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.2); font-size: 12px; color: #1a1a2e; font-family: -apple-system, system-ui, sans-serif; }
      .building-popup .bp-close { position: absolute; top: 4px; right: 6px; border: 0; background: transparent;
        font-size: 16px; line-height: 1; cursor: pointer; color: #6c757d; width: 22px; height: 22px; }
      .building-popup .bp-close:hover { color: #1a1a2e; }
      .building-popup .bp-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
      .building-popup .bp-icon { font-size: 22px; }
      .building-popup .bp-title { font-weight: 600; font-size: 14px; }
      .building-popup .bp-subtitle { font-size: 11px; color: #6c757d; }
      .building-popup .bp-row { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px dashed #e9ecef; }
      .building-popup .bp-row .bp-v { font-weight: 600; color: #1a73e8; }
      .building-popup .bp-props { margin-top: 8px; border-top: 1px solid #e9ecef; padding-top: 6px; }
      .building-popup .bp-props-title { font-size: 10px; font-weight: 600; color: #6c757d; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 4px; }
      .building-popup table { width: 100%; font-size: 11px; border-collapse: collapse; }
      .building-popup td { padding: 2px 4px; vertical-align: top; word-break: break-all; }
      .building-popup td.k { color: #6c757d; width: 40%; }
      .building-popup td.v { font-family: ui-monospace, "Cascadia Mono", monospace; }
      .maplibregl-popup-content { padding: 0 !important; background: transparent !important; box-shadow: none !important; }
    </style>`;
}

function showBuildingPopup(map: MaplibreMap, info: SelectedBuildingInfo) {
  if (activePopup) { activePopup.remove(); activePopup = null; }
  const html = renderBuildingHtml(info);
  const PopupCtor: any = maplibregl.Popup;
  const popup = new PopupCtor({
    closeButton: false,
    closeOnClick: false,
    offset: 18,
    maxWidth: "320px",
    className: "building-popup-wrapper"
  })
    .setLngLat(info.lngLat)
    .setHTML(html)
    .addTo(map);
  activePopup = popup;
  // wire close button after the HTML is rendered
  setTimeout(() => {
    const btn = popup.getElement().querySelector(".bp-close") as HTMLButtonElement | null;
    if (btn) btn.onclick = () => { clearSelection(); };
  }, 0);
}

function removeBuildingPopup() {
  if (activePopup) { activePopup.remove(); activePopup = null; }
}

  function install(map: MaplibreMap) {
    if (installed) return;
    ensureBuildingLayers(map, { floorHeightMeters: floorHeight.value });
    map.on("styledata", () => ensureBuildingLayers(map, { floorHeightMeters: floorHeight.value }));

    map.on("click", BUILDING_LAYER_ID, (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const id = (f.properties?.building_id ?? f.id) as string | undefined;
      if (!id) return;
      const next: SelectedBuildingInfo = toSelected(f, e.lngLat);
      setSelectedBuilding(map, selectedId, id);
      selectedId = id;
      selected.value = next;
      showBuildingPopup(map, next);
    });
    map.on("mousemove", BUILDING_LAYER_ID, (e) => {
      const f = e.features?.[0];
      const id = (f?.properties?.building_id ?? f?.id) as string | undefined;
      if (!id) return;
      if (hoverId !== id) {
        setHoverBuilding(map, hoverId, id);
        hoverId = id;
      }
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", BUILDING_LAYER_ID, () => {
      setHoverBuilding(map, hoverId, null);
      hoverId = null;
      map.getCanvas().style.cursor = "";
    });

    // Re-query on viewport changes (debounced, deduped).
    map.on("moveend", () => scheduleViewportLoad());
    map.on("zoomend", () => scheduleViewportLoad());

    installed = true;
    log("installed");
  }

  function toSelected(f: MapGeoJSONFeature, lngLat: { lng: number; lat: number }): SelectedBuildingInfo {
    const props = (f.properties ?? {}) as BuildingProperties;
    const id = (props.building_id ?? f.id) as string;
    const floors = parseFloorCount(props.met_upfloors);
    return {
      id,
      name: (props.short_name as string | undefined) ?? (props.building_id as string | undefined),
      floors,
      heightMeters: floors * floorHeight.value,
      properties: props,
      lngLat: [lngLat.lng, lngLat.lat]
    };
  }

  async function load(opts: LoadBuildingsOptions = {}) {
    const maplibre = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    if (!maplibre) { log("load skipped: no map"); return; }
    if (!is3D.value) { log("load skipped: not in 3D mode"); return; }
    if (!installed) install(maplibre);
    loading.value = true; error.value = null;
    try {
      let bbox: [number, number, number, number] | undefined = opts.bbox;
      if (useViewport.value && !bbox) {
        bbox = viewportBbox(maplibre);
        const key = bbox.map((n) => n.toFixed(4)).join(",");
        if (key === lastViewportKey) {
          loading.value = false;
          log("viewport unchanged, skip");
          return;
        }
        lastViewportKey = key;
      }
      lastRequestUrl.value = bbox
        ? `viewport bbox=[${bbox.map((n) => n.toFixed(4)).join(",")}]`
        : "no bbox (full layer)";
      log("loading", lastRequestUrl.value);
      const fc = await loadEnvBuildings({ ...opts, bbox });
      features.value = fc;
      setBuildingData(maplibre, { type: "FeatureCollection", features: fc });
      lastFetchAt.value = Date.now();
      log("loaded", fc.length, "features");
    } catch (e) {
      error.value = (e as Error).message ?? String(e);
      features.value = [];
      setBuildingData(maplibre, { type: "FeatureCollection", features: [] });
      console.error("[buildings] load failed", e);
    } finally {
      loading.value = false;
    }
  }

  function clearData() {
    const maplibre = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    if (!maplibre) return;
    features.value = [];
    setBuildingData(maplibre, { type: "FeatureCollection", features: [] });
    lastFetchAt.value = null;
    lastRequestUrl.value = null;
    lastViewportKey = null;
    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
  }

  function scheduleViewportLoad() {
    if (!useViewport.value) return;
    if (!is3D.value) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    const ms = options.viewportDebounceMs ?? 350;
    debounceTimer = setTimeout(() => { load(); }, ms);
  }

  /**
   * Switch to 3D mode: triggers first load (with current viewport bbox).
   * Switch to 2D: clears data so the source is empty in 2D.
   */
  function switch3D(enable: boolean) {
    is3D.value = enable;
    const maplibre = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    if (!maplibre) return;
    if (!installed) install(maplibre);
    if (enable) {
      lastViewportKey = null;
      load();
    } else {
      clearData();
      if (selectedId) { setSelectedBuilding(maplibre, selectedId, null); selectedId = null; }
      selected.value = null;
    }
  }

  function setFloorHeightMeters(h: number) {
    floorHeight.value = h;
    const maplibre = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    if (maplibre) setFloorHeight(maplibre, h);
  }

  function clearSelection() {
    const maplibre = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    if (maplibre) setSelectedBuilding(maplibre, selectedId, null);
    selectedId = null;
    selected.value = null;
    removeBuildingPopup();
  }

  function flyToSelected() {
    const maplibre = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    const sel = selected.value;
    if (!maplibre || !sel) return;
    maplibre.flyTo({ center: sel.lngLat, zoom: Math.max(maplibre.getZoom(), 17), pitch: 60, duration: 1200 });
  }

  // Auto-install when both map and style are ready.
  function tryInstallOnReady() {
    const m = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    const ready = options.isReady ? options.isReady.value : mapStore.isReady;
    if (m && ready) install(m);
  }
  tryInstallOnReady();
  watch([map, isReady], () => tryInstallOnReady());

  onBeforeUnmount(() => {
    removeBuildingPopup();
    clearSelection();
    if (debounceTimer) clearTimeout(debounceTimer);
    const m = (options.map ? options.map.value : mapStore.map) as MaplibreMap | null;
    if (m) {
      m.off("moveend", () => scheduleViewportLoad());
      m.off("zoomend", () => scheduleViewportLoad());
    }
    hoverId = null; selectedId = null; installed = false;
  });

  return {
    features, selected, loading, error, lastFetchAt, lastRequestUrl, floorHeight, useViewport, is3D,
    load, switch3D, setFloorHeightMeters, clearSelection, flyToSelected
  };
}