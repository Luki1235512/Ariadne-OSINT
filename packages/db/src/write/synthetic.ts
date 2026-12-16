import type { Kysely } from "kysely";
import type { Database } from "../schema/tables.js";
import { inTransaction } from "./common.js";

export const SYNTHETIC_NAMESPACE = "synthetic";

const PATTERN = `${SYNTHETIC_NAMESPACE}:%`;

export interface SyntheticRemoval {
  objects: number;
  sources: number;
}

export async function removeSyntheticData(db: Kysely<Database>): Promise<SyntheticRemoval> {
  return inTransaction(db, async (trx) => {
    const objects = await trx.deleteFrom("objects").where("id", "like", PATTERN).executeTakeFirst();
    const sources = await trx.deleteFrom("sources").where("id", "like", PATTERN).executeTakeFirst();
    return { objects: Number(objects.numDeletedRows), sources: Number(sources.numDeletedRows) };
  });
}
