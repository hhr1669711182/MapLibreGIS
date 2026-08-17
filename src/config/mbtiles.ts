/**
 * MBTiles WMS for offline tiles.
 * Layer: mbtiles:mbtiles_VectorTiles
 */
const GEO_ORIGIN = (import.meta.env.VITE_GEOSERVER_URL as string | undefined) || "";
export const MBTILES = {
  baseUrl: GEO_ORIGIN ? GEO_ORIGIN.replace(/\/$/, "") + "/mbtiles/wms" : "/geoserver/mbtiles/wms",
  layer: "mbtiles:mbtiles_VectorTiles",
  workspace: "mbtiles",
  tileSize: 256,
  shenzhenCenter: [113.9469, 22.5390] as [number, number],
  shenzhenBbox4326: [113.85, 22.45, 114.05, 22.65] as [number, number, number, number]
} as const;

const R_EARTH = 6378137;

function lonToX(lon: number) { return lon * Math.PI / 180 * R_EARTH; }
function latToY(lat: number) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R_EARTH; }

function tile2bbox3857(z: number, x: number, y: number): string {
  var n = Math.pow(2, z);
  var lon0 = x / n * 360 - 180;
  var lon1 = (x + 1) / n * 360 - 180;
  var lat0 = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 1) / n))) * 180 / Math.PI;
  var lat1 = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;
  var x0 = lonToX(lon0);
  var x1 = lonToX(lon1);
  var y0 = latToY(lat0);
  var y1 = latToY(lat1);
  return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]
    .map(function(v) { return v.toFixed(2); }).join(",");
}

const WMS_QUERY =
  "service=WMS" + "&version=1.1.0" + "&request=GetMap"
  + "&layers=" + MBTILES.layer
  + "&styles=" + "&srs=EPSG%3A3857"
  + "&width=" + String(MBTILES.tileSize)
  + "&height=" + String(MBTILES.tileSize)
  + "&format=image%2Fpng" + "&bbox=";

export function mbtilesStyle(): any {
  return {
    version: 8,
    sources: {
      "mbtiles-wms": {
        type: "raster",
        tiles: [MBTILES.baseUrl + "?" + WMS_QUERY + "{z}/{x}/{y}"],
        tileSize: MBTILES.tileSize,
        maxzoom: 22,
        attribution: "Offline MBTiles - GeoServer"
      }
    },
    layers: [
      { id: "mbtiles-wms-raster", type: "raster", source: "mbtiles-wms", minzoom: 0, maxzoom: 22 }
    ]
  };
}

export function mbtilesTransformRequest(url: string): { url: string } {
  var re = new RegExp("[?&]bbox=(\\d+)/(\\d+)/(\\d+)(?:$|[&?])");
  var m = re.exec(url);
  if (!m) return { url: url };
  var z = parseInt(m[1], 10);
  var x = parseInt(m[2], 10);
  var y = parseInt(m[3], 10);
  var bbox = tile2bbox3857(z, x, y);
  var re2 = new RegExp("([?&]bbox=)\\d+/\\d+/\\d+(?:$|[&?])");
  var rewritten = url.replace(re2, "$1{bbox}");
  return { url: rewritten.replace("{bbox}", bbox) };
}
