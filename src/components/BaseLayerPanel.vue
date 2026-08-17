<script setup lang="ts">
import { BASE_LAYER_OPTIONS } from '@/config/baseLayers';
import type { BaseLayerKey } from '@/types/gis';
defineProps<{ active: BaseLayerKey }>();
defineEmits<{ (e: 'pick', key: BaseLayerKey): void }>();
</script>

<template>
  <div class="info-card">
    <div class="info-card-header"><i class="mdi mdi-layers-triple"></i>底图</div>
    <div class="info-card-body">
      <div class="base-layer-grid">
        <div
          v-for="opt in BASE_LAYER_OPTIONS"
          :key="opt.key"
          class="base-layer-item"
          :class="{ active: opt.key === active }"
          @click="$emit('pick', opt.key)"
        >{{ opt.label }}</div>
      </div>
      <div class="controls-row" style="margin-top: 8px;">
        <span class="badge-dot" :class="active === 'streets' ? 'live' : 'paused'"></span>
        <span style="font-size: 11px; color: var(--gray-600)">当前: {{ active }}</span>
      </div>
    </div>
  </div>
</template>