<script setup lang="ts">
import { computed } from "vue";
import type { useRealtime } from "@/composables/useRealtime";
type RT = ReturnType<typeof useRealtime>;
const props = defineProps<{ realtime: RT }>();
defineEmits<{ (e: "clear"): void }>();

const statusClass = computed(() => props.realtime.connected.value ? "live" : "paused");
const pointsClass = computed(() => props.realtime.points.value.length >= 5000 ? "danger" : (props.realtime.points.value.length >= 2000 ? "warn" : "success"));
const fpsClass = computed(() => props.realtime.fps.value >= 30 ? "success" : (props.realtime.fps.value >= 15 ? "warn" : "danger"));

function fmtTime(ts: number | null) { return ts ? new Date(ts).toLocaleTimeString() : "--"; }
</script>

<template>
  <div class="info-card realtime-panel">
    <div class="info-card-header">
      <i class="mdi mdi-broadcast"></i>实时数据
      <span style="margin-left:auto;font-size:11px;color:var(--gray-600)">
        <span class="badge-dot" :class="statusClass"></span>{{ props.realtime.connected.value ? "运行中" : "已停止" }}
      </span>
    </div>
    <div class="info-card-body">
      <div class="stat-row"><span>数据源</span><span class="v">{{ props.realtime.source.value }}</span></div>
      <div class="stat-row"><span>渲染策略</span><span class="v" :class="props.realtime.useDeckGl.value ? 'warn' : 'success'">{{ props.realtime.useDeckGl.value ? 'deck.gl' : 'MapLibre setData' }}</span></div>
      <div class="stat-row"><span>实时点数</span><span class="v" :class="pointsClass">{{ props.realtime.points.value.length.toLocaleString() }}</span></div>
      <div class="stat-row"><span>推送频率</span><span class="v" :class="fpsClass">{{ props.realtime.fps.value }} fps</span></div>
      <div class="stat-row"><span>吞吐</span><span class="v">{{ (props.realtime.bytesPerSec.value / 1024).toFixed(1) }} KB/s</span></div>
      <div class="stat-row"><span>最近更新</span><span class="v">{{ fmtTime(props.realtime.lastUpdate.value) }}</span></div>

      <div class="controls-row">
        <select class="input-mini" v-model="props.realtime.source.value">
          <option value="mock">模拟数据</option>
          <option value="websocket">WebSocket</option>
        </select>
        <input class="input-mini" v-model="props.realtime.wsUrl.value" placeholder="ws://host/path" v-show="props.realtime.source.value === 'websocket'" />
      </div>
      <div class="controls-row">
        <label style="font-size:11px">点数</label>
        <input type="number" class="input-mini" v-model.number="props.realtime.targetCount.value" min="10" max="200000" step="100" style="width:90px" />
        <button class="btn-mini primary" @click="props.realtime.rescale(props.realtime.targetCount.value)">应用</button>
      </div>
      <div class="controls-row">
        <button v-if="!props.realtime.connected.value" class="btn-mini primary" @click="props.realtime.start()">开始</button>
        <button v-else class="btn-mini danger" @click="props.realtime.stop()">停止</button>
        <button class="btn-mini" @click="$emit('clear')">清空点位</button>
      </div>
      <div class="controls-row">
        <label style="font-size:11px">
          <input type="checkbox" v-model="props.realtime.autoSwitch.value" /> 自动按阈值切换
        </label>
        <button class="btn-mini" v-if="!props.realtime.useDeckGl.value" @click="props.realtime.toggleDeck(true)">强制 deck.gl</button>
        <button class="btn-mini" v-else @click="props.realtime.toggleDeck(false)">强制 setData</button>
      </div>
      <div v-if="props.realtime.statusMessage.value" style="font-size:11px;color:var(--gray-600);margin-top:6px">
        {{ props.realtime.statusMessage.value }}
      </div>
    </div>
  </div>
</template>
