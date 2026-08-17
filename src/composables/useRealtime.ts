/**
 * useRealtime - reads source / wsUrl / targetCount / autoSwitch from realtimeStore
 * and writes runtime stats back to the store. Map is pulled from mapStore.
 */
import { ref, shallowRef, computed, onBeforeUnmount, watch, type Ref } from "vue";
import type { Map as MaplibreMap } from "maplibre-gl";
import { MockRealtimeSource } from "@/services/mockSource";
import { WsRealtimeSource } from "@/services/wsSource";
import type { RealtimeSourceHandle } from "@/services/realtimeSource";
import { rateLimit, rafThrottle } from "@/utils/throttle";
import { createDeckOverlay, type DeckOverlay } from "@/services/deckOverlay";
import { useMapStore } from "@/stores/map";
import { useRealtimeStore } from "@/stores/realtime";
import type { RealtimePoint, RealtimeStats } from "@/types/gis";

export interface UseRealtimeOptions {
  map?: Ref<MaplibreMap | null>;
  isReady?: Ref<boolean>;
  deckGlThreshold?: number;
}

export function useRealtime(options: UseRealtimeOptions = {}) {
  const mapStore = useMapStore();
  const store = useRealtimeStore();
  const map = options.map || (computed(() => mapStore.map) as unknown as Ref<MaplibreMap | null>);
  const isReady = options.isReady || (computed(() => mapStore.isReady) as unknown as Ref<boolean>);
  const deckGlThreshold = options.deckGlThreshold || 5000;

  const source = ref(store.source);
  const wsUrl = ref(store.wsUrl);
  const targetCount = ref(store.targetCount);
  const autoSwitch = ref(store.autoSwitch);
  const useDeckGl = ref(store.useDeckGl);
  const connected = ref(false);
  const points = ref<RealtimePoint[]>([]);
  const lastUpdate = ref<number | null>(null);
  const bytesPerSec = ref(0);
  const fps = ref(0);
  const statusMessage = ref("");
  const handle = shallowRef<RealtimeSourceHandle | null>(null);
  const deck = shallowRef<DeckOverlay | null>(null);
  let fpsTimer: ReturnType<typeof setInterval> | null = null;
  let frameCount = 0;
  let lastSecond = performance.now();

  function ensureDeck(): DeckOverlay | null {
    const m = map.value; if (!m) return null;
    if (deck.value) return deck.value;
    deck.value = createDeckOverlay(m); return deck.value;
  }

  const applyData = rafThrottle((arr: RealtimePoint[]) => {
    points.value = arr; lastUpdate.value = Date.now();
    const m = map.value; if (!m || !isReady.value) return;
    const shouldUseDeck = autoSwitch.value && arr.length >= deckGlThreshold;
    if (shouldUseDeck !== useDeckGl.value) {
      useDeckGl.value = shouldUseDeck;
      statusMessage.value = shouldUseDeck ? "`Points >= ${deckGlThreshold}, switching to deck.gl`" : "`Points < ${deckGlThreshold}, back to MapLibre setData`";
    }
    if (shouldUseDeck) { ensureDeck()?.setData(arr); return; }
    const src = m.getSource("realtime-points") as { setData?: (fc: unknown) => void } | undefined;
    src?.setData?.({ type: "FeatureCollection", features: arr });
  });

  const handleMessage = rateLimit((arr: RealtimePoint[]) => {
    bytesPerSec.value = handle.value?.getBytesPerSec() || 0;
    applyData(arr); frameCount++;
  }, 100);

  function pickSource(): RealtimeSourceHandle {
    return source.value === "websocket"
      ? new WsRealtimeSource({ url: wsUrl.value })
      : new MockRealtimeSource();
  }

  function start() {
    stop();
    const h = pickSource(); handle.value = h;
    const seeded = h.seed(targetCount.value);
    if (seeded.length) handleMessage(seeded);
    h.start(handleMessage);
    connected.value = true;
    statusMessage.value = source.value === "websocket" ? "`Connecting ${wsUrl}`" : "`Using mock data`";
    lastSecond = performance.now(); frameCount = 0;
    if (fpsTimer) clearInterval(fpsTimer);
    fpsTimer = setInterval(() => {
      const now = performance.now();
      fps.value = Math.round((frameCount * 1000) / Math.max(1, now - lastSecond));
      frameCount = 0; lastSecond = now;
    }, 1000);
  }

  function stop() {
    if (fpsTimer) clearInterval(fpsTimer);
    fpsTimer = null;
    handle.value?.stop(); handle.value = null;
    connected.value = false;
    statusMessage.value = "Stopped";
  }

  function rescale(n: number) {
    targetCount.value = n;
    if (!handle.value) return;
    handleMessage(handle.value.seed(n));
  }

  function toggleDeck(force?: boolean) {
    if (typeof force === "boolean") { useDeckGl.value = force; autoSwitch.value = false; return; }
    autoSwitch.value = !autoSwitch.value;
    if (!autoSwitch.value && useDeckGl.value) {
      useDeckGl.value = false;
      statusMessage.value = "Switched back to MapLibre setData";
    }
  }

  watch(source, (v) => { store.source = v; });
  watch(wsUrl, (v) => { store.wsUrl = v; });
  watch(targetCount, (v) => { store.targetCount = v; });
  watch(autoSwitch, (v) => { store.autoSwitch = v; });
  watch(useDeckGl, (v) => { store.useDeckGl = v; });

  watch(useDeckGl, (v) => {
    const m = map.value; if (!m) return;
    if (v) ensureDeck()?.setData(points.value);
    else {
      const src = m.getSource("realtime-points") as { setData?: (fc: unknown) => void } | undefined;
      src?.setData?.({ type: "FeatureCollection", features: points.value });
    }
  });

  onBeforeUnmount(() => stop());

  const stats = (): RealtimeStats => ({
    source: source.value, connected: connected.value, points: points.value.length,
    fps: fps.value, bytesPerSec: bytesPerSec.value, lastUpdate: lastUpdate.value, useDeckGl: useDeckGl.value
  });

  return { source, wsUrl, targetCount, autoSwitch, useDeckGl, connected, points, lastUpdate,
           bytesPerSec, fps, statusMessage, start, stop, rescale, toggleDeck, stats };
}
