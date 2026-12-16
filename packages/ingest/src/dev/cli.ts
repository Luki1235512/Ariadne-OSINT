import { parseArgs } from "node:util";
import { createDb, removeSyntheticData } from "@ariadne/db";
import { isLocalDatabaseUrl } from "./guard.js";
import { seedDevReports } from "./seed.js";

const USAGE = [
  "Usage: pnpm seed:dev [--remove]",
  "  Writes synthetic media reports (IDs starting with synthetic:) into DATABASE_URL.",
  "  --remove  deletes all synthetic objects and sources instead.",
  "  Runs only against a database on localhost.",
].join("\n");

let remove: boolean;
try {
  const { values } = parseArgs({ options: { remove: { type: "boolean", default: false } } });
  remove = values.remove;
} catch (error) {
  console.error(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`);
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL ?? "";
if (databaseUrl === "") {
  console.error(`DATABASE_URL is not set. Copy .env.example to .env.\n\n${USAGE}`);
  process.exit(1);
}
if (!isLocalDatabaseUrl(databaseUrl)) {
  console.error(
    "Refusing to run: DATABASE_URL does not point to localhost. " +
      "Synthetic data never goes into a hosted database.",
  );
  process.exit(1);
}

const db = createDb({ connectionString: databaseUrl, maxConnections: 2 });
try {
  if (remove) {
    const removed = await removeSyntheticData(db);
    console.log(
      `Removed ${String(removed.objects)} synthetic objects and ${String(removed.sources)} sources`,
    );
  } else {
    const counts = await seedDevReports(db, new Date());
    console.log("Synthetic reports:", counts);
  }
} catch (error) {
  console.error(`seed:dev failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
