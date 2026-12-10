import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { eventsInArea, type Db } from "@ariadne/db";
import {
  DEFAULT_EVENT_WINDOW,
  EVENT_WINDOW_HOURS,
  EVENT_WINDOWS,
  type EventsResponse,
} from "@ariadne/shared";
import { sendError } from "../http/errors.js";
import { RATE_LIMITS, routeLimit } from "../security/rate-limits.js";

const HOUR = 60 * 60 * 1000;

const NUMBER = String.raw`-?\d{1,3}(?:\.\d{1,7})?`;
const BBOX_PATTERN = new RegExp(`^${NUMBER}(?:,${NUMBER}){3}$`);

const longitude = z.number().min(-180).max(180);
const latitude = z.number().min(-90).max(90);

export const Bbox = z
  .string()
  .regex(BBOX_PATTERN)
  .transform((value) => value.split(",").map(Number))
  .pipe(z.tuple([longitude, latitude, longitude, latitude]))
  .transform(([west, south, east, north]) => ({ west, south, east, north }))
  .refine((bbox) => bbox.west < bbox.east && bbox.south < bbox.north);

export const EventsQuery = z.strictObject({
  bbox: Bbox,
  window: z.enum(EVENT_WINDOWS).default(DEFAULT_EVENT_WINDOW),
});

export function registerEventRoutes(app: FastifyInstance, db: Db): void {
  app.get("/api/events", { config: routeLimit(RATE_LIMITS.events) }, async (request, reply) => {
    const query = EventsQuery.safeParse(request.query);
    if (!query.success) {
      return sendError(
        reply,
        400,
        "INVALID_REQUEST",
        `Expected /api/events?bbox=west,south,east,north in degrees with west < east and south < north, and optionally window=${EVENT_WINDOWS.join("|")}`,
      );
    }

    const { bbox, window } = query.data;
    const since = new Date(Date.now() - EVENT_WINDOW_HOURS[window] * HOUR);
    const body: EventsResponse = await eventsInArea(db, { bbox, since });

    reply.header("cache-control", "public, max-age=60");
    return reply.send(body);
  });
}
