"use client";

import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import type { LatLng, PlaceHit, RouteLeg } from "@/lib/api";
import "maplibre-gl/dist/maplibre-gl.css";

type Props = {
  route?: RouteLeg | null;
  altRoute?: RouteLeg | null;
  origin?: PlaceHit | LatLng | null;
  destination?: PlaceHit | LatLng | null;
  pois?: PlaceHit[];
  user?: LatLng | null;
  memories?: Array<{ id: string; location?: LatLng | null; placeName?: string }>;
  fitPadding?: { top: number; bottom: number; left: number; right: number };
  routeColor?: string;
};

const STYLE =
  process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/bright";

function lineFeature(route: RouteLeg | null | undefined) {
  const coordinates = (route?.geometry || []).map((point) => [point.lng, point.lat]);
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates },
  };
}

function pin(fill: string, you = false) {
  const el = document.createElement("div");
  el.style.width = you ? "14px" : "16px";
  el.style.height = you ? "14px" : "16px";
  el.style.borderRadius = "50%";
  el.style.background = fill;
  el.style.border = "2px solid #ffffff";
  el.style.boxShadow = "0 1px 4px #14161166";
  return el;
}

function calmMap(map: MlMap) {
  const layers = map.getStyle()?.layers || [];
  for (const layer of layers) {
    const id = layer.id.toLowerCase();
    if (layer.type === "symbol" && /poi|amenity|shop|housenumber|transit|aeroway/.test(id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
}

function paint(
  map: MlMap,
  maplibre: typeof import("maplibre-gl"),
  current: Props,
  markers: Marker[],
) {
  const nextMarkers: Marker[] = [];
  const ensure = (
    id: string,
    route: RouteLeg | null | undefined,
    color: string,
    width: number,
    dash?: number[],
    halo = false,
  ) => {
    const data = lineFeature(route);
    const visible = (route?.geometry?.length || 0) > 1;
    const existing = map.getSource(id) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(data);
      if (map.getLayer(id)) {
        map.setPaintProperty(id, "line-color", color);
        map.setPaintProperty(id, "line-width", width);
        map.setPaintProperty(id, "line-opacity", visible ? 1 : 0);
      }
      if (map.getLayer(`${id}-halo`)) {
        map.setPaintProperty(`${id}-halo`, "line-opacity", halo && visible ? 0.85 : 0);
        map.setPaintProperty(`${id}-halo`, "line-width", width + 6);
      }
      return;
    }
    map.addSource(id, { type: "geojson", data });
    map.addLayer({
      id: `${id}-halo`,
      type: "line",
      source: id,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#bbf195", "line-width": width + 6, "line-opacity": halo && visible ? 0.85 : 0 },
    });
    map.addLayer({
      id,
      type: "line",
      source: id,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": color,
        "line-width": width,
        "line-opacity": visible ? 1 : 0,
        ...(dash ? { "line-dasharray": dash } : {}),
      },
    });
  };

  calmMap(map);
  ensure("alt-route", current.altRoute, "#8d9bb5", 3, [1.2, 1.6]);
  const routeColor = current.routeColor || "#4d2d66";
  ensure("main-route", current.route, routeColor, 5, undefined, routeColor !== "#777a83");

  markers.forEach((marker) => marker.remove());
  const points: LatLng[] = [];
  const add = (point: LatLng | null | undefined, fill: string, you = false) => {
    if (!point) return;
    nextMarkers.push(
      new maplibre.Marker({ element: pin(fill, you), anchor: "center" }).setLngLat([point.lng, point.lat]).addTo(map),
    );
    points.push(point);
  };
  add(current.origin, "#bbf195");
  add(current.destination, "#4d2d66");
  for (const poi of current.pois || []) add(poi, "#ffffff");
  add(current.user, "#4d2d66", true);
  for (const memory of current.memories || []) add(memory.location, "#bbf195");
  for (const point of current.route?.geometry || []) points.push(point);

  if (points.length) {
    const lngs = points.map((point) => point.lng);
    const lats = points.map((point) => point.lat);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: current.fitPadding || { top: 36, bottom: 28, left: 32, right: 32 }, maxZoom: 16, duration: 450 },
    );
  }
  return nextMarkers;
}

export default function MapCanvas(props: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const propsRef = useRef(props);

  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    let observer: ResizeObserver | null = null;

    async function setup() {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !ref.current) return;
      const container = ref.current;
      // Turbopack does not expose the sibling worker. This file is maplibre-gl's own worker, copied to public/.
      maplibre.setWorkerUrl(`${window.location.origin}/maplibre-gl-worker.mjs`);
      map = new maplibre.Map({
        container,
        style: STYLE,
        center: [98.985, 18.788],
        zoom: 14,
        attributionControl: { compact: false },
      });
      mapRef.current = map;
      const redraw = () => {
        if (!map) return;
        map.resize();
        if (!map.isStyleLoaded()) return;
        markersRef.current = paint(map, maplibre, propsRef.current, markersRef.current);
      };
      map.on("load", redraw);
      let lastSize = "";
      observer = new ResizeObserver(() => {
        const key = `${container.clientWidth}x${container.clientHeight}`;
        if (container.clientHeight === 0 || key === lastSize) return;
        lastSize = key;
        redraw();
      });
      observer.observe(container);
    }

    void setup();
    return () => {
      cancelled = true;
      observer?.disconnect();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    void import("maplibre-gl").then((maplibre) => {
      markersRef.current = paint(map, maplibre, propsRef.current, markersRef.current);
    });
  }, [props.route, props.altRoute, props.origin, props.destination, props.pois, props.user, props.memories, props.fitPadding, props.routeColor]);

  return <div ref={ref} className="map-stage absolute inset-0 z-0" />;
}
