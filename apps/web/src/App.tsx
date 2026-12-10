import { QueryClientProvider } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";
import { type EventSummary } from "@ariadne/shared";
import { createQueryClient, useEventsInView, useObjectDetails } from "./data/queries";
import { sameAreas, type AreaInView } from "./map/areas/inView";
import { toFocusTarget } from "./map/camera";
import { MapView } from "./map/MapView";
import { sameBbox, type Bbox } from "./map/viewport";
import { AreasInView } from "./panel/areas/AreasInView";
import { ObjectPanel } from "./panel/object/ObjectPanel";
import { ReportList } from "./panel/reports/ReportList";
import { reportsById } from "./panel/reports/reports";
import { WindowFilter } from "./panel/reports/WindowFilter";
import { SearchBox } from "./search/SearchBox";
import { useEventWindow } from "./url/eventWindow";
import { useSelection } from "./url/selection";

const NO_EVENTS: readonly EventSummary[] = [];

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <Layout />
    </QueryClientProvider>
  );
}

function Layout() {
  const [panelOpen, setPanelOpen] = useState(true);
  const [selection, select] = useSelection();
  const selectedId = selection.id;

  const details = useObjectDetails(selectedId);
  const focus =
    selection.focus && details.data?.id === selectedId ? toFocusTarget(details.data) : null;

  const [areas, setAreas] = useState<AreaInView[]>([]);
  const updateAreas = useCallback((next: AreaInView[]) => {
    setAreas((current) => (sameAreas(current, next) ? current : next));
  }, []);

  const [viewport, setViewport] = useState<Bbox | null>(null);
  const updateViewport = useCallback((next: Bbox) => {
    setViewport((current) => (sameBbox(current, next) ? current : next));
  }, []);
  const [eventWindow, setEventWindow] = useEventWindow();
  const events = useEventsInView(viewport, eventWindow);
  const loadedEvents = events.data?.events ?? NO_EVENTS;
  const reportsInView = reportsById(
    loadedEvents.map((event) => event.id),
    loadedEvents,
  );

  const [clusterIds, setClusterIds] = useState<string[] | null>(null);
  const showCluster = useCallback(
    (ids: string[] | null) => {
      setClusterIds(ids);
      if (ids !== null) {
        select(null);
        setPanelOpen(true);
      }
    },
    [select],
  );
  const cluster = clusterIds === null ? null : reportsById(clusterIds, loadedEvents);

  const highlightedIds = useMemo(
    () => new Set([...(clusterIds ?? []), ...(selectedId === null ? [] : [selectedId])]),
    [clusterIds, selectedId],
  );

  const focusTitleRef = useRef(false);
  const selectFromPanel = (id: string, moveMap: boolean) => {
    if (id !== selectedId) {
      focusTitleRef.current = true;
      select(id, moveMap);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Ariadne</h1>
        <SearchBox
          onSelect={(id) => {
            select(id, true);
          }}
        />
      </header>
      <div className="body">
        <main className="map-area">
          <MapView
            selectedId={selectedId}
            onSelect={(id) => {
              select(id);
            }}
            focus={focus}
            onAreasInView={updateAreas}
            events={loadedEvents}
            onViewport={updateViewport}
            onCluster={showCluster}
            highlightedIds={highlightedIds}
          />
        </main>
        <aside
          id="side-panel"
          className={panelOpen ? "panel" : "panel panel--closed"}
          aria-label="Side panel"
          inert={!panelOpen}
        >
          <div className="panel-content">
            {(selectedId !== null || cluster === null) && (
              <ObjectPanel
                selectedId={selectedId}
                focusTitleRef={focusTitleRef}
                onSelect={(id) => {
                  selectFromPanel(id, true);
                }}
              />
            )}
            {cluster !== null && (
              <ReportList
                title="Reports here"
                shown={cluster.shown}
                total={cluster.total}
                selectedId={selectedId}
                onSelect={(id) => {
                  selectFromPanel(id, false);
                }}
                onClose={() => {
                  setClusterIds(null);
                }}
              />
            )}
            <ReportList
              title="Reports in view"
              shown={reportsInView.shown}
              total={reportsInView.total}
              selectedId={selectedId}
              onSelect={(id) => {
                selectFromPanel(id, false);
              }}
              controls={<WindowFilter value={eventWindow} onChange={setEventWindow} />}
              emptyText={
                events.isError
                  ? "Reports could not be loaded. Try again later."
                  : "No reports in this area and time. Move or zoom the map, or choose a longer time."
              }
              note={
                events.data?.truncated === true && (
                  <p className="panel-hint">
                    There are more reports here than can be loaded at once. Zoom in or choose a
                    shorter time.
                  </p>
                )
              }
            />
            <AreasInView
              areas={areas}
              selectedId={selectedId}
              onSelect={(id) => {
                selectFromPanel(id, false);
              }}
            />
          </div>
        </aside>
      </div>
      <button
        type="button"
        className="panel-toggle"
        aria-controls="side-panel"
        aria-expanded={panelOpen}
        aria-label={panelOpen ? "Collapse side panel" : "Expand side panel"}
        onClick={() => {
          setPanelOpen((open) => !open);
        }}
      />
    </div>
  );
}
