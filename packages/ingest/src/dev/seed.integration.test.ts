import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eventsInArea, removeObject, removeSyntheticData, upsertSource } from "@ariadne/db";
import { createTestDb, resetData } from "@ariadne/db/test-support";
import { DEV_SOURCE_ID, devReports } from "./reports.js";
import { seedDevReports } from "./seed.js";

const db = createTestDb();

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await resetData(db);
});

const NOW = new Date();
const WORLD = { west: -180, south: -90, east: 180, north: 90 };
const MONTH_AGO = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000);
const total = devReports(NOW).length;

async function countObjects(): Promise<number> {
  const row = await db
    .selectFrom("objects")
    .select((eb) => eb.fn.countAll<string>().as("count"))
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

describe("seedDevReports", () => {
  it("writes every synthetic report with its point", async () => {
    const counts = await seedDevReports(db, NOW);

    expect(counts.created).toBe(total);
    const found = await eventsInArea(db, { bbox: WORLD, since: MONTH_AGO });
    expect(found.events).toHaveLength(total);
    expect(found.events.every((event) => event.id.startsWith("synthetic:event:"))).toBe(true);
  });

  it("can run again without creating duplicates", async () => {
    await seedDevReports(db, NOW);
    const counts = await seedDevReports(db, NOW);

    expect(counts).toEqual({ created: 0, updated: 0, unchanged: total, suppressed: 0 });
    expect(await countObjects()).toBe(total);
  });

  it("skips a report that was removed on request", async () => {
    const [first] = devReports(NOW);
    await seedDevReports(db, NOW);
    await removeObject(db, first?.event.id ?? "", "test");

    const counts = await seedDevReports(db, NOW);

    expect(counts.suppressed).toBe(1);
    expect(await countObjects()).toBe(total - 1);
  });
});

describe("removeSyntheticData", () => {
  it("deletes synthetic objects and sources and leaves other data alone", async () => {
    await upsertSource(db, {
      id: "test:dataset:real",
      name: "Other data",
      publisher: "Tests",
      url: "https://example.org/real",
      license: "CC0-1.0",
      licenseUrl: null,
      retrievedAt: NOW.toISOString(),
    });
    await seedDevReports(db, NOW);

    const removed = await removeSyntheticData(db);

    expect(removed).toEqual({ objects: total, sources: 1 });
    expect(await countObjects()).toBe(0);
    const sources = await db.selectFrom("sources").select("id").execute();
    expect(sources.map((source) => source.id)).toEqual(["test:dataset:real"]);
    expect(sources.some((source) => source.id === DEV_SOURCE_ID)).toBe(false);
  });

  it("lets the same reports be seeded again", async () => {
    await seedDevReports(db, NOW);
    await removeSyntheticData(db);

    const counts = await seedDevReports(db, NOW);

    expect(counts.created).toBe(total);
  });
});
