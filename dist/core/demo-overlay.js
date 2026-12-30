import { randomBytes } from "node:crypto";
import { mergeSiteConfig } from "./site-config.js";
export const DEMO_COOKIE_NAME = "gw_demo_session";
export const DEMO_RETENTION_DAYS = 30;
export const DEFAULT_DEMO_TTL_MS = DEMO_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 500;
const DEMO_SESSIONS_DDL = `
CREATE TABLE IF NOT EXISTS demo_sessions (
  session_id TEXT PRIMARY KEY,
  handle TEXT NOT NULL DEFAULT 'demo-admin',
  overrides_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  last_accessed_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  expires_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_demo_sessions_expires ON demo_sessions(expires_at_ms);
`;
function rowToSession(row) {
    let overrides = {};
    try {
        const parsed = JSON.parse(row.overrides_json || "{}");
        if (parsed && typeof parsed === "object")
            overrides = parsed;
    }
    catch {
        overrides = {};
    }
    return {
        sessionId: row.session_id,
        handle: row.handle,
        createdAt: row.created_at,
        lastAccessedAt: row.last_accessed_at,
        expiresAt: row.expires_at,
        expiresAtMs: Number(row.expires_at_ms),
        overrides,
    };
}
/**
 * Persistent Demo Admin workspace store backed by SQLite when a database is attached,
 * with an in-memory fallback when no database is provided. Changes made by a demo
 * admin remain isolated to their private workspace and are retained for 30 days
 * by default (sliding expiry on writes) without modifying the shared demo wiki.
 */
