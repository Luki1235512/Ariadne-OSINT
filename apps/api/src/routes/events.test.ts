import { afterAll, describe, expect, it } from "vitest";
import { createDb } from "@ariadne/db";
import { buildServer } from "../server.js";
import { EventsQuery } from "./events.js";

const poland = "14.1,49,24.2,54.9";

describe("EventsQuery", () => {
  it("reads the bbox and defaults the window to 7 days", () => {
    expect(EventsQuery.parse({ bbox: poland })).toEqual({
      bbox: { west: 14.1, south: 49, east: 24.2, north: 54.9 },
      window: "7d",
    });
  });

  it("accepts each window and the whole world", () => {
    expect(EventsQuery.parse({ bbox: "-180,-90,180,90", window: "24h" }).window).toBe("24h");
    expect(EventsQuery.parse({ bbox: poland, window: "30d" }).window).toBe("30d");
  });

  it.each([
    ["no bbox", {}],
    ["three numbers", { bbox: "14,49,24" }],
    ["five numbers", { bbox: "14,49,24,54,1" }],
    ["words", { bbox: "west,south,east,north" }],
    ["spaces", { bbox: "14, 49, 24, 54" }],
    ["an exponent", { bbox: "1e1,49,24,54" }],
    ["too many decimals", { bbox: "14.12345678,49,24,54" }],
    ["a longitude beyond 180", { bbox: "14,49,180.5,54" }],
    ["a latitude beyond 90", { bbox: "14,49,24,91" }],
    ["west not less than east", { bbox: "24,49,14,54" }],
    ["south not less than north", { bbox: "14,54,24,54" }],
    ["a repeated bbox", { bbox: [poland, poland] }],
    ["an unknown window", { bbox: poland, window: "1y" }],
    ["an unknown parameter", { bbox: poland, limit: "10" }],
  ])("rejects %s", (_name, query) => {
    expect(EventsQuery.safeParse(query).success).toBe(false);
  });
});

describe("GET /api/events, invalid requests", () => {
  const db = createDb({ connectionString: "postgres://unused@127.0.0.1:1/unused" });
  const app = buildServer({ config: { LOG_LEVEL: "silent" }, db });

  afterAll(async () => {
    await app.close();
    await db.destroy();
  });

  it.each([
    "/api/events",
    "/api/events?bbox=14,49,24",
    "/api/events?bbox=24,49,14,54",
    `/api/events?bbox=${poland}&window=1y`,
    `/api/events?bbox=${poland}&x=1`,
  ])("returns 400 with an error code for %s", async (url) => {
    const response = await app.inject({ method: "GET", url });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: "INVALID_REQUEST" } });
  });
});
