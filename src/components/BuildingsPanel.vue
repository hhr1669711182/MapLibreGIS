<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { useBuildings } from "@/composables/useBuildings";
type B = ReturnType<typeof useBuildings>;
const props = defineProps<{ buildings: B }>();

const statusClass = computed(() => props.buildings.loading.value ? "warn" : (props.buildings.error.value ? "danger" : "success"));
const count = computed(() => props.buildings.features.value.length);

const lastBbox = ref<[number, number, number, number] | null>(null);
const _map = computed(() => (props.buildings as unknown as { map?: { value: unknown } }).map);

function fmt(ts: number | null) { return ts ? new Date(ts).toLocaleTimeString() : "--"; }

function setMode(viewport: boolean) {
  props.buildings.useViewport.value = viewport;
  props.buildings.load();
}
</script>

<template>
  <div class="info-card">
    <div class="info-card-header">
      <i class="mdi mdi-city"></i>3D 建筑（GeoServer）
      <span style="margin-left:auto;font-size:11px;color:var(--gray-600)">
        <span class="badge-dot" :class="statusClass === 'success' ? 'live' : (statusClass === 'warn' ? 'paused' : 'error')"></span>
        {{ buildings.loading.value ? '加载中' : (buildings.error.value ? '失败' : '已加载') }}
      </span>
    </div>
    <div class="info-card-body">
      <div class="stat-row"><span>建筑数量</span><span class="v">{{ count }}</span></div>
      <div class="stat-row"><span>3D 模式</span><span class="v" :class="buildings.is3D.value ? 'success' : ''">{{ buildings.is3D.value ? '已开启（数据已加载）' : '未开启（切到 3D 触发加载）' }}</span></div>
      <div class="stat-row"><span>默认层高</span><span class="v">{{ buildings.floorHeight.value }} 米/层</span></div>
      <div class="stat-row"><span>最近加载</span><span class="v">{{ fmt(buildings.lastFetchAt.value) }}</span></div>
      <div class="stat-row" v-if="buildings.error.value"><span>错误</span><span class="v danger">{{ buildings.error.value }}</span></div>

      <div class="controls-row">
        <button class="btn-mini" :class="{ primary: buildings.useViewport.value }" @click="setMode(true)">视口查询</button>
        <button class="btn-mini" :class="{ primary: !buildings.useViewport.value }" @click="setMode(false)">全量加载</button>
      </div>
      <div class="controls-row">
        <button class="btn-mini primary" :disabled="buildings.loading.value" @click="buildings.load()">
          {{ buildings.loading.value ? '加载中…' : '手动刷新' }}
        </button>
        <button class="btn-mini" @click="buildings.flyToSelected" :disabled="!buildings.selected.value">定位选中</button>
        <button class="btn-mini" @click="buildings.clearSelection" :disabled="!buildings.selected.value">清除选中</button>
      </div>

      <div class="controls-row">
        <label style="font-size:11px">层高(m)</label>
        <input type="number" class="input-mini" min="1" max="20" step="0.5"
               v-model.number="buildings.floorHeight.value"
               @change="buildings.setFloorHeightMeters(buildings.floorHeight.value)"
               style="width:80px" />
        <button class="btn-mini" @click="buildings.setFloorHeightMeters(3)">3m</button>
        <button class="btn-mini" @click="buildings.setFloorHeightMeters(2.8)">2.8m</button>
      </div>

      <div v-if="buildings.selected.value" style="margin-top:6px;font-size:12px;background:var(--gray-100);padding:6px;border-radius:4px">
        <div><strong>{{ buildings.selected.value.name ?? buildings.selected.value.id }}</strong></div>
        <div>层数：{{ buildings.selected.value.floors }}</div>
        <div>高度：{{ buildings.selected.value.heightMeters }} 米</div>
        <div style="font-size:11px;color:var(--gray-600);word-break:break-all">
          {{ buildings.selected.value.lngLat[0].toFixed(5) }}, {{ buildings.selected.value.lngLat[1].toFixed(5) }}
        </div>
      </div>
    </div>
  </div>
</template>
