/**
 * Valhalla API calls.
 *
 * On a self-hosted Valhalla instance, remove the RapidAPI headers and use a
 * plain GET request. See README for the full Valhalla API reference.
 */

import { RoadType, LngLat, ValhallaEnvVar, LocateSnapResult, RouteResult } from "../types";
import { quotaTryConsume } from "../quota";

/**
 * Reads a required Vite env variable and throws if it is missing.
 * All Valhalla env vars are listed in ValhallaEnvVar (types.ts).
 */
function getEnv(name: ValhallaEnvVar): string {
  const value = import.meta.env[name];
  if (typeof value !== "string" || !value) {
    throw new Error(`Missing env var: ${name}`);
  }
  return value;
}

/**
 * Calls Valhalla's /locate endpoint to snap a raw click coordinate to the
 * nearest point on the road network for the given costing model.
 *
 * `verbose: true` in the request body tells Valhalla to return full edge
 * detail, which includes `correlated_lat`, `correlated_lon` (the snapped
 * point) and `distance` (metres from the original coordinate to that point).
 *
 * Returns null if the request fails or the response has no usable edge data.
 */
export async function valhallaLocateSnap(
  clickedPoint: LngLat,
  roadType: RoadType,
): Promise<LocateSnapResult | null> {
  const [lng, lat] = clickedPoint;

  const baseUrl = getEnv("VITE_VALHALLA_BASE_URL");
  const key = getEnv("VITE_RAPIDAPI_KEY");
  const host = getEnv("VITE_RAPIDAPI_HOST");

  const url = new URL(`${baseUrl}/locate`);
  url.searchParams.set(
    "json",
    JSON.stringify({
      locations: [{ lat, lon: lng }],
      costing: roadType,
      verbose: true,
    }),
  );

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      "X-RapidAPI-Key": key,
      "X-RapidAPI-Host": host,
    },
  });

  if (!res.ok) return null;

  // POC quota guard — remove this block when moving off RapidAPI.
  if (!quotaTryConsume("locate")) {
    console.warn("Local quota for /locate exhausted for today");
    throw new Error("Local quota exhausted: locate");
  }

  // The response is an array of location results; we only sent one location
  // so we read index [0]. `edges` is sorted by proximity — [0] is the closest.
  const json = (await res.json()) as any[];
  const best = json?.[0]?.edges?.[0];
  if (!best) return null;

  const snappedLat = best.correlated_lat;
  const snappedLon = best.correlated_lon;
  const distanceMeters = best.distance;

  if (
    typeof snappedLat !== "number" ||
    typeof snappedLon !== "number" ||
    typeof distanceMeters !== "number"
  )
    return null;

  return { snapped: [snappedLon, snappedLat], distanceMeters };
}

/**
 * Calls Valhalla's /route endpoint to compute a route between two snapped
 * points using the given costing model.
 *
 * The response contains a `trip` object with one or more `legs`. Each leg
 * has a `shape` field: the route geometry encoded as a Polyline6 string.
 * We only have two waypoints so there is always exactly one leg.
 *
 * Returns null if the request fails or the response has no route shape.
 */
export async function valhallaRoute(
  a: LngLat,
  b: LngLat,
  roadType: RoadType,
): Promise<RouteResult | null> {
  const [aLng, aLat] = a;
  const [bLng, bLat] = b;

  const baseUrl = getEnv("VITE_VALHALLA_BASE_URL");
  const key = getEnv("VITE_RAPIDAPI_KEY");
  const host = getEnv("VITE_RAPIDAPI_HOST");

  const url = new URL(`${baseUrl}/route`);
  url.searchParams.set(
    "json",
    JSON.stringify({
      locations: [
        { lat: aLat, lon: aLng },
        { lat: bLat, lon: bLng },
      ],
      costing: roadType,
      // directions_options keeps the response compact — we only need the shape.
      directions_options: { units: "kilometers" },
    }),
  );

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      "X-RapidAPI-Key": key,
      "X-RapidAPI-Host": host,
    },
  });

  if (!res.ok) return null;

  const json = (await res.json()) as any;
  const shape = json?.trip?.legs?.[0]?.shape;
  if (typeof shape !== "string" || !shape) return null;

  return { shape };
}
