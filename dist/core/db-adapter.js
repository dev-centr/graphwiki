/** Cloudflare D1 adapter (production Workers runtime). */
export function createD1Adapter(d1) {
    return {
        async query(sql, params = []) {
            const res = await d1.prepare(sql).bind(...params).all();
            return (res.results ?? []);
        },
        async first(sql, params = []) {
            const row = await d1.prepare(sql).bind(...params).first();
            return (row ?? null);
        },
        async execute(sql, params = []) {
            const res = await d1.prepare(sql).bind(...params).run();
            return {
                changes: Number(res.meta?.changes ?? 0),
                lastInsertRowid: Number(res.meta?.last_row_id ?? 0),
            };
        },
        async batch(stmts) {
            if (!stmts.length)
                return;
            const prepared = stmts.map((s) => d1.prepare(s.sql).bind(...(s.params ?? [])));
            await d1.batch(prepared);
        },
        async execSchema(sql) {
            await d1.exec(sql);
        },
    };
}
/** Turso / libSQL adapter. */
export function createLibSqlAdapter(client) {
    return {
        async query(sql, params = []) {
            const res = await client.execute({ sql, args: params });
            return res.rows;
        },
        async first(sql, params = []) {
            const res = await client.execute({ sql, args: params });
            return (res.rows[0] ?? null);
        },
        async execute(sql, params = []) {
            const res = await client.execute({ sql, args: params });
            return {
                changes: Number(res.rowsAffected ?? 0),
                lastInsertRowid: Number(res.lastInsertRowid ?? 0),
            };
        },
        async batch(stmts) {
            if (!stmts.length)
                return;
            await client.batch(stmts.map((s) => ({ sql: s.sql, args: s.params ?? [] })), "write");
        },
        async execSchema(sql) {
            await client.executeMultiple(sql);
        },
    };
}
/** Local Node 24 `node:sqlite` (`DatabaseSync`) adapter. */
export function createNodeSqliteAdapter(db) {
    return {
        async query(sql, params = []) {
            return db.prepare(sql).all(...params);
        },
        async first(sql, params = []) {
            const row = db.prepare(sql).get(...params);
            return row ?? null;
        },
        async execute(sql, params = []) {
            const res = db.prepare(sql).run(...params);
            return {
                changes: Number(res.changes ?? 0),
                lastInsertRowid: Number(res.lastInsertRowid ?? 0),
            };
        },
        async batch(stmts) {
            if (!stmts.length)
                return;
            db.exec("BEGIN;");
            try {
                for (const s of stmts) {
                    db.prepare(s.sql).run(...(s.params ?? []));
                }
                db.exec("COMMIT;");
            }
            catch (err) {
                db.exec("ROLLBACK;");
                throw err;
            }
        },
        async execSchema(sql) {
            db.exec(sql);
        },
    };
}
