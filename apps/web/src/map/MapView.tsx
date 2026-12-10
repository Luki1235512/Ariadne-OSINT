import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { EventSummary } from "@ariadne/shared";
import {
  addAdminLayers,
  adminAreaAt,
  enableAdminHover,
  readAreasInView,
  showSelection,
} from "./areas/adminLayers";
import type { AreaInView } from "./areas/inView";
import { moveTo, type FocusTarget } from "./camera";
import {
  addEventLayers,
  clusterReportIds,
  enableEventHover,
  eventAt,
  setEvents,
} from "./reports/eventLayers";
import { viewportBbox, type Bbox } from "./viewport";

const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";

const INITIAL_CENTER: [number, number] = [19.4, 52.1];
const INITIAL_ZOOM = 5.5;

interface MapViewProps {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  focus: FocusTarget | null;
  onAreasInView: (areas: AreaInView[]) => void;
  events: readonly EventSummary[];
  onViewport: (bbox: Bbox) => void;
  onCluster: (ids: string[] | null) => void;
  highlightedIds: ReadonlySet<string>;
}

export function MapView({
  selectedId,
  onSelect,
  focus,
  onAreasInView,
  events,
  onViewport,
  onCluster,
  highlightedIds,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);

  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const onAreasRef = useRef(onAreasInView);
  useEffect(() => {
    onAreasRef.current = onAreasInView;
  }, [onAreasInView]);

  const onViewportRef = useRef(onViewport);
  useEffect(() => {
    onViewportRef.current = onViewport;
  }, [onViewport]);

  const onClusterRef = useRef(onCluster);
  useEffect(() => {
    onClusterRef.current = onCluster;
  }, [onCluster]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }

    const abort = new AbortController();
    let cleanup: (() => void) | undefined;

    void (async () => {
      const [maplibre, worker] = await Promise.all([
        import("maplibre-gl"),
        import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
        import("maplibre-gl/dist/maplibre-gl.css"),
      ]);
      if (abort.signal.aborted) {
        return;
      }
      maplibre.setWorkerUrl(worker.default);

      const instance = new maplibre.Map({
        container,
        style: STYLE_URL,
        center: INITIAL_CENTER,
        zoom: INITIAL_ZOOM,
        attributionControl: false,
      });
      instance.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-left");
      instance.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-left");

      const reportViewport = () => {
        onViewportRef.current(viewportBbox(instance.getBounds()));
      };

      const onClick = (event: MapMouseEvent) => {
        const hit = eventAt(instance, event.point);
        if (hit?.kind === "cluster") {
          clusterReportIds(instance, hit.clusterId).then(
            (ids) => {
              onClusterRef.current(ids);
            },
            (error: unknown) => {
              console.error("Could not list the reports in the cluster", error);
            },
          );
          return;
        }
        onClusterRef.current(null);
        onSelectRef.current(hit?.kind === "event" ? hit.id : adminAreaAt(instance, event.point));
      };

      let disableHover: (() => void) | undefined;
      instance.on("load", () => {
        addAdminLayers(instance);
        addEventLayers(instance);
        const disableAdminHover = enableAdminHover(instance);
        const disableEventHover = enableEventHover(
          instance,
          (point) => adminAreaAt(instance, point) !== null,
        );
        disableHover = () => {
          disableAdminHover();
          disableEventHover();
        };
        instance.on("click", onClick);
        instance.on("moveend", reportViewport);
        reportViewport();
        setMap(instance);
      });

      instance.on("idle", () => {
        onAreasRef.current(readAreasInView(instance));
      });

      instance.on("error", (event) => {
        console.error("Map error", event.error);
      });

      cleanup = () => {
        disableHover?.();
        instance.off("click", onClick);
        instance.off("moveend", reportViewport);
        setMap(null);
        instance.remove();
      };
    })().catch((error: unknown) => {
      console.error("Could not start the map", error);
    });

    return () => {
      abort.abort();
      cleanup?.();
    };
  }, []);

  const shownRef = useRef<string | null>(null);
  useEffect(() => {
    if (map === null) {
      return;
    }
    showSelection(map, shownRef.current, selectedId);
    shownRef.current = selectedId;
  }, [map, selectedId]);

  useEffect(() => {
    if (map !== null) {
      setEvents(map, events, highlightedIds);
    }
  }, [map, events, highlightedIds]);

  const movedToRef = useRef<string | null>(null);
  useEffect(() => {
    if (map === null || focus === null) {
      movedToRef.current = null;
      return;
    }
    if (movedToRef.current === focus.id) {
      return;
    }
    moveTo(map, focus);
    movedToRef.current = focus.id;
  }, [map, focus]);

  return <div ref={containerRef} className="map" role="application" aria-label="Map" />;
}
