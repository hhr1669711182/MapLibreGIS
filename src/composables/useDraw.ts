/**
 * useDraw: native maplibre-gl + @turf drawing/measuring.
 *
 * Implements (all via GeoJSON source + turf):
 *   - point / line / polygon / circle / rectangle / text / freehand
 *   - measure distance / area
 *   - select / remove / clearAll
 *   - import / export GeoJSON
 *
 * No external draw plugin required, no peer-dep mismatch, no CORS issues.
 */
import { ref, computed, onBeforeUnmount, watch, type Ref } from "vue";
import { useMapStore } from "@/stores/map";
import { useDrawStore } from "@/stores/draw";
import type { Map as MaplibreMap } from "maplibre-gl";
import * as turf from "@turf/turf";
import type { Feature, FeatureCollection, Polygon, MultiPolygon } from "geojson";

export type DrawKind =
  | "point" | "line" | "polygon" | "circle" | "rect" | "text" | "freehand"
  | "select" | "remove";

export type MeasureKind = "distance" | "area";

export interface UseDrawOptions {
  map?: Ref<MaplibreMap | null>;
  isReady?: Ref<boolean>;
  debug?: boolean;
}

const SRC = "draw-source";
const L_FILL = "draw-fill";
const L_LINE = "draw-line";
const L_POINT = "draw-point";
const L_LABEL = "draw-label";

interface DrawProps { id?: string; kind?: string; [k: string]: unknown; }
type DrawFeature = any;
// minimal shape for turf helpers
type GeoJsonLineFeaturePoint = { type: "Point"; coordinates: [number, number] };
type GeoJsonLineFeatureLine = { type: "LineString"; coordinates: [number, number][] };

