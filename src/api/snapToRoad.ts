/**
 * Snap policy: given a raw clicked coordinate, find the nearest road.
 *
 * Tries each costing model in priority order. The first costing that returns
 * a point within MAX_SNAP_METERS is used.
 *
 * WHY TRY MULTIPLE COSTINGS?
 * Valhalla's /locate endpoint only considers roads valid for the given costing.
 * A point near a footpath won't snap to it under "auto" (cars can't use
 * footpaths). By falling back through costings we cover all road types, while
 * still knowing which type matched — so the /route call uses the same costing.
 */

import { RoadType, LngLat } from "../types";
import { valhallaLocateSnap } from "./valhalla";

// If the nearest road is further than this, reject the click.
// 25m is a reasonable threshold for "the user clicked near a road".
const MAX_SNAP_METERS = 25;

// Order matters: prefer driveable roads, then footpaths, then cycleways.
// const ROAD_QUERY_ORDER: RoadType[] = ["auto", "pedestrian", "bicycle"];
const ROAD_QUERY_ORDER: RoadType[] = ["auto"]; //for testing only, to avoid exhausting the Valhalla quota during development

export async function snapToRoad(clicked: LngLat) {
  for (const roadType of ROAD_QUERY_ORDER) {
    const res = await valhallaLocateSnap(clicked, roadType);
    if (!res) continue;

    if (res.distanceMeters <= MAX_SNAP_METERS) {
      return {
        ok: true as const,
        snapped: res.snapped,
        distance: res.distanceMeters,
        roadType,
      };
    }
  }

  return { ok: false as const, reason: "too_far" as const };
}
