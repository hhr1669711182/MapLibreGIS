/**
 * Vite config aligned with ids-gis-web style:
 *   - UnoCSS atomic CSS engine
 *   - AutoImport (vue, vue-router, pinia) + ElementPlus resolver
 *   - Components auto-register + ElementPlus resolver
 *   - GeoServer proxy strips the /geoserver prefix so it acts like a same-origin endpoint
 */
import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import UnoCSS from "unocss/vite";
import AutoImport from "unplugin-auto-import/vite";
import Components from "unplugin-vue-components/vite";
import { ElementPlusResolver } from "unplugin-vue-components/resolvers";
// @ts-ignore
import { fileURLToPath, URL } from "node:url";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const geoTarget = (env.VITE_GEOSERVER_URL || "http://192.168.173.198:8080/geoserver");
  return {
    plugins: [
      vue(),
      UnoCSS(),
      AutoImport({
        imports: ["vue", "vue-router", "pinia"],
        dts: "src/types/auto-imports.d.ts",
        resolvers: [ElementPlusResolver()],
        vueTemplate: true
      }),
      Components({
        dts: "src/types/components.d.ts",
        resolvers: [ElementPlusResolver()]
      })
    ],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
    },
    server: {
      port: 5173,
      host: "0.0.0.0",
      proxy: {
        "/geoserver": {
          target: geoTarget,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/geoserver/, "")
        }
      }
    },
    build: { target: "es2022", sourcemap: mode !== "production", chunkSizeWarningLimit: 2000 }
  };
});