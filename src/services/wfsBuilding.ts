/*
 * @Author: huanghuanrong
 * @Date: 2026-08-11 16:31:48
 * @LastEditTime: 2026-08-11 17:09:25
 * @LastEditors: huanghuanrong
 * @Description: 文件描述
 * @FilePath: \vue-app\src\services\wfsBuilding.ts
 */
/**
 * WFS client for the GeoServer building layer.
 *
 * Returns a GeoJSON FeatureCollection ready to feed into a maplibre GeoJSONSource.
 *
 * By default queries the full layer (no spatial filter). Pass `bbox` to
 * restrict the request to the current map viewport (recommended for large
 * datasets).
 */
import type { Feature, FeatureCollection, Polygon, MultiPolygon } from "geojson";
import { GEOSERVER } from "@/config/geoserver";
import { log } from "console";

export interface BuildingProperties {
  building_id?: string;
  short_name?: string;
  met_upfloors?: number | string;
  [key: string]: unknown;
}

export type BuildingFeature = Feature<Polygon | MultiPolygon, BuildingProperties>;
export type BuildingCollection = FeatureCollection<Polygon | MultiPolygon, BuildingProperties>;

export type Bbox = [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]

export interface LoadBuildingsOptions {
  /** Override default typeName */
  typeName?: string;
  /** Override max features (default = GEOSERVER.maxFeatures) */
  maxFeatures?: number;
  /**
   * Optional WGS84 bbox filter. When provided the WFS request will include
   * an ogc:BBOX filter so only features inside the box are returned.
   * Recommended: pass the current map viewport bounds.
   */
  bbox?: Bbox;
}

function wfsPostBody(typeName: string, geomName: string, bbox?: Bbox): string {
  const filter = bbox
    ? `
        <ogc:Filter>
          <ogc:BBOX>
            <ogc:PropertyName>${geomName}</ogc:PropertyName>
            <gml:Envelope srsName="${GEOSERVER.srs}">
              <gml:lowerCorner>${bbox[0]} ${bbox[1]}</gml:lowerCorner>
              <gml:upperCorner>${bbox[2]} ${bbox[3]}</gml:upperCorner>
            </gml:Envelope>
          </ogc:BBOX>
        </ogc:Filter>`
    : "";

  return `
    <wfs:GetFeature service="WFS" version="1.1.0" outputFormat="json"
      xmlns:wfs="http://www.opengis.net/wfs"
      xmlns:ogc="http://www.opengis.net/ogc"
      xmlns:gml="http://www.opengis.net/gml">
      <wfs:Query typeName="${typeName}">${filter}</wfs:Query>
    </wfs:GetFeature>`;
}

export async function loadEnvBuildings(opts: LoadBuildingsOptions = {}): Promise<BuildingFeature[]> {
  console.log("loadEnvBuildings", opts);
  const typeName = opts.typeName ?? GEOSERVER.typeName;
  const maxFeatures = opts.maxFeatures ?? GEOSERVER.maxFeatures;
  const url = `${GEOSERVER.baseUrl}/${GEOSERVER.workspace}/ows?maxFeatures=${maxFeatures}`;
  const body = wfsPostBody(typeName, GEOSERVER.geomName, opts.bbox);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/xml" },
    body
  });
  if (!res.ok) throw new Error(`WFS request failed: ${res.status} ${res.statusText}`);
  const data = (await res.json()) as BuildingCollection;
  return data.features ?? [];
}

/**
 * Build a WGS84 bbox from a maplibre Map's current viewport.
 * Works in both EPSG:4326 and Web Mercator styles since maplibre exposes
 * getBounds() directly in lon/lat.
 */
export function viewportBbox(map: { getBounds(): { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number } }): Bbox {
  const b = map.getBounds();
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
}

/**
 * Read met_upfloors and normalize to a positive integer.
 */
export function parseFloorCount(v: BuildingProperties["met_upfloors"]): number {
  if (v === undefined || v === null || v === "") return 0;
  const n = typeof v === "number" ? v : parseInt(String(v), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}