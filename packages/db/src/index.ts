export {
  CaCertSchema,
  createDb,
  createPool,
  tlsOptions,
  type ConnectionOptions,
} from "./connection.js";
export { DbWriteError, type DbErrorCode } from "./errors.js";
export { ping } from "./health.js";
export {
  DEFAULT_MIGRATIONS_DIR,
  migrate,
  readMigrations,
  type Migration,
} from "./migrate/migrate.js";
export {
  eventsInArea,
  MAX_EVENTS_PER_RESPONSE,
  type BoundingBox,
  type EventsInAreaRequest,
} from "./read/events.js";
export { getObjectDetails, MAX_LINKS_PER_RESPONSE } from "./read/object-details.js";
export { escapeLike, MAX_SEARCH_RESULTS, MIN_SEARCH_LENGTH, searchObjects } from "./read/search.js";
export { adminAreaTile, type AdminTileRequest } from "./read/tiles.js";
export type { Database, Db } from "./schema/tables.js";
export {
  deleteEventsEndedBefore,
  removeObject,
  removeSyntheticData,
  SYNTHETIC_NAMESPACE,
  upsertBoundary,
  upsertLink,
  upsertObject,
  upsertPoint,
  upsertSource,
  type SyntheticRemoval,
  type WriteResult,
} from "./write/index.js";
