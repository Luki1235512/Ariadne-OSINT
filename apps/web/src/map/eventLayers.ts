import type {
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSource,
  LngLatLike,
  MapLayerMouseEvent,
  Map as MapLibreMap,
  PointLike,
} from "maplibre-gl";
import type { EventSummary } from "@ariadne/shared";
import { eventsGeoJson } from "./eventData";

const SOURCE = "events";
const CLUSTERS = "event-clusters";
const CLUSTER_COUNTS = "event-cluster-counts";
const POINTS = "event-points";
const SELECTED = "event-selected";

const EVENT_COLOR = "#f5a524";
const STROKE_COLOR = "#14111f";
const ACCENT_COLOR = "#ff00e6";

const COUNT_FONT = ["Noto Sans Regular"];

const HIT_MARGIN = 4;

const isCluster: ExpressionSpecification = ["has", "point_count"];
const NOTHING: FilterSpecification = ["boolean", false];

export function addEventLayers(map: MapLibreMap): void {
  map.addSource(SOURCE, {
    type: "geojson",
    data: eventsGeoJson([]),
    cluster: true,
    clusterRadius: 40,
    clusterMaxZoom: 11,
  });

  map.addLayer({
    id: CLUSTERS,
    type: "circle",
    source: SOURCE,
    filter: isCluster,
    paint: {
      "circle-color": EVENT_COLOR,
      "circle-opacity": 0.85,
      "circle-radius": ["step", ["get", "point_count"], 12, 10, 16, 50, 20],
      "circle-stroke-color": STROKE_COLOR,
      "circle-stroke-width": 1.5,
    },
  });

  map.addLayer({
    id: CLUSTER_COUNTS,
    type: "symbol",
    source: SOURCE,
    filter: isCluster,
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": COUNT_FONT,
      "text-size": 12,
      "text-allow-overlap": true,
    },
    paint: { "text-color": STROKE_COLOR },
  });

  map.addLayer({
    id: POINTS,
    type: "circle",
    source: SOURCE,
    filter: ["!", isCluster],
    paint: {
      "circle-color": EVENT_COLOR,
      "circle-radius": 6,
      "circle-stroke-color": STROKE_COLOR,
      "circle-stroke-width": 1.5,
    },
  });

  map.addLayer({
    id: SELECTED,
    type: "circle",
    source: SOURCE,
    filter: NOTHING,
    paint: {
      "circle-color": ACCENT_COLOR,
      "circle-radius": 8,
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 2,
    },
  });
}

export function setEvents(map: MapLibreMap, events: readonly EventSummary[]): void {
  map
    .getSource<GeoJSONSource>(SOURCE)
    ?.setData(eventsGeoJson(events))
    .catch((error: unknown) => {
      console.error("Could not show the reports on the map", error);
    });
}

export function showEventSelection(map: MapLibreMap, id: string | null): void {
  map.setFilter(
    SELECTED,
    id === null ? NOTHING : ["all", ["!", isCluster], ["==", ["get", "id"], id]],
  );
}

export type EventHit = { kind: "event"; id: string } | { kind: "cluster"; clusterId: number };

export function eventAt(map: MapLibreMap, point: { x: number; y: number }): EventHit | null {
  const box: [PointLike, PointLike] = [
    [point.x - HIT_MARGIN, point.y - HIT_MARGIN],
    [point.x + HIT_MARGIN, point.y + HIT_MARGIN],
  ];
  const feature = map.queryRenderedFeatures(box, { layers: [POINTS, CLUSTERS] })[0];
  if (feature === undefined) {
    return null;
  }
  const clusterId: unknown = feature.properties.cluster_id;
  if (typeof clusterId === "number") {
    return { kind: "cluster", clusterId };
  }
  const id: unknown = feature.properties.id;
  return typeof id === "string" ? { kind: "event", id } : null;
}

export async function zoomIntoCluster(
  map: MapLibreMap,
  clusterId: number,
  center: LngLatLike,
): Promise<void> {
  const source = map.getSource<GeoJSONSource>(SOURCE);
  if (source === undefined) {
    return;
  }
  const zoom = await source.getClusterExpansionZoom(clusterId);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  map.easeTo({ center, zoom, duration: reduceMotion ? 0 : 500 });
}

export function enableEventHover(
  map: MapLibreMap,
  keepPointer: (point: PointLike) => boolean,
): () => void {
  const onEnter = () => {
    map.getCanvas().style.cursor = "pointer";
  };
  const onLeave = (event: MapLayerMouseEvent) => {
    map.getCanvas().style.cursor = keepPointer(event.point) ? "pointer" : "";
  };
  for (const layer of [POINTS, CLUSTERS]) {
    map.on("mouseenter", layer, onEnter);
    map.on("mouseleave", layer, onLeave);
  }
  return () => {
    for (const layer of [POINTS, CLUSTERS]) {
      map.off("mouseenter", layer, onEnter);
      map.off("mouseleave", layer, onLeave);
    }
  };
}
