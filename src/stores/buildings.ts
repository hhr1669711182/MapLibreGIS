import { defineStore } from "pinia";
import { ref } from "vue";
export const useBuildingsStore = defineStore("buildings", () => {
  const floorHeight = ref(3);
  const useViewport = ref(true);
  const loading = ref(false);
  const lastFetchAt = ref<number | null>(null);
  return { floorHeight, useViewport, loading, lastFetchAt };
}, { persist: { pick: ["floorHeight", "useViewport"] } });