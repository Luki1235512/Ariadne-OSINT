import { upsertObject, upsertPoint, upsertSource, type Db, type WriteResult } from "@ariadne/db";
import { GdeltError, type GdeltFiles } from "./feed/files.js";
import { filesToRead, fileTime } from "./feed/schedule.js";
import { parseGkgLine } from "./records/gkg.js";
import { mapRecord, type SkipReason } from "./records/map.js";
import { GDELT_SOURCE_ID, gdeltSource } from "./source.js";

const GIVE_UP_AFTER_MS = 3 * 60 * 60_000;

export interface GdeltImportOptions {
  now: Date;
  after?: Date | undefined;
  maxFiles?: number;
}

export interface GdeltImportReport {
  lastFile: Date | undefined;
  filesRead: number;
  filesSkipped: number;
  waitingFor: string | null;
  lines: number;
  unreadable: number;
  skipped: Record<SkipReason, number>;
  reports: Record<WriteResult, number>;
}

export async function importGdeltReports(
  db: Db,
  files: GdeltFiles,
  options: GdeltImportOptions,
): Promise<GdeltImportReport> {
  const result: GdeltImportReport = {
    lastFile: options.after,
    filesRead: 0,
    filesSkipped: 0,
    waitingFor: null,
    lines: 0,
    unreadable: 0,
    skipped: { language: 0, topic: 0, place: 0, title: 0, url: 0 },
    reports: { created: 0, updated: 0, unchanged: 0, suppressed: 0 },
  };
  const newest = await files.latestGkgFile();
  const candidates = filesToRead(newest, options.after, options.maxFiles ?? 8);
  if (candidates.length === 0) {
    return result;
  }

  await upsertSource(db, gdeltSource(options.now));
  const seen = new Set<string>();

  for (const file of candidates) {
    const time = fileTime(file);
    const linesBefore = result.lines;
    try {
      await importFile(db, files, file, seen, result);
    } catch (error) {
      const missing = error instanceof GdeltError && error.notFound && result.lines === linesBefore;
      if (!missing) {
        throw error;
      }
      const old = time !== null && options.now.getTime() - time.getTime() > GIVE_UP_AFTER_MS;
      if (!old) {
        result.waitingFor = file;
        return result;
      }
      result.filesSkipped += 1;
      result.lastFile = time;
      continue;
    }
    result.filesRead += 1;
    result.lastFile = time ?? result.lastFile;
  }
  return result;
}

async function importFile(
  db: Db,
  files: GdeltFiles,
  file: string,
  seen: Set<string>,
  result: GdeltImportReport,
): Promise<void> {
  for await (const line of files.gkgLines(file)) {
    if (line.trim() === "") {
      continue;
    }
    result.lines += 1;
    const record = parseGkgLine(line);
    if (record === null) {
      result.unreadable += 1;
      continue;
    }
    const mapped = mapRecord(record, GDELT_SOURCE_ID);
    if (!mapped.ok) {
      result.skipped[mapped.reason] += 1;
      continue;
    }
    const { event, point, recordRef } = mapped.report;
    if (seen.has(event.id)) {
      continue;
    }
    seen.add(event.id);

    const written = await db.transaction().execute(async (trx) => {
      const status = await upsertObject(trx, event, [{ sourceId: GDELT_SOURCE_ID, recordRef }]);
      if (status === "suppressed") {
        return status;
      }
      const pointStatus = await upsertPoint(trx, point);
      return status === "unchanged" && pointStatus !== "unchanged" ? "updated" : status;
    });
    result.reports[written] += 1;
  }
}
