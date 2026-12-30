import type { DatabaseSync } from "node:sqlite";

export interface DbRunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface DbStatement {
  sql: string;
  params?: unknown[];
}

/**
 * Uniform async database adapter supporting Cloudflare D1, Turso / libSQL,
 * and local Node 24 `node:sqlite`.
 */
export interface DbAdapter {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<DbRunResult>;
  batch(stmts: DbStatement[]): Promise<void>;
  execSchema(sql: string): Promise<void>;
}

/** Minimal Cloudflare D1 interface (no globalWorkers type dependency required). */
export interface D1DatabaseLike {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
      run(): Promise<{ meta?: { changes?: number; last_row_id?: number } }>;
    };
  };
  batch(stmts: unknown[]): Promise<unknown>;
  exec(sql: string): Promise<unknown>;
}

/** Cloudflare D1 adapter (production Workers runtime). */
export function createD1Adapter(d1: D1DatabaseLike): DbAdapter {
  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await d1.prepare(sql).bind(...params).all<T>();
      return (res.results ?? []) as T[];
    },
    async first<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      const row = await d1.prepare(sql).bind(...params).first<T>();
      return (row ?? null) as T | null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<DbRunResult> {
      const res = await d1.prepare(sql).bind(...params).run();
      return {
        changes: Number(res.meta?.changes ?? 0),
        lastInsertRowid: Number(res.meta?.last_row_id ?? 0),
      };
    },
    async batch(stmts: DbStatement[]): Promise<void> {
      if (!stmts.length) return;
      const prepared = stmts.map((s) => d1.prepare(s.sql).bind(...(s.params ?? [])));
      await d1.batch(prepared);
    },
    async execSchema(sql: string): Promise<void> {
      await d1.exec(sql);
    },
  };
}

/** Minimal interface matching `@libsql/client` (Turso / Netlify adapter). */
export interface LibSqlClientLike {
  execute(input: string | { sql: string; args?: unknown[] }): Promise<{
    rows: Array<Record<string, unknown>>;
    rowsAffected: number;
    lastInsertRowid?: bigint | number;
  }>;
  batch(stmts: Array<{ sql: string; args?: unknown[] }>, mode?: string): Promise<unknown>;
  executeMultiple(sql: string): Promise<void>;
}

/** Turso / libSQL adapter. */
export function createLibSqlAdapter(client: LibSqlClientLike): DbAdapter {
  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await client.execute({ sql, args: params });
      return res.rows as unknown as T[];
    },
    async first<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      const res = await client.execute({ sql, args: params });
      return (res.rows[0] ?? null) as unknown as T | null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<DbRunResult> {
      const res = await client.execute({ sql, args: params });
      return {
        changes: Number(res.rowsAffected ?? 0),
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
      };
    },
    async batch(stmts: DbStatement[]): Promise<void> {
      if (!stmts.length) return;
      await client.batch(
        stmts.map((s) => ({ sql: s.sql, args: s.params ?? [] })),
        "write"
      );
    },
    async execSchema(sql: string): Promise<void> {
      await client.executeMultiple(sql);
    },
  };
}

/** Local Node 24 `node:sqlite` (`DatabaseSync`) adapter. */
export function createNodeSqliteAdapter(db: DatabaseSync): DbAdapter {
  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      return db.prepare(sql).all(...(params as any[])) as unknown as T[];
    },
    async first<T>(sql: string, params: unknown[] = []): Promise<T | null> {
      const row = db.prepare(sql).get(...(params as any[])) as unknown as T | undefined;
      return row ?? null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<DbRunResult> {
      const res = db.prepare(sql).run(...(params as any[]));
      return {
        changes: Number(res.changes ?? 0),
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
      };
    },
    async batch(stmts: DbStatement[]): Promise<void> {
      if (!stmts.length) return;
      db.exec("BEGIN;");
      try {
        for (const s of stmts) {
          db.prepare(s.sql).run(...((s.params ?? []) as any[]));
        }
        db.exec("COMMIT;");
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
    },
    async execSchema(sql: string): Promise<void> {
      db.exec(sql);
    },
  };
}
