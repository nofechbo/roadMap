/**
 * A coordinate pair in [longitude, latitude] order.
 * This matches GeoJSON and MapLibre conventions (lng first, lat second).
 *
 * NOTE: Valhalla's API uses the opposite order ({ lat, lon }), so always
 * destructure explicitly when building Valhalla request bodies.
 */
export type LngLat = [number, number];

/**
 * Valhalla "costing model" — determines which road types are considered
 * when snapping a point or computing a route.
 *
 * - "auto"       → driveable roads only (highways, streets, etc.)
 * - "pedestrian" → footpaths, sidewalks, pedestrian zones
 * - "bicycle"    → cycleways, bike-permitted roads
 *
 * Valhalla supports more costing models (truck, bus, taxi, …) but these three
 * cover the POC's needs. Full list:
 * https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/#costing-models
 */
export type RoadType = "auto" | "pedestrian" | "bicycle";


/********** VALHALLA ***********/

/**
 * Valhalla env vars required to make API calls.
 * These are only needed because we're proxying through RapidAPI.
 * A self-hosted Valhalla instance only needs VITE_VALHALLA_BASE_URL.
 */
export type ValhallaEnvVar =
  | "VITE_VALHALLA_BASE_URL"
  | "VITE_RAPIDAPI_KEY"
  | "VITE_RAPIDAPI_HOST";

/**
 * The result of a successful /locate snap call.
 * `snapped` is the point on the road network nearest to the original click,
 * and `distanceMeters` is how far it was moved.
 */
export type LocateSnapResult = {
  snapped: LngLat;
  distanceMeters: number;
};

/**
 * The result of a successful /route call.
 * `shape` is the route geometry encoded as a Polyline6 string —
 * see polyline6Decoder.ts for details on what that means and how to decode it.
 */
export type RouteResult = {
  shape: string;
};
