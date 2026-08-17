/**
 * GeoServer connection settings.
 *
 * In dev, you can either:
 *   1. Set VITE_GEOSERVER_PROXY="/geoserver" and configure the proxy in vite.config.ts
 *   2. Set VITE_GEOSERVER_URL to the absolute origin (e.g. http://10.0.0.1:8080/geoserver)
 *
 * The WFS endpoint will be `${baseUrl}/${workspace}/ows`.
 */
export interface GeoServerConfig {
  baseUrl: string;
  workspace: string;
  /** WFS typename (default: gis:view_env_building) */
  typeName: string;
  /** Geometry attribute name (default: geom) */
  geomName: string;
  /** Default CRS for the request (default: EPSG:4326) */
  srs: string;
  /** Max features per request (default 500) */
  maxFeatures: number;
}

const env = import.meta.env as Record<string, string | undefined>;

function stripSlash(u: string) { return u.endsWith("/") ? u.slice(0, -1) : u; }

export const GEOSERVER: GeoServerConfig = {
  baseUrl: stripSlash(
      env.VITE_GEOSERVER_PROXY
        ? env.VITE_GEOSERVER_PROXY
        : (env.VITE_GEOSERVER_URL ?? "/geoserver")
    ),
  workspace: env.VITE_GEOSERVER_WORKSPACE ?? "gis",
  typeName: env.VITE_GEOSERVER_BUILDING_LAYER ?? "gis:view_env_building",
  geomName: env.VITE_GEOSERVER_GEOM ?? "geom",
  srs: "EPSG:4326",
  maxFeatures: 500
};