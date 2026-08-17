import { defineStore } from "pinia";
import { ref } from "vue";
import type { RealtimeSource } from "@/types/gis";
export const useRealtimeStore = defineStore("realtime", () => {
  const source = ref<RealtimeSource>("mock");
  const wsUrl = ref("ws://localhost:8080/realtime");
  const targetCount = ref(2000);
  const autoSwitch = ref(true);
  const useDeckGl = ref(false);
  return { source, wsUrl, targetCount, autoSwitch, useDeckGl };
}, { persist: { pick: ["source", "wsUrl", "targetCount"] } });