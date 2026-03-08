import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { LngLat, RoadType } from "./types";
import { snapToRoad } from "./api/snapToRoad";
import { valhallaRoute } from "./api/valhalla";
import { decodePolyline6 } from "./api/polyline6Decoder";

export default function App() {
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const startMarkerRef = useRef<maplibregl.Marker | null>(null);
  const endMarkerRef = useRef<maplibregl.Marker | null>(null);
  const startRef = useRef<LngLat | null>(null);

  // Track whether the route source/layer have been added to the map.
  // We add them once on load and reuse them for every subsequent route draw.
  const routeAddedRef = useRef(false);

  // Remember the road type from the snap so the route uses the same costing.
  const lastRoadTypeRef = useRef<RoadType>("auto");


  // Initialize the map once. The guard against mapRef.current handles React
  // Strict Mode, which mounts components twice in development.
  useEffect(() => {
    if (mapRef.current) return;

    const container = mapContainerRef.current;
    if (!container) return;

    maplibregl.setRTLTextPlugin(
      "https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js",
      true
    );

    const map = new maplibregl.Map({
      container,
      style:
        "https://api.maptiler.com/maps/streets/style.json?key=" +
        import.meta.env.VITE_MAPTILER_KEY,
      center: [34.7818, 32.0853],
      zoom: 11,
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");

    mapRef.current = map;

    const onLoad = () => setMapReady(true);
    map.on("load", onLoad);

    return () => {
      map.off("load", onLoad);
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Once the map is ready, register the click handler and add the route layer.
  useEffect(() => {
    if (!mapReady) return;

    const map = mapRef.current;
    if (!map) return;

    // Add a GeoJSON source + line layer for the route once.
    // We update the source data on every new route rather than adding new layers.
    if (!routeAddedRef.current) {
      routeAddedRef.current = true;

      map.addSource("valhalla-route", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "valhalla-route-line",
        type: "line",
        source: "valhalla-route",
        paint: {
          "line-width": 5,
          "line-opacity": 0.9,
        },
      });
    }

    const onClick = async (e: maplibregl.MapMouseEvent) => {
      const clickedPoint: LngLat = [e.lngLat.lng, e.lngLat.lat];

      // Step 1: snap the click to the nearest road via Valhalla /locate.
      let result;
      try {
        result = await snapToRoad(clickedPoint);
      } catch (e) {
        console.error("snap threw:", e);
        return;
      }
      if (!result.ok) {
        console.log("snap failed:", result.reason);
        return;
      }

      const lngLat = result.snapped;
      lastRoadTypeRef.current = result.roadType;

      // First click: store as the start point and place a green marker.
      if (!startRef.current) {
        startRef.current = lngLat;

        if (startMarkerRef.current) startMarkerRef.current.remove();
        startMarkerRef.current = new maplibregl.Marker({ color: "green" })
          .setLngLat(lngLat)
          .addTo(map);

        // Clear any previous end marker from a prior route.
        if (endMarkerRef.current) {
          endMarkerRef.current.remove();
          endMarkerRef.current = null;
        }

        return;
      }

      // Second click: place a red end marker and draw the route.
      if (endMarkerRef.current) endMarkerRef.current.remove();
      endMarkerRef.current = new maplibregl.Marker({ color: "red" })
        .setLngLat(lngLat)
        .addTo(map);

      const a = startRef.current;
      const b = lngLat;
      const roadType = lastRoadTypeRef.current;

      // Step 2: fetch the route between the two snapped points via Valhalla /route.
      const route = await valhallaRoute(a, b, roadType);
      if (!route) {
        console.error("route failed");
        startRef.current = null;
        return;
      }

      // Step 3: decode the Polyline6 shape into [lng, lat] pairs and render it.
      // In the real system, `coords` is what you'd store in the DB as a GeoJSON LineString.
      const coords = decodePolyline6(route.shape);

      const fc: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: { type: "LineString", coordinates: coords },
          },
        ],
      };

      const src = map.getSource("valhalla-route") as maplibregl.GeoJSONSource;
      src.setData(fc);

      // Reset so the next click starts a new route pair.
      startRef.current = null;
    };

    map.on("click", onClick);

    return () => {
      map.off("click", onClick);
    };
  }, [mapReady]);

  return <div id="map" ref={mapContainerRef} />;
}
