<!--
 * @Author: huanghuanrong
 * @Date: 2026-08-11 15:23:04
 * @LastEditTime: 2026-08-13 16:47:53
 * @LastEditors: huanghuanrong
 * @Description: 文件描述
 * @FilePath: \vue-app\src\components\TopBar.vue
-->
<script setup lang="ts">
defineProps<{ is3d: boolean; orbitOn: boolean }>();
const emit = defineEmits<{
  (e: "switchMode", mode: "2d" | "3d"): void;
  (e: "toggleOrbit"): void;
}>();
</script>

<template>
  <div class="top-bar">
    <h1>MapLibre GIS<span class="badge">v1.0 Open Source</span></h1>
    <div style="margin-left: 16px; display: flex; gap: 4px;">
      <button
        class="mode-btn"
        :class="{ active: is3d && orbitOn }"
        :disabled="!is3d"
        @click="emit('toggleOrbit')"
      >
        <i class="mdi mdi-orbit" style="margin-right: 4px;"></i>
        {{ orbitOn ? "停止旋转" : "全向旋转" }}
      </button>
    </div>
    <div class="mode-toggle">
      <button class="mode-btn" :class="{ active: !is3d }" @click="emit('switchMode', '2d')">2D 地图</button>
      <button class="mode-btn" :class="{ active: is3d }" @click="emit('switchMode', '3d')">3D 地图</button>
    </div>
  </div>
</template>
