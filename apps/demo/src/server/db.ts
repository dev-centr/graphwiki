import { openGraphWikiDb, seedDemoDatabase } from "@dev-centr/graphwiki";
import type { DatabaseSync } from "node:sqlite";

let demoDb: DatabaseSync | null = null;

export function getDemoDb(): DatabaseSync {
  if (!demoDb) {
    demoDb = openGraphWikiDb();
    seedDemoDatabase(demoDb);
  }
  return demoDb;
}
