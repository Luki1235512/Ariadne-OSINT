import { createDb, ping } from "@ariadne/db";
import { loadConfig } from "./config.js";
import { buildJobs } from "./jobs/index.js";
import { startJobs } from "./jobs/scheduler.js";
import { buildServer } from "./server.js";

const config = loadConfig(process.env);
const db = createDb({
  connectionString: config.DATABASE_URL,
  ...(config.DATABASE_CA_CERT === undefined ? {} : { caCert: config.DATABASE_CA_CERT }),
});
const app = buildServer({ config, db });

try {
  await ping(db);
} catch (error) {
  app.log.fatal({ err: error }, "cannot reach the database; check DATABASE_URL");
  await db.destroy();
  process.exit(1);
}

const jobs = startJobs(buildJobs(config, db), app.log);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    app.log.info({ signal }, "shutting down");
    jobs.stop();
    app
      .close()
      .then(() => db.destroy())
      .then(
        () => process.exit(0),
        (error: unknown) => {
          app.log.error({ err: error }, "error during shutdown");
          process.exit(1);
        },
      );
  });
}

await app.listen({ host: config.HOST, port: config.PORT });
