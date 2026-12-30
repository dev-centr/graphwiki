import { type WikiSiteConfig } from "./site-config.ts";
export declare const DEMO_COOKIE_NAME = "gw_demo_session";
export interface DemoSession {
    sessionId: string;
    handle: string;
    createdAt: string;
    expiresAt: string;
    expiresAtMs: number;
    overrides: Partial<WikiSiteConfig>;
}
/**
 * Ephemeral in-memory overlay store for Demo Admin sessions.
 * Changes made by a demo admin live strictly inside their session and
 * never mutate the shared demo wiki database.
 */
export declare class DemoOverlayStore {
    private sessions;
    private ttlMs;
    private maxSessions;
    constructor(opts?: {
        ttlMs?: number;
        maxSessions?: number;
    });
    prune(now?: number): void;
    createSession(rawHandle?: string): DemoSession;
    getSession(sessionId: string | null | undefined): DemoSession | null;
    setOverrides(baseConfig: WikiSiteConfig, sessionId: string, patch: Partial<WikiSiteConfig>): DemoSession | null;
    resetOverrides(sessionId: string): DemoSession | null;
    deleteSession(sessionId: string | null | undefined): void;
}
export declare function readDemoCookie(req: Request): string | null;
export declare function buildDemoCookie(sessionId: string, isHttps: boolean): string;
export declare function clearDemoCookie(): string;
