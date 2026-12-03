import { parseArgs } from "node:util";
import { z } from "zod";
import { CaCertSchema, createDb } from "@ariadne/db";
import { GdeltFileClient } from "./feed/files.js";
import { importGdeltReports } from "./import.js";

const USAGE = [
  "Usage: pnpm ingest:gdelt",
  "  Reads the GDELT files of the last hour into DATABASE_URL, oldest first, up to the first one\n  not online yet.",
].join("\n");

parseArgs({ options: {} });

const Args = z.object({
  databaseUrl: z.string().min(1, "DATABASE_URL is not set. Copy .env.example to .env."),
  caCert: CaCertSchema.optional(),
});
const args = Args.safeParse({
  databaseUrl: process.env.DATABASE_URL ?? "",
  caCert: process.env.DATABASE_CA_CERT,
});
if (!args.success) {
  console.error(`${z.prettifyError(args.error)}\n\n${USAGE}`);
  process.exit(1);
}

const db = createDb({
  connectionString: args.data.databaseUrl,
  ...(args.data.caCert === undefined ? {} : { caCert: args.data.caCert }),
});
try {
  const started = Date.now();
  const report = await importGdeltReports(db, new GdeltFileClient(), {
    now: new Date(),
    maxFiles: 4,
  });
  if (report.filesRead === 0 && report.waitingFor !== null) {
    console.log(`Not online yet: ${report.waitingFor}`);
    console.log("GDELT listed it before publishing it. Try again later.");
  } else {
    console.log(
      `Files read: ${String(report.filesRead)}, last: ${String(report.lastFile?.toISOString())}`,
    );
    console.log(`Lines: ${String(report.lines)}, unreadable: ${String(report.unreadable)}`);
    console.log("Skipped:", report.skipped);
    console.log("Reports:", report.reports);
  }
  console.log(`Took ${String(Math.round((Date.now() - started) / 1000))} s`);
} catch (error) {
  console.error(`GDELT import failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
