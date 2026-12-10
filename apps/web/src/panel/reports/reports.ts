import type { EventSummary } from "@ariadne/shared";

export const MAX_REPORTS_SHOWN = 50;

export interface ReportPage {
  shown: EventSummary[];
  total: number;
}

export function reportsById(
  ids: readonly string[],
  events: readonly EventSummary[],
  limit = MAX_REPORTS_SHOWN,
): ReportPage {
  const wanted = new Set(ids);
  const found = events
    .filter((event) => wanted.has(event.id))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt) || a.id.localeCompare(b.id));
  return { shown: found.slice(0, limit), total: found.length };
}
