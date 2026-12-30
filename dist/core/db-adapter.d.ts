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
            all<T = Record<string, unknown>>(): Promise<{
                results?: T[];
            }>;
            first<T = Record<string, unknown>>(): Promise<T | null>;
            run(): Promise<{
                meta?: {
                    changes?: number;
                    last_row_id?: number;
                };
            }>;
        };
    };
    batch(stmts: unknown[]): Promise<unknown>;
    exec(sql: string): Promise<unknown>;
}
/** Cloudflare D1 adapter (production Workers runtime). */
export declare function createD1Adapter(d1: D1DatabaseLike): DbAdapter;
/** Minimal interface matching `@libsql/client` (Turso / Netlify adapter). */
export interface LibSqlClientLike {
    execute(input: string | {
        sql: string;
        args?: unknown[];
    }): Promise<{
        rows: Array<Record<string, unknown>>;
        rowsAffected: number;
        lastInsertRowid?: bigint | number;
    }>;
    batch(stmts: Array<{
        sql: string;
        args?: unknown[];
    }>, mode?: string): Promise<unknown>;
    executeMultiple(sql: string): Promise<void>;
}
/** Turso / libSQL adapter. */
export declare function createLibSqlAdapter(client: LibSqlClientLike): DbAdapter;
/** Local Node 24 `node:sqlite` (`DatabaseSync`) adapter. */
export declare function createNodeSqliteAdapter(db: DatabaseSync): DbAdapter;