export function useDraw(options: UseDrawOptions = {}) {
  const mapStore = useMapStore();
  const drawStore = useDrawStore();
  const map = options.map || (computed(() => mapStore.map) as unknown as Ref<MaplibreMap | null>);
  const isReady = options.isReady || (computed(() => mapStore.isReady) as unknown as Ref<boolean>);
  const ready = ref(false);
  const activeKind = ref<DrawKind | MeasureKind | null>(null);
  const featureCount = ref(0);
  const lastError = ref<string | null>(null);

  let mapRef: MaplibreMap | null = null;
  let installed = false;
  let drawing: DrawKind | MeasureKind | null = null;
  let currentPoints: [number, number][] = [];
  let currentCenter: [number, number] | null = null;
  let currentRadiusKm = 0.2;
  let previewFeatures: DrawFeature[] = [];
  let selectedId: string | null = null;

  const log = (...a: unknown[]) => { if (options.debug) console.debug("[draw]", ...a); };

  function uid() { return "f-" + Math.random().toString(36).slice(2, 10); }

  function emitCollection() {
    const fc: FeatureCollection = { type: "FeatureCollection", features: features.value };
    const src = mapRef!.getSource(SRC) as any;
    src?.setData?.(fc);
    featureCount.value = features.value.length;
  }

  const features = ref<DrawFeature[]>([]);

  function install(m: MaplibreMap) { if (installed) return; mapRef = m;
    if (!m.getSource(SRC)) {
      m.addSource(SRC, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] }
      });
    }
    if (!m.getLayer(L_FILL)) {
      m.addLayer({
        id: L_FILL,
        type: "fill",
        source: SRC,
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": "#1a73e8", "fill-opacity": 0.18 }
      });
    }
    if (!m.getLayer(L_LINE)) {
      m.addLayer({
        id: L_LINE,
        type: "line",
        source: SRC,
        paint: {
          "line-color": [
            "case",
            ["boolean", ["feature-state", "selected"], false], "#ff7043",
            "#1a73e8"
          ],
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false], 3,
            2
          ]
        }
      });
    }
    if (!m.getLayer(L_POINT)) {
      m.addLayer({
        id: L_POINT,
        type: "circle",
        source: SRC,
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 6,
          "circle-color": "#1a73e8",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2
        }
      });
    }
    if (!m.getLayer(L_LABEL)) {
      m.addLayer({
        id: L_LABEL,
        type: "symbol",
        source: SRC,
        layout: {
          "text-field": ["coalesce", ["get", "label"], ""],
          "text-size": 12,
          "text-anchor": "top",
          "text-offset": [0, 0.6],
          "text-allow-overlap": false
        },
        paint: {
          "text-color": "#1a1a2e",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.5
        }
      });
    }

    m.on("click", L_FILL, onClickFeature);
    m.on("click", L_LINE, onClickFeature);
    m.on("click", L_POINT, onClickFeature);
    m.on("click", onBgClick);
    m.getCanvas().style.cursor = "";

    installed = true;
    ready.value = true;
    log("installed (native maplibre)");
  }

  function onClickFeature(e: any) {
    const f = e.features?.[0];
    if (!f) return;
    const id = (f.properties?.id ?? f.id) as string;
    if (activeKind.value === "remove") {
      removeById(id);
      return;
    }
    selectFeature(id);
  }

  function onBgClick() {
    if (activeKind.value === "remove") {
      return;
    }
    clearSelection();
  }

  function selectFeature(id: string) {
    if (!map) return;
    if (selectedId && selectedId !== id) {
      mapRef!.setFeatureState({ source: SRC, id: selectedId }, { selected: false });
    }
    selectedId = id;
    mapRef!.setFeatureState({ source: SRC, id }, { selected: true });
  }

  function clearSelection() {
    if (!map || !selectedId) return;
    mapRef!.setFeatureState({ source: SRC, id: selectedId }, { selected: false });
    selectedId = null;
  }

  function removeById(id: string) {
    features.value = features.value.filter((f) => (f.properties as any).id !== id);
    if (selectedId === id) selectedId = null;
    emitCollection();
  }

  function clearAll() {
    features.value = [];
    selectedId = null;
    emitCollection();
    log("cleared");
  }

  function exportGeoJson(): FeatureCollection {
    return { type: "FeatureCollection", features: features.value };
  }

  function importGeoJson(fc: FeatureCollection) {
    if (!fc?.features) return;
    for (const f of fc.features) {
      const id = (f.properties as any)?.id ?? uid();
      features.value.push({ ...f, properties: { ...(f.properties as any), id, kind: (f.properties as any)?.kind ?? "imported" } });
    }
    emitCollection();
  }

  /** Push a finished feature */
  function commitFeature(feature: any, label?: string) {
    const id = uid();
    const props: any = { ...(feature.properties || {}), id, kind: feature.properties?.kind ?? "draw" };
    if (label) props.label = label;
    const geom = feature.geometry as any;
    let f: DrawFeature;
    if (geom.type === "Point") {
      f = { type: "Feature", geometry: { type: "Point", coordinates: geom.coordinates }, properties: props } as DrawFeature;
    } else if (geom.type === "LineString") {
      f = { type: "Feature", geometry: { type: "LineString", coordinates: geom.coordinates }, properties: props } as DrawFeature;
    } else if (geom.type === "Polygon") {
      f = { type: "Feature", geometry: { type: "Polygon", coordinates: geom.coordinates }, properties: props } as DrawFeature;
    } else {
      return;
    }
    features.value = [...features.value, f];
    previewFeatures = [];
    emitCollection();
    log("committed", props.kind, id);
  }

  function setMode(kind: DrawKind | MeasureKind | "off") {
    drawing = null;
    currentPoints = [];
    currentCenter = null;
    activeKind.value = kind === "off" ? null : kind;
    if (!map) return;
    if (kind === "off") {
      mapRef!.getCanvas().style.cursor = "";
      mapRef!.off("click", onMapClickDraw);
      mapRef!.off("mousemove", onMapMoveDraw);
      mapRef!.off("dblclick", onDblClickDraw);
      previewFeatures = [];
      emitCollection();
      return;
    }
    mapRef!.getCanvas().style.cursor = "crosshair";
    if (kind === "select" || kind === "remove") {
      activeKind.value = kind;
      return;
    }
    drawing = kind;
    mapRef!.on("click", onMapClickDraw);
    mapRef!.on("mousemove", onMapMoveDraw);
    mapRef!.on("dblclick", onDblClickDraw);
  }

  function onMapClickDraw(e: any) {
    if (!map) return;
    const pt: [number, number] = [e.lngLat.lng, e.lngLat.lat];
    if (drawing === "point") {
      commitFeature({ type: "Feature", geometry: { type: "Point", coordinates: pt }, properties: { kind: "point" } }, pt.join(","));
      return;
    }
    if (drawing === "circle") {
      if (!currentCenter) {
        currentCenter = pt;
      } else {
        const distKm = turf.distance(turf.point(currentCenter), turf.point(pt), { units: "kilometers" });
        currentRadiusKm = Math.max(0.01, distKm);
        const poly = turf.buffer(turf.point(currentCenter), currentRadiusKm, { units: "kilometers" });
        if (poly) commitFeature({ ...(poly as any), properties: { kind: "circle", radius_km: currentRadiusKm } }, `r=${currentRadiusKm.toFixed(2)}km`);
        currentCenter = null;
      }
      return;
    }
    if (drawing === "text") {
      const text = window.prompt("输入标注文字", "标注");
      if (text) {
        commitFeature({ type: "Feature", geometry: { type: "Point", coordinates: pt }, properties: { kind: "text", text } }, text);
      }
      setMode("off");
      return;
    }
    currentPoints.push(pt);
    if (drawing === "line" && currentPoints.length === 2) {
      const ls: any = turf.lineString(currentPoints);
      commitFeature({ ...ls, properties: { kind: "line" } }, `${turf.length(ls, { units: "kilometers" }).toFixed(2)} km`);
      currentPoints = [];
    }
    if ((drawing === "polygon" || drawing === "rect" || drawing === "freehand") && currentPoints.length >= 3) {
      // wait for dblclick or explicit finish
    }
    if (drawing === "rect" && currentPoints.length === 2) {
      const [a, b] = currentPoints;
      const rect = turf.bboxPolygon([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
      commitFeature({ ...(rect as any), properties: { kind: "rect" } }, "rect");
      currentPoints = [];
    }
    updatePreview();
  }

  function onDblClickDraw() {
    if (!map) return;
    if (drawing === "polygon" && currentPoints.length >= 3) {
      // close polygon
      const closed = [...currentPoints, currentPoints[0]];
      const poly: any = turf.polygon([closed]);
      commitFeature({ ...poly, properties: { kind: "polygon" } }, `${turf.area(poly).toFixed(0)} m\u00b2`);
      currentPoints = [];
    } else if (drawing === "line" && currentPoints.length >= 2) {
      const ls: any = turf.lineString(currentPoints);
      commitFeature({ ...ls, properties: { kind: "line" } }, `${turf.length(ls, { units: "kilometers" }).toFixed(2)} km`);
      currentPoints = [];
    } else if (drawing === "freehand" && currentPoints.length >= 2) {
      const ls: any = turf.lineString(currentPoints);
      commitFeature({ ...ls, properties: { kind: "freehand" } }, `freehand ${turf.length(ls, { units: "kilometers" }).toFixed(2)} km`);
      currentPoints = [];
    }
    updatePreview();
  }

  function onMapMoveDraw(e: any) {
    if (!map || currentPoints.length === 0) return;
    if (drawing === "line" || drawing === "polygon" || drawing === "freehand") {
      currentPoints = [...currentPoints.slice(0, -1), [e.lngLat.lng, e.lngLat.lat]];
      updatePreview();
    } else if (drawing === "rect" && currentPoints.length === 1) {
      updatePreview([e.lngLat.lng, e.lngLat.lat]);
    } else if (drawing === "circle" && currentCenter) {
      const distKm = turf.distance(turf.point(currentCenter), turf.point([e.lngLat.lng, e.lngLat.lat]), { units: "kilometers" });
      currentRadiusKm = Math.max(0.01, distKm);
      updatePreview([e.lngLat.lng, e.lngLat.lat]);
    }
  }

  function updatePreview(secondPoint?: [number, number]) {
    if (!map) return;
    const out: DrawFeature[] = [];
    if (drawing === "line" && currentPoints.length >= 2) {
      out.push({ type: "Feature", geometry: { type: "LineString", coordinates: currentPoints }, properties: { kind: "preview" } } as DrawFeature);
    } else if (drawing === "polygon" && currentPoints.length >= 2) {
      const closed = currentPoints.length >= 3 ? [...currentPoints, currentPoints[0]] : currentPoints;
      out.push({ type: "Feature", geometry: { type: "LineString", coordinates: closed }, properties: { kind: "preview" } } as DrawFeature);
    } else if (drawing === "freehand" && currentPoints.length >= 2) {
      out.push({ type: "Feature", geometry: { type: "LineString", coordinates: currentPoints }, properties: { kind: "preview" } } as DrawFeature);
    } else if (drawing === "rect" && currentPoints.length === 1 && secondPoint) {
      const [a, b] = [currentPoints[0], secondPoint];
      out.push({ type: "Feature", geometry: { type: "LineString", coordinates: [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]], [a[0], a[1]]] }, properties: { kind: "preview" } } as DrawFeature);
    } else if (drawing === "circle" && currentCenter) {
      const cp = secondPoint ? turf.point([(currentCenter[0] + secondPoint[0]) / 2, (currentCenter[1] + secondPoint[1]) / 2]) : turf.point(currentCenter);
      const poly = turf.buffer(turf.point(currentCenter), currentRadiusKm, { units: "kilometers" });
      if (poly) out.push({ ...(poly as any), properties: { kind: "preview" } } as DrawFeature);
      void cp;
    }
    previewFeatures = out;
    // Merge preview + committed into one source
    const src = mapRef!.getSource(SRC) as any;
    src?.setData?.({ type: "FeatureCollection", features: [...features.value, ...previewFeatures] });
  }

  // measure helpers
  function clearDrawing() {
    if (!map) return;
    currentPoints = [];
    currentCenter = null;
    previewFeatures = [];
    mapRef!.off("click", onMapClickDraw);
    mapRef!.off("mousemove", onMapMoveDraw);
    mapRef!.off("dblclick", onDblClickDraw);
    mapRef!.getCanvas().style.cursor = "";
    drawing = null;
    activeKind.value = null;
    const src = mapRef!.getSource(SRC) as any;
    src?.setData?.({ type: "FeatureCollection", features: features.value });
  }

  function tryInstall() {
    const m = map.value;
    if (m && isReady.value) install(m);
  }
  watch(featureCount, (v) => { drawStore.featureCount = v; });
  tryInstall();
  watch([map, isReady], () => tryInstall());

  onBeforeUnmount(() => {
    const m = map.value;
    if (m) {
      m.off("click", L_FILL, onClickFeature);
      m.off("click", L_LINE, onClickFeature);
      m.off("click", L_POINT, onClickFeature);
      m.off("click", onBgClick);
      m.off("click", onMapClickDraw);
      m.off("mousemove", onMapMoveDraw);
      m.off("dblclick", onDblClickDraw);
    }
    installed = false;
  });

  return {
    ready, activeKind, featureCount, lastError,
    setMode, clearAll, exportGeoJson, importGeoJson, clearDrawing
  };
}
