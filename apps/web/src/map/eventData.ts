import type { EventSummary } from "@ariadne/shared";

export interface EventFeature {
  type: "Feature";
  id: string;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: { id: string; category: string };
}

export interface EventCollection {
  type: "FeatureCollection";
  features: EventFeature[];
}

export function eventsGeoJson(events: readonly EventSummary[]): EventCollection {
  return {
    type: "FeatureCollection",
    features: events.map((event) => ({
      type: "Feature",
      id: event.id,
      geometry: { type: "Point", coordinates: event.point },
      properties: { id: event.id, category: event.category },
    })),
  };
}
