<script setup lang="ts">
import { ref, watch } from "vue";
import type { Map as MaplibreMap } from "maplibre-gl";
const props = defineProps<{ map: MaplibreMap | null; isReady: boolean }>();
const scale = ref("");
const center = ref<[number, number] | null>(null);
const zoom = ref(0);

watch(() => props.map, (m) => {
  if (!m) return;
  m.on("move", () => {
    const c = m.getCenter();
    center.value = [c.lng, c.lat];
    zoom.value = m.getZoom();
    const meters = m.getPixelRatio() === 0 ? 0 : 40075016.686 / Math.pow(2, m.getZoom() + 8);
    scale.value = meters >= 1000 ? (meters / 1000).toFixed(1) + " km" : meters.toFixed(0) + " m";
  });
});
</script>

<template>
  <div style="position:fixed;left:50%;transform:translateX(-50%);bottom:8px;z-index:50;background:rgba(255,255,255,0.92);padding:4px 10px;border-radius:6px;font-size:12px;color:#333;display:flex;gap:14px;box-shadow:0 2px 8px rgba(0,0,0,.1)">
    <span v-if="center">经度 {{ center[0].toFixed(4) }} · 纬度 {{ center[1].toFixed(4) }}</span>
    <span v-if="center">缩放 {{ zoom.toFixed(2) }}</span>
    <span v-if="scale">比例尺 {{ scale }}</span>
  </div>
</template>
