import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { upsertObject, upsertPoint, upsertSource } from "@ariadne/db";
import { createTestDb, resetData } from "@ariadne/db/test-support";
import type { EventsResponse } from "@ariadne/shared";
import { buildServer } from "../server.js";

const db = createTestDb();
const app = buildServer({ config: { LOG_LEVEL: "silent" }, db });

afterAll(async () => {
  await app.close();
  await db.destroy();
});

const sourceId = "test:dataset:api-events";
const HOUR = 60 * 60 * 1000;

async function addEvent(id: string, hoursAgo: number): Promise<void> {
  await upsertObject(
    db,
    {
      id,
      type: "Event",
      countryCode: null,
      displayName: `Report ${id}`,
      startsAt: new Date(Date.now() - hoursAgo * HOUR).toISOString(),
      endsAt: null,
      properties: {
        kind: "media_report",
        category: "politics",
        official: false,
        url: "https://example.org/news",
        publisher: "example.org",
        placeName: "Warszawa",
        locationPrecision: "city",
      },
    },
    [{ sourceId, recordRef: id }],
  );
  await upsertPoint(db, { objectId: id, sourceId, position: [21.01, 52.23] });
}

beforeAll(async () => {
  await resetData(db);
  await upsertSource(db, {
    id: sourceId,
    name: "Synthetic events",
    publisher: "Ariadne tests",
    url: "https://example.org/events",
    license: "CC0-1.0",
    licenseUrl: null,
    retrievedAt: new Date().toISOString(),
  });
  await addEvent("test:event:today", 2);
  await addEvent("test:event:last-week", 3 * 24);
  await addEvent("test:event:last-month", 20 * 24);
});

const url = (window?: string) =>
  `/api/events?bbox=14.1,49,24.2,54.9${window === undefined ? "" : `&window=${window}`}`;

const ids = (body: EventsResponse) => body.events.map((event) => event.id);

describe("GET /api/events", () => {
  it("returns the last 7 days by default, cached for a minute", async () => {
    const response = await app.inject({ method: "GET", url: url() });

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("public, max-age=60");
    expect(response.json<EventsResponse>()).toMatchObject({ truncated: false });
    expect(ids(response.json<EventsResponse>())).toEqual([
      "test:event:today",
      "test:event:last-week",
    ]);
  });

  it.each([
    ["24h", ["test:event:today"]],
    ["30d", ["test:event:today", "test:event:last-week", "test:event:last-month"]],
  ])("filters by the %s window", async (window, expected) => {
    const response = await app.inject({ method: "GET", url: url(window) });

    expect(response.statusCode).toBe(200);
    expect(ids(response.json<EventsResponse>())).toEqual(expected);
  });
});
