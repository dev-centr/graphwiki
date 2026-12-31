import { DurableObject } from "cloudflare:workers";
import {
  GRAPHWIKI_SCHEMA_SQL,
  ensureMetadataColumns,
  seedDemoDatabase,
} from "@dev-centr/graphwiki";
import { handleRequest } from "../dist/server/server.js";

interface SqlCursor {
  toArray(): Record<string, unknown>[];
  rowsWritten?: number;
}

interface SqlStorageLike {
  exec(query: string, ...bindings: unknown[]): SqlCursor;
}

interface Env {
  DEMO_DO: DurableObjectNamespace<OceanWikiDemoDO>;
  GRAPHWIKI_PUBLIC_URL?: string;
  GRAPHWIKI_DEMO_MODE?: string;
}

function normalizeParam(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  return value;
}

function splitSqlStatements(sqlText: string): string[] {
  const statements: string[] = [];
  let buf = "";
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i];
    const next = sqlText[i + 1];
    if (ch === "'" && !inDouble) {
      buf += ch;
      if (inSingle && next === "'") {
        buf += next;
        i++;
      } else {
        inSingle = !inSingle;
      }
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      buf += ch;
      continue;
    }
    if (!inSingle && !inDouble && ch === "-" && next === "-") {
      while (i < sqlText.length && sqlText[i] !== "\n") i++;
      continue;
    }
    if (!inSingle && !inDouble && ch === ";") {
      const trimmed = buf.trim();
      if (trimmed) statements.push(trimmed);
      buf = "";
      continue;
    }
    buf += ch;
  }
  const tail = buf.trim();
  if (tail) statements.push(tail);
  return statements;
}

function isIgnoredDoStatement(stmt: string): boolean {
  const s = stmt.trim().replace(/;+\s*$/, "");
  if (!s) return true;
  if (/^PRAGMA\s+(journal_mode|foreign_keys)\b/i.test(s)) return true;
  if (/^(BEGIN(\s+(IMMEDIATE|DEFERRED|EXCLUSIVE))?|COMMIT|END|ROLLBACK)$/i.test(s)) return true;
  return false;
}

function createDoSqliteShim(sql: SqlStorageLike) {
  return {
    exec(sqlText: string): void {
      const filtered = splitSqlStatements(sqlText).filter((s) => !isIgnoredDoStatement(s));
      if (!filtered.length) return;
      try {
        sql.exec(filtered.join(";\n") + ";");
      } catch {
        for (const stmt of filtered) {
          sql.exec(stmt);
        }
      }
    },
    prepare(query: string) {
      const pragmaMatch = query.trim().match(/^PRAGMA\s+table_info\s*\(\s*([A-Za-z0-9_]+)\s*\)\s*;?$/i);
      return {
        all(...rawParams: unknown[]): Record<string, unknown>[] {
          const params = rawParams.map(normalizeParam);
          if (pragmaMatch) {
            try {
              return sql.exec(query, ...params).toArray();
            } catch {
              return sql.exec("SELECT name FROM pragma_table_info(?)", pragmaMatch[1]).toArray();
            }
          }
          return sql.exec(query, ...params).toArray();
        },
        get(...rawParams: unknown[]): Record<string, unknown> | undefined {
          const params = rawParams.map(normalizeParam);
          if (pragmaMatch) {
            try {
              const rows = sql.exec(query, ...params).toArray();
              return rows.length ? rows[0] : undefined;
            } catch {
              const rows = sql.exec("SELECT name FROM pragma_table_info(?)", pragmaMatch[1]).toArray();
              return rows.length ? rows[0] : undefined;
            }
          }
          const rows = sql.exec(query, ...params).toArray();
          return rows.length ? rows[0] : undefined;
        },
        run(...rawParams: unknown[]): { changes: number; lastInsertRowid: number } {
          const params = rawParams.map(normalizeParam);
          const cursor = sql.exec(query, ...params);
          const changes = Number(cursor.rowsWritten ?? 0);
          let lastInsertRowid = 0;
          if (/^\s*INSERT\b/i.test(query)) {
            const rows = sql.exec("SELECT last_insert_rowid() AS id").toArray();
            lastInsertRowid = Number(rows[0]?.id ?? 0);
          }
          return { changes, lastInsertRowid };
        },
      };
    },
  };
}

export class OceanWikiDemoDO extends DurableObject<Env> {
  private readonly db: ReturnType<typeof createDoSqliteShim>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.db = createDoSqliteShim(ctx.storage.sql as unknown as SqlStorageLike);

    ctx.blockConcurrencyWhile(async () => {
      this.db.exec(GRAPHWIKI_SCHEMA_SQL);
      ensureMetadataColumns(this.db as any);

      const sliceCount = Number(
        (this.db.prepare("SELECT COUNT(*) AS c FROM slice_definitions").get() as { c?: number } | undefined)?.c ?? 0
      );
      if (sliceCount === 0) {
        this.db.exec(`
          INSERT INTO slice_definitions (slug, name, description, edge_types_json, root_kinds_json, include_contextual, sort_order)
          VALUES
            ('overview', 'Overview', 'Top-level concepts and how they branch into specific topics.', '["contains","implements","aliases","includes"]', '["concept","topic","category"]', 0, 1),
            ('structure', 'Structure', 'Parent-child and part-of hierarchies across articles.', '["contains","part_of","includes","implements"]', '["topic","entity","category"]', 0, 2),
            ('connections', 'Connections', 'Cross-cutting relationships such as dependencies, influences, and related topics.', '["depends_on","related_to","conflicts_with","supersedes"]', '["concept","topic","entity"]', 1, 3),
            ('sources', 'Sources', 'Primary references, archives, and citations linked to articles.', '["documents","observed_in","references","aliases"]', '["source","source_repo"]', 0, 4);
        `);
      }

      seedDemoDatabase(this.db as any);
    });
  }

  async fetch(request: Request): Promise<Response> {
    (globalThis as Record<string, unknown>).__GRAPHWIKI_DEMO_DB__ = this.db;
    if (typeof process !== "undefined" && process.env) {
      process.env.GRAPHWIKI_PUBLIC_URL = this.env.GRAPHWIKI_PUBLIC_URL || "https://demo.graphwiki.dev";
      process.env.GRAPHWIKI_DEMO_MODE = this.env.GRAPHWIKI_DEMO_MODE || "true";
    }
    return await handleRequest(request);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const stub = env.DEMO_DO.getByName("ocean-wiki-demo-v1");
    return await stub.fetch(request);
  },
};
