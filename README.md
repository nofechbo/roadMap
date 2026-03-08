# Valhalla Snap-and-Route POC

A minimal proof of concept for snapping user clicks to the road network and drawing routes along roads, using [Valhalla](https://valhalla.github.io/valhalla/) as the routing engine.

The goal is to validate the Valhalla integration in isolation before adding it to the main system. The main system already has its own map, DB, and GeoJSON storage — this POC only covers the snap + route piece.

## Valhalla

[Valhalla](https://valhalla.github.io/valhalla/) is an open-source routing engine. It operates on OpenStreetMap data and exposes a REST API. We use two endpoints:

- **`/locate`** — given a raw coordinate, finds the nearest point on the road network and returns the snapped coordinate + distance from the original point. The `costing` parameter controls which road types are considered (e.g. `auto` only snaps to driveable roads).
- **`/route`** — given two coordinates, returns the optimal road-following path between them. The route geometry comes back as a compact Polyline6-encoded string, which `polyline6Decoder.ts` turns into plain `[lng, lat]` pairs.

See the [Valhalla API reference](https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/) and [costing models](https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/#costing-models) for the full documentation.

## How it works

1. **Click #1** — the clicked coordinate is sent to Valhalla's `/locate` endpoint, which snaps it to the nearest point on the road network. A green marker is placed at the snapped point.
2. **Click #2** — same snap, then Valhalla's `/route` endpoint finds the road-following path between the two snapped points. A red marker is placed and the route is drawn on the map.
3. The route shape comes back from Valhalla as a Polyline6-encoded string and is decoded into `[lng, lat]` pairs — a GeoJSON `LineString` you can store directly in the DB.

## Stack

- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) — map rendering
- [MapTiler](https://www.maptiler.com/) — map tile style
- [Valhalla](https://valhalla.github.io/valhalla/) — snap to road + routing (accessed via RapidAPI for this POC)
- Vite + React + TypeScript

## Setup

Copy `.env.example` to `.env` and fill in the values:

```
VITE_MAPTILER_KEY=        # MapTiler API key
VITE_VALHALLA_BASE_URL=   # Valhalla base URL (via RapidAPI)
VITE_RAPIDAPI_KEY=        # RapidAPI key
VITE_RAPIDAPI_HOST=       # RapidAPI host header value
```

Then:

```bash
npm install
npm run dev
```

## Notes for production integration

- The RapidAPI headers and the `quota.ts` tracker are POC-only. On a self-hosted Valhalla instance, remove them and use a plain `fetch` with no extra headers.
- The decoded `coords` array in `App.tsx` (Step 3) is exactly what goes into the DB as a GeoJSON `LineString.coordinates`.
- Valhalla costing models (`auto`, `pedestrian`, `bicycle`) control which road types are considered. See the [Valhalla costing docs](https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/#costing-models) for the full list.
