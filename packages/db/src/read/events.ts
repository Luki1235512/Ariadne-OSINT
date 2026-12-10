import { sql } from "kysely";
import type { EventsResponse } from "@ariadne/shared";
import type { Db } from "../schema/tables.js";

export const MAX_EVENTS_PER_RESPONSE = 1000;

export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface EventsInAreaRequest {
  bbox: BoundingBox;
  since: Date;
  limit?: number;
}

interface EventRow {
  id: string;
  display_name: string;
  category: string;
  publisher: string | null;
  official: boolean;
  starts_at: Date;
  lon: number;
  lat: number;
}

export async function eventsInArea(db: Db, request: EventsInAreaRequest): Promise<EventsResponse> {
  const { bbox, since } = request;
  const limit = Math.min(
    Math.max(1, Math.trunc(request.limit ?? MAX_EVENTS_PER_RESPONSE)),
    MAX_EVENTS_PER_RESPONSE,
  );

  const result = await sql<EventRow>`
    SELECT o.id, o.display_name,
      o.properties->>'category' AS category,
      o.properties->>'publisher' AS publisher,
      o.properties->>'official' = 'true' AS official,
      t.starts_at,
      ST_X(g.geom) AS lon,
      ST_Y(g.geom) AS lat
    FROM object_geometries g
    JOIN objects o ON o.id = g.object_id
    JOIN object_times t ON t.object_id = g.object_id
    WHERE g.kind = 'point'
      AND g.geom && ST_MakeEnvelope(${bbox.west}, ${bbox.south}, ${bbox.east}, ${bbox.north}, 4326)
      AND o.type = 'Event'
      AND t.starts_at >= ${since}
    ORDER BY t.starts_at DESC, o.id
    LIMIT ${limit + 1}
  `.execute(db);

  const rows = result.rows.slice(0, limit);
  return {
    events: rows.map((row) => ({
      id: row.id,
      displayName: row.display_name,
      category: row.category,
      publisher: row.publisher,
      official: row.official,
      startsAt: row.starts_at.toISOString(),
      point: [row.lon, row.lat],
    })),
    truncated: result.rows.length > limit,
  };
}
