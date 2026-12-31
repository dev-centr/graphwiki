import { openGraphWikiDb, seedDemoDatabase } from "@dev-centr/graphwiki";
import type { DatabaseSync } from "node:sqlite";

const GLOBAL_DB_KEY = "__GRAPHWIKI_DEMO_DB__";

export function setDemoDb(db: DatabaseSync): void {
  (globalThis as Record<string, unknown>)[GLOBAL_DB_KEY] = db;
}

export function getDemoDb(): DatabaseSync {
  const g = globalThis as Record<string, unknown>;
  let demoDb = g[GLOBAL_DB_KEY] as DatabaseSync | undefined;
  if (!demoDb) {
    demoDb = openGraphWikiDb();
    seedDemoDatabase(demoDb);
    g[GLOBAL_DB_KEY] = demoDb;
  }
  return demoDb;
}
