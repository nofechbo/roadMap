import { useEffect, useRef, useState } from "react";
import maplibregl, { type IControl } from "maplibre-gl";
import MapboxDraw from "maplibre-gl-draw";

type FeatureCollection = GeoJSON.FeatureCollection<GeoJSON.Geometry>;

export default function App() {
  const [drawData, setDrawData] = useState<FeatureCollection | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const drawRef = useRef<MapboxDraw | null>(null);
  const [mapReady, setMapReady] = useState(false);

  //create/remove the map
  useEffect(() => {
    if (mapRef.current) return; // guard for React strict mode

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

  //add/remove Draw
  useEffect(() => {
    if (!mapReady) return;

    const map = mapRef.current;
    if (!map) return;

    if (drawRef.current) return; // avoid double-add

    const draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: {
        line_string: true,
        trash: true,
      },
      styles: [
        // active line (while drawing)
        {
          id: "gl-draw-line-active",
          type: "line",
          filter: ["all", ["==", "$type", "LineString"], ["==", "active", "true"]],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#FF8C00", "line-width": 5 },
        },
        // completed/selected line
        {
          id: "gl-draw-line-inactive",
          type: "line",
          filter: ["all", ["==", "$type", "LineString"], ["==", "active", "false"]],
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#3B82F6", "line-width": 4 },
        },
        // vertex halos
        {
          id: "gl-draw-vertex-halo",
          type: "circle",
          filter: ["all", ["==", "meta", "vertex"], ["==", "$type", "Point"]],
          paint: { "circle-radius": 6, "circle-color": "#fff" },
        },
        // vertex dots
        {
          id: "gl-draw-vertex",
          type: "circle",
          filter: ["all", ["==", "meta", "vertex"], ["==", "$type", "Point"]],
          paint: { "circle-radius": 4, "circle-color": "#3B82F6" },
        },
        // midpoints (drag handles between vertices)
        {
          id: "gl-draw-midpoint",
          type: "circle",
          filter: ["all", ["==", "$type", "Point"], ["==", "meta", "midpoint"]],
          paint: { "circle-radius": 3, "circle-color": "#3B82F6" },
        },
      ],
    });

    drawRef.current = draw;

    map.addControl(draw as unknown as IControl, "top-left");
    const saved = localStorage.getItem("drawData");
    if (saved) {
      const parsed = JSON.parse(saved) as FeatureCollection;
      draw.set(parsed);
      setDrawData(parsed);
    }

    const updateGeojson = () => {
      const d = drawRef.current;
      if (!d) return;

      const data = d.getAll() as FeatureCollection;
      setDrawData(data);
      console.log("Draw GeoJSON:", data);
      localStorage.setItem("drawData", JSON.stringify(data));
    };

    const onCreate = () => updateGeojson();
    const onUpdate = () => updateGeojson();
    const onDelete = () => updateGeojson();

    map.on("draw.create", onCreate);
    map.on("draw.update", onUpdate);
    map.on("draw.delete", onDelete);

    return () => {
      map.off("draw.create", onCreate);
      map.off("draw.update", onUpdate);
      map.off("draw.delete", onDelete);

      const d = drawRef.current;
      if (d) {
        map.removeControl(d as unknown as IControl);
      }
      drawRef.current = null;
    };
  }, [mapReady]);

  return <div id="map" ref={mapContainerRef} />;
}