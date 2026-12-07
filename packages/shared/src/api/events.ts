export const EVENT_WINDOWS = ["24h", "7d", "30d"] as const;
export type EventWindow = (typeof EVENT_WINDOWS)[number];

export const EVENT_WINDOW_HOURS: Readonly<Record<EventWindow, number>> = {
  "24h": 24,
  "7d": 7 * 24,
  "30d": 30 * 24,
};

export const DEFAULT_EVENT_WINDOW: EventWindow = "7d";

export interface EventSummary {
  id: string;
  displayName: string;
  category: string;
  publisher: string | null;
  official: boolean;
  startsAt: string;
  point: [lon: number, lat: number];
}

export interface EventsResponse {
  events: EventSummary[];
  truncated: boolean;
}
