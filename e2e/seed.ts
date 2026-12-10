import {
  upsertBoundary,
  upsertLink,
  upsertObject,
  upsertPoint,
  upsertSource,
  type Db,
} from "@ariadne/db";
import type { AreaGeometry } from "@ariadne/shared";

const SOURCE = "test:dataset:e2e";

interface Unit {
  id: string;
  name: string;
  level: number;
  parent: string | null;
  box: [number, number, number, number];
}

export const UNITS: Unit[] = [
  { id: "pl:teryt:14", name: "mazowieckie", level: 1, parent: null, box: [20, 51, 22, 53] },
  {
    id: "pl:teryt:1401",
    name: "powiat białobrzeski",
    level: 2,
    parent: "pl:teryt:14",
    box: [20.6, 51.5, 21, 51.9],
  },
  {
    id: "pl:teryt:1465",
    name: "powiat Warszawa",
    level: 2,
    parent: "pl:teryt:14",
    box: [20.9, 52.1, 21.2, 52.4],
  },
  {
    id: "pl:teryt:140101",
    name: "Białobrzegi",
    level: 3,
    parent: "pl:teryt:1401",
    box: [20.6, 51.6, 20.7, 51.7],
  },
  {
    id: "pl:teryt:146501",
    name: "Warszawa",
    level: 3,
    parent: "pl:teryt:1465",
    box: [20.9, 52.1, 21.2, 52.4],
  },
];

const HOUR = 60 * 60 * 1000;

interface Report {
  id: string;
  headline: string;
  hoursAgo: number;
  position: [number, number];
}

export const STACKED_POINT: [number, number] = [20.3, 51.3];
export const SINGLE_POINT: [number, number] = [21.7, 52.8];

export const REPORTS: Report[] = [
  {
    id: "test:event:newest",
    headline: "Ćwiczenia wojskowe pod Radomiem",
    hoursAgo: 1,
    position: STACKED_POINT,
  },
  {
    id: "test:event:second",
    headline: "Konwój na drodze krajowej",
    hoursAgo: 2,
    position: STACKED_POINT,
  },
  {
    id: "test:event:yesterday",
    headline: "Protest rolników",
    hoursAgo: 30,
    position: STACKED_POINT,
  },
  {
    id: "test:event:days-ago",
    headline: "Wizyta ministra obrony",
    hoursAgo: 72,
    position: SINGLE_POINT,
  },
  {
    id: "test:event:weeks-ago",
    headline: "Stary raport",
    hoursAgo: 20 * 24,
    position: [20.5, 52.7],
  },
];

function rectangle([west, south, east, north]: Unit["box"]): AreaGeometry {
  return {
    type: "Polygon",
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  };
}

export async function seed(db: Db): Promise<void> {
  await upsertSource(db, {
    id: SOURCE,
    name: "Synthetic e2e data",
    publisher: "Ariadne tests",
    url: "https://example.org/e2e",
    license: "CC0-1.0",
    licenseUrl: null,
    retrievedAt: "2026-11-09T08:00:00Z",
  });
  for (const unit of UNITS) {
    await upsertObject(
      db,
      {
        id: unit.id,
        type: "Location",
        countryCode: "PL",
        displayName: unit.name,
        properties: {
          kind: "administrative_area",
          adminLevel: unit.level,
          areaKm2: 1,
          countryData: {},
        },
      },
      [{ sourceId: SOURCE, recordRef: unit.id }],
    );
    await upsertBoundary(db, {
      objectId: unit.id,
      sourceId: SOURCE,
      geometry: rectangle(unit.box),
    });
  }
  for (const unit of UNITS) {
    if (unit.parent !== null) {
      await upsertLink(
        db,
        {
          id: `${unit.id}/located_in/${unit.parent}`,
          type: "located_in",
          fromObjectId: unit.id,
          toObjectId: unit.parent,
          properties: {},
          validFrom: null,
          validTo: null,
          confidence: null,
        },
        [{ sourceId: SOURCE, recordRef: unit.id }],
      );
    }
  }

  const now = Date.now();
  for (const report of REPORTS) {
    await upsertObject(
      db,
      {
        id: report.id,
        type: "Event",
        countryCode: null,
        displayName: report.headline,
        startsAt: new Date(now - report.hoursAgo * HOUR).toISOString(),
        endsAt: null,
        properties: {
          kind: "media_report",
          category: "military",
          official: false,
          url: `https://example.org/news/${report.id.split(":").at(-1) ?? ""}`,
          publisher: "example.org",
          placeName: "Synthetic place, Mazowieckie, Poland",
          locationPrecision: "city",
        },
      },
      [{ sourceId: SOURCE, recordRef: report.id }],
    );
    await upsertPoint(db, { objectId: report.id, sourceId: SOURCE, position: report.position });
  }
}
