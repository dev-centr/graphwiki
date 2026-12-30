import { randomBytes } from "node:crypto";
import { mergeSiteConfig } from "./site-config.js";
export const DEMO_COOKIE_NAME = "gw_demo_session";
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 500;
/**
 * Ephemeral in-memory overlay store for Demo Admin sessions.
 * Changes made by a demo admin live strictly inside their session and
 * never mutate the shared demo wiki database.
 */
export class DemoOverlayStore {
    sessions = new Map();
    ttlMs;
    maxSessions;
    constructor(opts) {
        this.ttlMs = opts?.ttlMs ?? DEFAULT_TTL_MS;
        this.maxSessions = opts?.maxSessions ?? MAX_SESSIONS;
    }
    prune(now = Date.now()) {
        for (const [id, sess] of this.sessions) {
            if (sess.expiresAtMs <= now) {
                this.sessions.delete(id);
            }
        }
        while (this.sessions.size > this.maxSessions) {
            const oldest = this.sessions.keys().next().value;
            if (!oldest)
                break;
            this.sessions.delete(oldest);
        }
    }
    createSession(rawHandle) {
        this.prune();
        const sessionId = randomBytes(24).toString("base64url");
        const handle = (rawHandle || "demo-admin").trim().slice(0, 40) || "demo-admin";
        const now = Date.now();
        const expiresAtMs = now + this.ttlMs;
        const session = {
            sessionId,
            handle,
            createdAt: new Date(now).toISOString(),
            expiresAt: new Date(expiresAtMs).toISOString(),
            expiresAtMs,
            overrides: {},
        };
        this.sessions.set(sessionId, session);
        return session;
    }
    getSession(sessionId) {
        if (!sessionId)
            return null;
        this.prune();
        return this.sessions.get(sessionId) ?? null;
    }
    setOverrides(baseConfig, sessionId, patch) {
        const sess = this.getSession(sessionId);
        if (!sess)
            return null;
        // Sanitize through mergeSiteConfig so disallowed SVG/colors/types never persist in overlay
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
        sess.overrides = nextOverrides;
        return sess;
    }
    resetOverrides(sessionId) {
        const sess = this.getSession(sessionId);
        if (!sess)
            return null;
        sess.overrides = {};
        return sess;
    }
    deleteSession(sessionId) {
        if (!sessionId)
            return;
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
export function buildDemoCookie(sessionId, isHttps) {
    const parts = [
        `${DEMO_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${Math.floor(DEFAULT_TTL_MS / 1000)}`,
    ];
    if (isHttps)
        parts.push("Secure");
    return parts.join("; ");
}
export function clearDemoCookie() {
    return `${DEMO_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
