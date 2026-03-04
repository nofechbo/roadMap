import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";

export default function App() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (mapRef.current) return; // prevent re-init (React strict mode)

    const container = mapContainerRef.current;
    if (!container) return;

    maplibregl.setRTLTextPlugin(
      "https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js",
      true
    );
    
    mapRef.current = new maplibregl.Map({
      container,
      style:
        "https://api.maptiler.com/maps/streets/style.json?key=" +
        import.meta.env.VITE_MAPTILER_KEY,
      center: [34.7818, 32.0853], // Tel Aviv
      zoom: 11,
    });

    mapRef.current.addControl(new maplibregl.NavigationControl(), "top-right");

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return <div id="map" ref={mapContainerRef} />;
}