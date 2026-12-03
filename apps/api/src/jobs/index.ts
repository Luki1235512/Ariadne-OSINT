import { deleteEventsEndedBefore, type Db } from "@ariadne/db";
import { GdeltFileClient, importGdeltReports } from "@ariadne/ingest";
import type { Config } from "../config.js";
import type { Job } from "./scheduler.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const EVENT_RETENTION_DAYS = 30;

export function buildJobs(config: Pick<Config, "GDELT_ENABLED">, db: Db): Job[] {
  const jobs: Job[] = [
    {
      name: "event-retention",
      intervalMs: DAY,
      firstRunAfterMs: 5 * MINUTE,
      run: async () => {
        const cutoff = new Date(Date.now() - EVENT_RETENTION_DAYS * DAY);
        return { deleted: await deleteEventsEndedBefore(db, cutoff) };
      },
    },
  ];

  if (config.GDELT_ENABLED) {
    const files = new GdeltFileClient();
    let after: Date | undefined;
    jobs.push({
      name: "gdelt",
      intervalMs: 15 * MINUTE,
      firstRunAfterMs: MINUTE,
      run: async () => {
        const report = await importGdeltReports(db, files, { now: new Date(), after });
        after = report.lastFile;
        return { ...report, lastFile: report.lastFile?.toISOString() ?? null };
      },
    });
  }
  return jobs;
}
