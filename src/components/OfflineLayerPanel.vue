<script setup lang="ts">
import { ref } from "vue";
import { MBTILES } from "@/config/mbtiles";

defineProps<{ mapInstance: any }>();
const emit = defineEmits<{
  (e: "flyTo", lngLat: [number, number], zoom: number): void;
  (e: "loadOffline"): void;
}>();

const loading = ref(false);

function gotoShenzhen() {
  emit("flyTo", MBTILES.shenzhenCenter, 13);
}
function testLoad() {
  loading.value = true;
  emit("loadOffline");
  setTimeout(() => { loading.value = false; }, 1500);
}
</script>

<template>
  <div class="info-card">
    <div class="info-card-header">
      <i class="mdi mdi-vector-radius"></i>本地离线矢量瓦片
    </div>
    <div class="info-card-body">
      <div class="stat-row"><span>服务</span><span class="v" style="font-size:11px;word-break:break-all;">{{ MBTILES.baseUrl }}</span></div>
      <div class="stat-row"><span>图层</span><span class="v">{{ MBTILES.layer }}</span></div>
      <div class="stat-row"><span>投影</span><span class="v">EPSG:3857</span></div>
      <div class="stat-row"><span>中心</span><span class="v">{{ MBTILES.shenzhenCenter.join(', ') }}</span></div>
      <div class="controls-row">
        <button class="btn-mini primary" @click="gotoShenzhen">
          <i class="mdi mdi-map-marker-radius"></i> 飞深圳
        </button>
        <button class="btn-mini" :disabled="loading" @click="testLoad">
          <i class="mdi mdi-refresh"></i> {{ loading ? '加载中…' : '重新加载' }}
        </button>
      </div>
      <div style="font-size:11px;color:var(--gray-600);margin-top:6px;">
        maplibre 原生 raster source，{bbox-epsg-3857} 自动展开
      </div>
    </div>
  </div>
</template>
