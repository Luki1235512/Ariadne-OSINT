import { createHash } from "node:crypto";
import type { z } from "zod";
import type { EVENT_CATEGORIES, EventInput, PointInput } from "@ariadne/shared";
import type { GkgLocation, GkgRecord } from "./gkg.js";
import { GDELT_LANGUAGES, GDELT_THEMES } from "./queries.js";

type Category = (typeof EVENT_CATEGORIES)[number];
type Precision = "country" | "region" | "city";

export interface MappedReport {
  event: z.input<typeof EventInput>;
  point: z.input<typeof PointInput>;
  recordRef: string;
}

export type SkipReason = "language" | "topic" | "place" | "title" | "url";

export type MapResult = { ok: true; report: MappedReport } | { ok: false; reason: SkipReason };

const PRECISION: Readonly<Record<number, Precision>> = {
  1: "country",
  2: "region",
  5: "region",
  3: "city",
  4: "city",
};
const RANK: Readonly<Record<Precision, number>> = { country: 1, region: 2, city: 3 };

export function categoryOf(themes: readonly string[]): Category | null {
  const present = new Set(themes);
  return GDELT_THEMES.find(([theme]) => present.has(theme))?.[1] ?? null;
}

export function mainPlace(
  locations: readonly GkgLocation[],
): { location: GkgLocation; precision: Precision } | null {
  let best: { location: GkgLocation; precision: Precision } | null = null;
  for (const location of locations) {
    const precision = PRECISION[location.type];
    if (precision !== undefined && (best === null || RANK[precision] > RANK[best.precision])) {
      best = { location, precision };
    }
  }
  return best;
}

export function articleId(url: string): string {
  return `gdelt:article:${createHash("sha256").update(url).digest("hex").slice(0, 32)}`;
}

export function mapRecord(record: GkgRecord, sourceId: string): MapResult {
  if (record.language === null || !GDELT_LANGUAGES.includes(record.language)) {
    return { ok: false, reason: "language" };
  }
  const category = categoryOf(record.themes);
  if (category === null) {
    return { ok: false, reason: "topic" };
  }
  const place = mainPlace(record.locations);
  if (place === null) {
    return { ok: false, reason: "place" };
  }
  if (record.title === null) {
    return { ok: false, reason: "title" };
  }
  if (!/^https?:\/\//.test(record.url) || record.url.length > 1000) {
    return { ok: false, reason: "url" };
  }

  const id = articleId(record.url);
  return {
    ok: true,
    report: {
      event: {
        id,
        type: "Event",
        countryCode: null,
        displayName: record.title.slice(0, 500),
        startsAt: record.seenAt.toISOString(),
        endsAt: null,
        properties: {
          kind: "media_report",
          category,
          official: false,
          url: record.url,
          publisher: record.domain.trim().slice(0, 200) || null,
          placeName: place.location.name.slice(0, 200),
          locationPrecision: place.precision,
        },
      },
      point: {
        objectId: id,
        sourceId,
        position: [place.location.longitude, place.location.latitude],
      },
      recordRef: record.url,
    },
  };
}
