import { defineStore } from "pinia";
import { ref, shallowRef } from "vue";
import type { Map as MaplibreMap } from "maplibre-gl";
import { BASE_LAYERS } from "@/config/baseLayers";
import type { BaseLayerKey } from "@/types/gis";
export const useMapStore = defineStore("map", () => {
  const map = shallowRef<MaplibreMap | null>(null);
  const isReady = ref(false);
  const is3D = ref(false);
  const baseLayer = ref<BaseLayerKey>("offline");
  const orbitOn = ref(false);
  function setBaseLayer(key: BaseLayerKey) {
    if (!map.value || !BASE_LAYERS[key]) return;
    baseLayer.value = key;
    map.value.setStyle(BASE_LAYERS[key] as any);
  }
  return { map, isReady, is3D, baseLayer, orbitOn, setBaseLayer };
}, { persist: { pick: ["baseLayer", "is3D"] } });