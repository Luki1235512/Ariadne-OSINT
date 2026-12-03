import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { removeObject } from "@ariadne/db";
import { createTestDb, resetData } from "@ariadne/db/test-support";
import { GdeltError, type GdeltFiles } from "./feed/files.js";
import { importGdeltReports } from "./import.js";
import { articleId } from "./records/map.js";

const db = createTestDb();

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await resetData(db);
});

function line(fields: Record<number, string>): string {
  const all = Array.from({ length: 27 }, (_, index) => fields[index] ?? "");
  return all.join("\t");
}

function article(url: string, themes: string, places: string, title: string, language = "pol") {
  return line({
    1: "20261119151500",
    3: "example.pl",
    4: url,
    7: themes,
    9: places,
    25: `srclc:${language};eng:GT-${language.toUpperCase()} 1.0`,
    26: `<PAGE_TITLE>${title}</PAGE_TITLE>`,
  });
}

const drones = "https://example.pl/drony";
const march = "https://example.pl/marsz";

const LINES = [
  article(
    drones,
    "MILITARY;ARMEDCONFLICT",
    "1#Latvia#LG#LG#57#25#LG;4#Riga, Riga, Latvia#LG#LG25#56.95#24.1#1",
    "Drony nad &#x141;otw&#x105;",
  ),
  article(
    march,
    "PROTEST",
    "4#Warsaw, Mazowieckie, Poland#PL#PL78#52.25#21#1",
    "Marsz w Warszawie",
  ),
  article(
    "https://example.pl/szpital",
    "TAX_HEALTH",
    "4#Kielce, Swietokrzyskie, Poland#PL#PL84#50.83#20.67#1",
    "Szpital",
  ),
  article("https://example.pl/bez-miejsca", "MILITARY", "", "Bez miejsca"),
  article(
    "https://example.ua/drones",
    "MILITARY",
    "4#Kyiv, Kyyiv, Misto, Ukraine#UP#UP12#50.43#30.52#1",
    "Дрони",
    "ukr",
  ),
  article(drones, "MILITARY", "4#Riga, Riga, Latvia#LG#LG25#56.95#24.1#1", "Drony nad Łotwą"),
  "not a GKG line",
  "",
];

const url = (stamp: string) =>
  `https://data.gdeltproject.org/gdeltv2/${stamp}.translation.gkg.csv.zip`;
const FILE = url("20261119151500");

async function* toAsync(lines: readonly string[]): AsyncGenerator<string> {
  for (const line of lines) {
    yield await Promise.resolve(line);
  }
}

function missing(file: string): AsyncIterable<string> {
  return {
    [Symbol.asyncIterator]: () => ({
      next: () =>
        Promise.reject(new GdeltError(`GDELT answered 404 for ${file}`, { notFound: true })),
    }),
  };
}

function fakeFiles(
  online: Record<string, readonly string[]>,
  newest?: string,
): GdeltFiles & {
  reads: string[];
} {
  const reads: string[] = [];
  const keys = Object.keys(online);
  return {
    reads,
    latestGkgFile: () => Promise.resolve(newest ?? keys[keys.length - 1] ?? FILE),
    gkgLines: (file) => {
      reads.push(file);
      const lines = online[file];
      return lines === undefined ? missing(file) : toAsync(lines);
    },
  };
}

const now = new Date("2026-11-19T15:20:00Z");
const after = new Date("2026-11-19T15:00:00Z");

describe("importGdeltReports", () => {
  it("stores one event per matching Polish article, at its most specific place", async () => {
    const report = await importGdeltReports(db, fakeFiles({ [FILE]: LINES }), { now, after });

    expect(report).toMatchObject({
      lastFile: new Date("2026-11-19T15:15:00Z"),
      filesRead: 1,
      waitingFor: null,
      lines: 7,
      unreadable: 1,
      skipped: { language: 1, topic: 1, place: 1, title: 0, url: 0 },
      reports: { created: 2, updated: 0, unchanged: 0, suppressed: 0 },
    });

    const rows = await db
      .selectFrom("objects")
      .innerJoin("object_geometries", "object_geometries.object_id", "objects.id")
      .select(["objects.display_name", "objects.properties"])
      .select((eb) => eb.fn<string>("ST_AsText", ["object_geometries.geom"]).as("point"))
      .where("objects.type", "=", "Event")
      .orderBy("objects.display_name")
      .execute();
    expect(rows.map((row) => [row.display_name, row.properties.category, row.point])).toEqual([
      ["Drony nad Łotwą", "armed_conflict", "POINT(24.1 56.95)"],
      ["Marsz w Warszawie", "protest", "POINT(21 52.25)"],
    ]);
  });

  it("reads nothing when the newest file was already read", async () => {
    const files = fakeFiles({ [FILE]: LINES });

    const report = await importGdeltReports(db, files, {
      now,
      after: new Date("2026-11-19T15:15:00Z"),
    });

    expect(report.filesRead).toBe(0);
    expect(files.reads).toEqual([]);
  });

  it("catches up on several files, oldest first", async () => {
    const files = fakeFiles({
      [url("20261119143000")]: [LINES[0] ?? ""],
      [url("20261119144500")]: [],
      [url("20261119150000")]: [LINES[1] ?? ""],
    });

    const report = await importGdeltReports(db, files, {
      now,
      after: new Date("2026-11-19T14:15:00Z"),
    });

    expect(files.reads).toEqual([
      url("20261119143000"),
      url("20261119144500"),
      url("20261119150000"),
    ]);
    expect(report).toMatchObject({
      filesRead: 3,
      lastFile: new Date("2026-11-19T15:00:00Z"),
      reports: { created: 2 },
    });
  });

  it("waits at the first file that is listed but not online yet", async () => {
    const files = fakeFiles({ [url("20261119144500")]: [LINES[0] ?? ""] }, url("20261119151500"));

    const report = await importGdeltReports(db, files, {
      now,
      after: new Date("2026-11-19T14:30:00Z"),
    });

    expect(files.reads).toEqual([url("20261119144500"), url("20261119150000")]);
    expect(report).toMatchObject({
      filesRead: 1,
      lastFile: new Date("2026-11-19T14:45:00Z"),
      waitingFor: url("20261119150000"),
    });
  });

  it("skips a file that is still missing hours after its time", async () => {
    const files = fakeFiles({ [url("20261119120000")]: [LINES[1] ?? ""] }, url("20261119120000"));

    const report = await importGdeltReports(db, files, {
      now,
      after: new Date("2026-11-19T11:30:00Z"),
    });

    expect(report).toMatchObject({
      filesSkipped: 1,
      filesRead: 1,
      waitingFor: null,
      lastFile: new Date("2026-11-19T12:00:00Z"),
    });
  });

  it("changes nothing when a later file repeats the same articles", async () => {
    await importGdeltReports(db, fakeFiles({ [FILE]: LINES }), { now, after });

    const again = await importGdeltReports(db, fakeFiles({ [url("20261119153000")]: LINES }), {
      now,
      after: new Date("2026-11-19T15:15:00Z"),
    });

    expect(again.reports).toEqual({ created: 0, updated: 0, unchanged: 2, suppressed: 0 });
  });

  it("does not bring back a removed report", async () => {
    await importGdeltReports(db, fakeFiles({ [FILE]: LINES }), { now, after });
    await removeObject(db, articleId(march), "removal on request");

    const again = await importGdeltReports(db, fakeFiles({ [url("20261119153000")]: LINES }), {
      now,
      after: new Date("2026-11-19T15:15:00Z"),
    });

    expect(again.reports.suppressed).toBe(1);
  });
});
