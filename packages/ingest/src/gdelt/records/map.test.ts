import { describe, expect, it } from "vitest";
import { EventInput } from "@ariadne/shared";
import type { GkgRecord } from "./gkg.js";
import { articleId, categoryOf, mainPlace, mapRecord } from "./map.js";

const record: GkgRecord = {
  seenAt: new Date("2026-11-19T15:15:00Z"),
  domain: "example.pl",
  url: "https://example.pl/swiat/drony-nad-lotwa/123",
  themes: ["TAX_FNCACT_SOLDIERS", "MILITARY", "ARMEDCONFLICT"],
  locations: [
    { type: 1, name: "Latvia", latitude: 57, longitude: 25 },
    { type: 4, name: "Riga, Riga, Latvia", latitude: 56.95, longitude: 24.1 },
    { type: 4, name: "Tallinn, Harjumaa, Estonia", latitude: 59.43, longitude: 24.73 },
  ],
  language: "pol",
  title: "Drony nad Łotwą",
};

describe("categoryOf", () => {
  it("takes the first matching theme in priority order, not in the article's order", () => {
    expect(categoryOf(["MILITARY", "ARMEDCONFLICT"])).toBe("armed_conflict");
  });

  it("matches whole themes only", () => {
    expect(categoryOf(["TAX_ELECTIONS", "EPU_ELECTION_LIKE"])).toBeNull();
    expect(categoryOf(["ELECTION"])).toBe("politics");
  });
});

describe("mainPlace", () => {
  it("prefers a city over a region over a country, and the first of equals", () => {
    expect(mainPlace(record.locations)?.location.name).toBe("Riga, Riga, Latvia");
    expect(
      mainPlace([
        { type: 1, name: "Poland", latitude: 52, longitude: 20 },
        { type: 5, name: "Silesia", latitude: 51, longitude: 18 },
      ]),
    ).toMatchObject({ location: { name: "Silesia" }, precision: "region" });
  });

  it("finds nothing among unknown place types", () => {
    expect(mainPlace([{ type: 9, name: "?", latitude: 0, longitude: 0 }])).toBeNull();
  });
});

describe("mapRecord", () => {
  it("maps a matching article to one valid event at its most specific place", () => {
    const result = mapRecord(record, "gdelt:gkg");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(EventInput.safeParse(result.report.event).success).toBe(true);
    expect(result.report.event).toMatchObject({
      id: articleId(record.url),
      displayName: "Drony nad Łotwą",
      startsAt: "2026-11-19T15:15:00.000Z",
      properties: {
        category: "armed_conflict",
        official: false,
        publisher: "example.pl",
        placeName: "Riga, Riga, Latvia",
        locationPrecision: "city",
      },
    });
    expect(result.report.point.position).toEqual([24.1, 56.95]);
  });

  const skips: [Partial<GkgRecord>, string][] = [
    [{ language: "ukr" }, "language"],
    [{ language: null }, "language"],
    [{ themes: ["TAX_FNCACT_SOLDIERS"] }, "topic"],
    [{ locations: [] }, "place"],
    [{ title: null }, "title"],
    [{ url: "javascript:alert(1)" }, "url"],
  ];
  it.each(skips)("skips %o (%s)", (change, reason) => {
    expect(mapRecord({ ...record, ...change }, "gdelt:gkg")).toEqual({ ok: false, reason });
  });

  it("gives an article the same ID every time", () => {
    expect(articleId(record.url)).toBe(articleId(record.url));
    expect(articleId(record.url)).toMatch(/^gdelt:article:[0-9a-f]{32}$/);
  });
});
