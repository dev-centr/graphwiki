import type { DatabaseSync } from "node:sqlite";
import { type WikiSiteConfig } from "./site-config.ts";
export declare const DEMO_COOKIE_NAME = "gw_demo_session";
export declare const DEMO_RETENTION_DAYS = 30;
export declare const DEFAULT_DEMO_TTL_MS: number;
export interface DemoSession {
    sessionId: string;
    handle: string;
    createdAt: string;
    lastAccessedAt: string;
    expiresAt: string;
    expiresAtMs: number;
    overrides: Partial<WikiSiteConfig>;
}
/**
 * Persistent Demo Admin workspace store backed by SQLite when a database is attached,
 * with an in-memory fallback when no database is provided. Changes made by a demo
 * admin remain isolated to their private workspace and are retained for 30 days
 * by default (sliding expiry on writes) without modifying the shared demo wiki.
 */
export declare class DemoOverlayStore {
    private sessions;
    private db;
    private ttlMs;
    private maxSessions;
    constructor(opts?: {
        db?: DatabaseSync;
        ttlMs?: number;
        retentionDays?: number;
        maxSessions?: number;
    });
    getTtlMs(): number;
    getRetentionDays(): number;
    attachDb(db: DatabaseSync): void;
    prune(now?: number): void;
    createSession(rawHandle?: string): DemoSession;
    getSession(sessionId: string | null | undefined): DemoSession | null;
    setOverrides(baseConfig: WikiSiteConfig, sessionId: string, patch: Partial<WikiSiteConfig>): DemoSession | null;
    resetOverrides(sessionId: string): DemoSession | null;
    deleteSession(sessionId: string | null | undefined): void;
}
export declare function readDemoCookie(req: Request): string | null;
export declare function buildDemoCookie(sessionId: string, isHttps: boolean, ttlMs?: number): string;
export declare function clearDemoCookie(): string;
