<script setup lang="ts">
import type { DrawTool } from '@/types/gis';

type DrawPick =
  | 'point' | 'line' | 'polygon' | 'circle' | 'rect'
  | 'text' | 'freehand' | 'select' | 'remove'
  | 'distance' | 'area' | 'angle' | 'azimuth' | 'buffer' | 'heatmap';

defineProps<{ active: DrawTool }>();
const emit = defineEmits<{
  (e: 'pick', tool: DrawPick): void;
  (e: 'zoomWorld'): void;
  (e: 'clear'): void;
  (e: 'export'): void;
  (e: 'import'): void;
}>();
</script>

<template>
  <div class="tool-panel">
    <!-- 导航 -->
    <div class="tool-group">
      <div class="tool-group-label">导航</div>
      <div class="tool-row">
        <button class="tool-btn" title="全图显示" @click="emit('zoomWorld')"><i class="mdi mdi-map-outline"></i></button>
        <button class="tool-btn" title="坐标定位"><i class="mdi mdi-crosshairs-gps"></i></button>
        <button class="tool-btn" title="书签"><i class="mdi mdi-bookmark-outline"></i></button>
        <button class="tool-btn" title="图层"><i class="mdi mdi-layers-outline"></i></button>
      </div>
    </div>

    <!-- 绘制 -->
    <div class="tool-group">
      <div class="tool-group-label">绘制</div>
      <div class="tool-row">
        <button class="tool-btn" :class="{ active: active === 'point' }" title="标点" @click="emit('pick', 'point')"><i class="mdi mdi-map-marker"></i></button>
        <button class="tool-btn" :class="{ active: active === 'line' }" title="标线" @click="emit('pick', 'line')"><i class="mdi mdi-vector-line"></i></button>
        <button class="tool-btn" :class="{ active: active === 'polygon' }" title="标面" @click="emit('pick', 'polygon')"><i class="mdi mdi-vector-polygon"></i></button>
        <button class="tool-btn" :class="{ active: active === 'rect' }" title="画矩形" @click="emit('pick', 'rect')"><i class="mdi mdi-vector-rectangle"></i></button>
        <button class="tool-btn" :class="{ active: active === 'circle' }" title="画圆" @click="emit('pick', 'circle')"><i class="mdi mdi-vector-circle"></i></button>
        <button class="tool-btn" title="文本标注" @click="emit('pick', 'text')"><i class="mdi mdi-format-text"></i></button>
        <button class="tool-btn" title="自由绘制" @click="emit('pick', 'freehand')"><i class="mdi mdi-draw"></i></button>
      </div>
    </div>

    <!-- 编辑 -->
    <div class="tool-group">
      <div class="tool-group-label">编辑</div>
      <div class="tool-row">
        <button class="tool-btn" title="选择/移动" @click="emit('pick', 'select')"><i class="mdi mdi-cursor-move"></i></button>
        <button class="tool-btn" title="删除要素" @click="emit('pick', 'remove')"><i class="mdi mdi-eraser"></i></button>
        <button class="tool-btn" title="清空所有" @click="emit('clear')"><i class="mdi mdi-trash-can-outline"></i></button>
      </div>
    </div>

    <!-- 测量 -->
    <div class="tool-group">
      <div class="tool-group-label">测量</div>
      <div class="tool-row">
        <button class="tool-btn" title="测距" @click="emit('pick', 'distance')"><i class="mdi mdi-ruler"></i></button>
        <button class="tool-btn" title="测面" @click="emit('pick', 'area')"><i class="mdi mdi-shape-outline"></i></button>
        <button class="tool-btn" title="量角" @click="emit('pick', 'angle')"><i class="mdi mdi-angle-acute"></i></button>
        <button class="tool-btn" title="方位角" @click="emit('pick', 'azimuth')"><i class="mdi mdi-compass-outline"></i></button>
      </div>
    </div>

    <!-- 分析 -->
    <div class="tool-group">
      <div class="tool-group-label">分析</div>
      <div class="tool-row">
        <button class="tool-btn" title="缓冲" @click="emit('pick', 'buffer')"><i class="mdi mdi-target"></i></button>
        <button class="tool-btn" title="热力" @click="emit('pick', 'heatmap')"><i class="mdi mdi-fire"></i></button>
        <button class="tool-btn" title="导入" @click="emit('import')"><i class="mdi mdi-upload"></i></button>
        <button class="tool-btn" title="导出" @click="emit('export')"><i class="mdi mdi-download"></i></button>
      </div>
    </div>
  </div>
</template>
