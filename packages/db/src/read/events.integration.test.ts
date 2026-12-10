import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, resetData } from "../test-support/index.js";
import { upsertObject, upsertPoint, upsertSource } from "../write/index.js";
import { eventsInArea } from "./events.js";

const db = createTestDb();

afterAll(async () => {
  await db.destroy();
});

const sourceId = "test:dataset:events-in-area";
const poland = { west: 14.1, south: 49, east: 24.2, north: 54.9 };
const since = new Date("2026-11-20T00:00:00Z");

async function addEvent(
  id: string,
  startsAt: string,
  position: [number, number],
  official = false,
): Promise<void> {
  await upsertObject(
    db,
    {
      id,
      type: "Event",
      countryCode: null,
      displayName: `Report ${id}`,
      startsAt,
      endsAt: null,
      properties: {
        kind: "media_report",
        category: "military",
        official,
        url: "https://example.org/news",
        publisher: "example.org",
        placeName: "Somewhere",
        locationPrecision: "city",
      },
    },
    [{ sourceId, recordRef: id }],
  );
  await upsertPoint(db, { objectId: id, sourceId, position });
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
    retrievedAt: "2026-11-25T08:00:00Z",
  });
  await addEvent("test:event:warsaw", "2026-11-24T10:00:00Z", [21.01, 52.23]);
  await addEvent("test:event:krakow", "2026-11-25T09:00:00Z", [19.94, 50.06], true);
  await addEvent("test:event:same-time", "2026-11-24T10:00:00Z", [18.6, 54.35]);
  await addEvent("test:event:old", "2026-11-10T10:00:00Z", [21.01, 52.23]);
  await addEvent("test:event:vilnius", "2026-11-24T10:00:00Z", [25.28, 54.69]);

  await upsertObject(
    db,
    {
      id: "test:loc:town",
      type: "Location",
      countryCode: "PL",
      displayName: "Town",
      properties: { kind: "administrative_area", adminLevel: 3, areaKm2: null, countryData: {} },
    },
    [{ sourceId, recordRef: "town" }],
  );
  await upsertPoint(db, { objectId: "test:loc:town", sourceId, position: [20, 51] });
});

describe("eventsInArea", () => {
  it("returns events in the area since the given time, newest first", async () => {
    const result = await eventsInArea(db, { bbox: poland, since });

    expect(result.truncated).toBe(false);
    expect(result.events.map((event) => event.id)).toEqual([
      "test:event:krakow",
      "test:event:same-time",
      "test:event:warsaw",
    ]);
  });

  it("returns the fields the map and the list need", async () => {
    const result = await eventsInArea(db, { bbox: poland, since, limit: 1 });

    expect(result.events).toEqual([
      {
        id: "test:event:krakow",
        displayName: "Report test:event:krakow",
        category: "military",
        publisher: "example.org",
        official: true,
        startsAt: "2026-11-25T09:00:00.000Z",
        point: [19.94, 50.06],
      },
    ]);
  });

  it("says when the result was cut off at the limit", async () => {
    const cut = await eventsInArea(db, { bbox: poland, since, limit: 2 });
    const exact = await eventsInArea(db, { bbox: poland, since, limit: 3 });

    expect(cut.events).toHaveLength(2);
    expect(cut.truncated).toBe(true);
    expect(exact.events).toHaveLength(3);
    expect(exact.truncated).toBe(false);
  });

  it("includes events on the edge of the area and excludes those outside", async () => {
    const edge = { west: 21.01, south: 52.23, east: 26, north: 55 };
    const result = await eventsInArea(db, { bbox: edge, since });

    expect(result.events.map((event) => event.id)).toEqual([
      "test:event:vilnius",
      "test:event:warsaw",
    ]);
  });

  it("returns an empty list for an area without events", async () => {
    const atlantic = { west: -40, south: 30, east: -30, north: 40 };

    expect(await eventsInArea(db, { bbox: atlantic, since })).toEqual({
      events: [],
      truncated: false,
    });
  });

  it("caps the limit at the maximum", async () => {
    const result = await eventsInArea(db, { bbox: poland, since, limit: 100_000 });

    expect(result.events).toHaveLength(3);
  });
});