export class DemoOverlayStore {
    sessions = new Map();
    db = null;
    ttlMs;
    maxSessions;
    constructor(opts) {
        this.ttlMs =
            opts?.ttlMs ?? ((opts?.retentionDays ?? DEMO_RETENTION_DAYS) * 24 * 60 * 60 * 1000);
        this.maxSessions = opts?.maxSessions ?? MAX_SESSIONS;
        if (opts?.db) {
            this.attachDb(opts.db);
        }
    }
    getTtlMs() {
        return this.ttlMs;
    }
    getRetentionDays() {
        return Math.max(1, Math.round(this.ttlMs / (24 * 60 * 60 * 1000)));
    }
    attachDb(db) {
        if (this.db)
            return;
        this.db = db;
        this.db.exec(DEMO_SESSIONS_DDL);
    }
    prune(now = Date.now()) {
        if (this.db) {
            this.db.prepare("DELETE FROM demo_sessions WHERE expires_at_ms <= ?").run(now);
            const count = this.db.prepare("SELECT COUNT(*) AS c FROM demo_sessions").get().c;
            if (count > this.maxSessions) {
                this.db
                    .prepare(`DELETE FROM demo_sessions WHERE session_id IN (
              SELECT session_id FROM demo_sessions ORDER BY last_accessed_at ASC, created_at ASC LIMIT ?
            )`)
                    .run(count - this.maxSessions);
            }
            return;
        }
        for (const [id, sess] of this.sessions) {
            if (sess.expiresAtMs <= now) {
                this.sessions.delete(id);
            }
        }
        if (this.sessions.size > this.maxSessions) {
            const oldestFirst = Array.from(this.sessions.values()).sort((a, b) => a.lastAccessedAt.localeCompare(b.lastAccessedAt));
            const excess = this.sessions.size - this.maxSessions;
            for (let i = 0; i < excess; i++) {
                this.sessions.delete(oldestFirst[i].sessionId);
            }
        }
    }
    createSession(rawHandle) {
        this.prune();
        const sessionId = randomBytes(24).toString("base64url");
        const handle = (rawHandle || "demo-admin").trim().slice(0, 40) || "demo-admin";
        const now = Date.now();
        const nowIso = new Date(now).toISOString();
        const expiresAtMs = now + this.ttlMs;
        const expiresAt = new Date(expiresAtMs).toISOString();
        const session = {
            sessionId,
            handle,
            createdAt: nowIso,
            lastAccessedAt: nowIso,
            expiresAt,
            expiresAtMs,
            overrides: {},
        };
        if (this.db) {
            this.db
                .prepare(`INSERT INTO demo_sessions (session_id, handle, overrides_json, created_at, last_accessed_at, expires_at, expires_at_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?)`)
                .run(session.sessionId, session.handle, "{}", session.createdAt, session.lastAccessedAt, session.expiresAt, session.expiresAtMs);
            return session;
        }
        this.sessions.set(sessionId, session);
        return session;
    }
    getSession(sessionId) {
        if (!sessionId)
            return null;
        this.prune();
        if (this.db) {
            const row = this.db
                .prepare(`SELECT session_id, handle, overrides_json, created_at, last_accessed_at, expires_at, expires_at_ms
           FROM demo_sessions WHERE session_id = ?`)
                .get(sessionId);
            return row ? rowToSession(row) : null;
        }
        return this.sessions.get(sessionId) ?? null;
    }
    setOverrides(baseConfig, sessionId, patch) {
        const sess = this.getSession(sessionId);
        if (!sess)
            return null;
        // Sanitize through mergeSiteConfig so disallowed SVG/colors/types never persist in the workspace
        const merged = mergeSiteConfig({ ...baseConfig, ...sess.overrides }, patch);
        const nextOverrides = { ...sess.overrides };
        const allowed = [
            "siteName",
            "eyebrowText",
            "heroTitle",
            "heroSubtitle",
            "searchPlaceholder",
            "iconPreset",
            "customIconSvg",
            "accentPrimary",
            "accentHeroBase",
            "uiSkin",
            "enabledFormats",
            "showFederationBanner",
            "footerDisclaimer",
            "aboutUrl",
        ];
        for (const k of allowed) {
            if (Object.prototype.hasOwnProperty.call(patch, k)) {
                nextOverrides[k] = merged[k];
            }
        }
        const now = Date.now();
        sess.overrides = nextOverrides;
        sess.lastAccessedAt = new Date(now).toISOString();
        sess.expiresAtMs = now + this.ttlMs;
        sess.expiresAt = new Date(sess.expiresAtMs).toISOString();
        if (this.db) {
            this.db
                .prepare(`UPDATE demo_sessions
           SET overrides_json = ?, last_accessed_at = ?, expires_at = ?, expires_at_ms = ?
           WHERE session_id = ?`)
                .run(JSON.stringify(sess.overrides), sess.lastAccessedAt, sess.expiresAt, sess.expiresAtMs, sess.sessionId);
        }
        return sess;
    }
    resetOverrides(sessionId) {
        const sess = this.getSession(sessionId);
        if (!sess)
            return null;
        const now = Date.now();
        sess.overrides = {};
        sess.lastAccessedAt = new Date(now).toISOString();
        sess.expiresAtMs = now + this.ttlMs;
        sess.expiresAt = new Date(sess.expiresAtMs).toISOString();
        if (this.db) {
            this.db
                .prepare(`UPDATE demo_sessions
           SET overrides_json = '{}', last_accessed_at = ?, expires_at = ?, expires_at_ms = ?
           WHERE session_id = ?`)
                .run(sess.lastAccessedAt, sess.expiresAt, sess.expiresAtMs, sess.sessionId);
        }
        return sess;
    }
    deleteSession(sessionId) {
        if (!sessionId)
            return;
        if (this.db) {
            this.db.prepare("DELETE FROM demo_sessions WHERE session_id = ?").run(sessionId);
            return;
        }
        this.sessions.delete(sessionId);
    }
}
export function readDemoCookie(req) {
    const cookieHeader = req.headers.get("cookie") || "";
    for (const part of cookieHeader.split(";")) {
        const [k, ...v] = part.trim().split("=");
        if (k === DEMO_COOKIE_NAME) {
            return decodeURIComponent(v.join("="));
        }
    }
    return null;
}
export function buildDemoCookie(sessionId, isHttps, ttlMs = DEFAULT_DEMO_TTL_MS) {
    const parts = [
        `${DEMO_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${Math.max(60, Math.floor(ttlMs / 1000))}`,
    ];
    if (isHttps)
        parts.push("Secure");
    return parts.join("; ");
}
export function clearDemoCookie() {
    return `${DEMO_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
