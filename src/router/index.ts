import { createRouter, createWebHashHistory, type RouteRecordRaw } from "vue-router";
import GisMap from "@/views/GisMap.vue";

export const routes: RouteRecordRaw[] = [
  { path: "/", name: "gis-map", component: GisMap, meta: { title: "三维GIS" } }
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes
});

router.afterEach((to) => {
  if (typeof document !== "undefined") {
    const t = (to.meta && to.meta.title) ? String(to.meta.title) : "MapLibre GIS";
    document.title = t;
  }
});

export default router;