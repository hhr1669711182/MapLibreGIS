/**
 * useMap - owns the maplibre Map lifecycle and writes shared state to mapStore.
 *
 * External callers (other composables, components) read isReady / is3D / baseLayer
 * from useMapStore rather than passing refs around.
 */
import { shallowRef, ref, watch, onBeforeUnmount, type Ref } from "vue";
import maplibregl, { Map as MaplibreMap, type StyleSpecification, type RequestTransformFunction } from "maplibre-gl";
import { BASE_LAYERS } from "@/config/baseLayers";
import type { BaseLayerKey } from "@/types/gis";
import { useMapStore } from "@/stores/map";

export interface UseMapOptions {
  container: Ref<HTMLElement | null>;
  initialBaseLayer?: BaseLayerKey;
  transformRequest?: RequestTransformFunction;
  onStyleLoaded?: (map: MaplibreMap) => void;
}

export function useMap(options: UseMapOptions) {
  const store = useMapStore();
  const map = shallowRef<MaplibreMap | null>(store.map);
  const isReady = ref(store.isReady);
  const is3D = ref(store.is3D);
  const baseLayer = ref<BaseLayerKey>(options.initialBaseLayer || store.baseLayer);
  const cursorLngLat = ref<[number, number] | null>(null);

  function syncStore() {
    store.map = map.value;
    store.isReady = isReady.value;
    store.is3D = is3D.value;
    store.baseLayer = baseLayer.value;
  }

  watch(() => options.container.value, (el) => {
    if (!el) return;
    if (map.value) return;
    init(el);
  }, { immediate: true });

  function init(el: HTMLElement) {
    const m = new maplibregl.Map({
      container: el,
      style: BASE_LAYERS[baseLayer.value] as string | StyleSpecification,
      center: [113.9469, 22.5390],
      zoom: 16, pitch: 0, bearing: 0,
      transformRequest: options.transformRequest
    });
    m.addControl(new maplibregl.NavigationControl(), "top-left");
    m.addControl(new maplibregl.FullscreenControl(), "top-right");
    m.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    m.on("load", () => { isReady.value = true; syncStore(); options.onStyleLoaded?.(m); });
    m.on("style.load", () => { options.onStyleLoaded?.(m); });
    m.on("mousemove", (e) => { cursorLngLat.value = [e.lngLat.lng, e.lngLat.lat]; });
    map.value = m;
    syncStore();
  }

  function setBaseLayer(key: BaseLayerKey) {
    if (!map.value) return;
    baseLayer.value = key;
    map.value.setStyle(BASE_LAYERS[key] as string | StyleSpecification);
  }

  function switchMode(mode: "2d" | "3d") {
    if (!map.value) return;
    is3D.value = mode === "3d";
    map.value.easeTo({ pitch: is3D.value ? 60 : 0, bearing: is3D.value ? -20 : 0, duration: 800 });
  }

  function zoomToWorld() { map.value?.flyTo({ center: [0, 20], zoom: 1.5 }); }
  function flyTo(lng: number, lat: number, zoom = 14) { map.value?.flyTo({ center: [lng, lat], zoom }); }

  onBeforeUnmount(() => { map.value?.remove(); map.value = null; store.map = null; });

  return { map, isReady, is3D, baseLayer, cursorLngLat, setBaseLayer, switchMode, zoomToWorld, flyTo };
}
