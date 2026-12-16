import { upsertObject, upsertPoint, upsertSource, type Db, type WriteResult } from "@ariadne/db";
import { DEV_SOURCE_ID, devReports } from "./reports.js";

export type DevSeedReport = Record<WriteResult, number>;

export async function seedDevReports(db: Db, now: Date): Promise<DevSeedReport> {
  await upsertSource(db, {
    id: DEV_SOURCE_ID,
    name: "Synthetic development reports",
    publisher: "Ariadne development seed",
    url: "https://example.org/synthetic",
    license: "CC0-1.0",
    licenseUrl: null,
    retrievedAt: now.toISOString(),
  });

  const counts: DevSeedReport = { created: 0, updated: 0, unchanged: 0, suppressed: 0 };
  for (const report of devReports(now)) {
    const result = await upsertObject(db, report.event, [
      { sourceId: DEV_SOURCE_ID, recordRef: report.event.id },
    ]);
    counts[result] += 1;
    if (result !== "suppressed") {
      await upsertPoint(db, {
        objectId: report.event.id,
        sourceId: DEV_SOURCE_ID,
        position: report.position,
      });
    }
  }
  return counts;
}
