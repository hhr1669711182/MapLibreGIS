import { defineStore } from "pinia";
import { ref } from "vue";
import type { DrawTool } from "@/types/gis";
export const useDrawStore = defineStore("draw", () => {
  const activeTool = ref<DrawTool>(null);
  const featureCount = ref(0);
  return { activeTool, featureCount };
});