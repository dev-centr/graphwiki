import type { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes } from "node:crypto";
import { createSession, hashPassword, parseCookies, randomToken, sha256Hex } from "./auth.ts";

export type OAuthProviderId = "oidc" | "github" | "google" | "dev";

export interface OAuthProviderConfig {
  id: OAuthProviderId;
  name: string;
  clientId: string;
  clientSecret: string;
  issuer?: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  userinfoUrl?: string;
  scopes: string;
}

export interface PublicOAuthProvider {
  id: OAuthProviderId;
  name: string;
}

export interface OAuthUserProfile {
  provider: OAuthProviderId;
  subject: string;
  email: string;
  displayName: string;
  suggestedUsername: string;
}

export interface PendingOAuthSignup {
  provider: OAuthProviderId;
  email: string;
  suggestedUsername: string;
  displayName: string;
  expiresAt: string;
}

export type OAuthCallbackOutcome =
  | {
      status: "logged_in";
      user: { id: number; username: string; email: string; role: "admin" | "editor" };
      sessionToken: string;
      provider: OAuthProviderId;
    }
  | ({
      status: "pending_signup";
      pendingToken: string;
    } & PendingOAuthSignup);

export interface OAuthStateCookiePayload {
  provider: OAuthProviderId;
  state: string;
  codeVerifier: string;
  createdAt: number;
}

export class OAuthSignupError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const OAUTH_STATE_COOKIE = "gw_oauth_state";
const PENDING_SIGNUP_TTL_MS = 15 * 60 * 1000;
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,40}$/;

function sanitizeSuggestedUsername(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/@.*$/, "")
    .replace(/[^a-z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 32);
  return cleaned.length >= 3 ? cleaned : "";
}

function base64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function sha256Base64Url(input: string): string {
  return base64Url(createHash("sha256").update(input, "utf8").digest());
}

export function listConfiguredOAuthProviders(env: NodeJS.ProcessEnv = process.env): OAuthProviderConfig[] {
  const providers: OAuthProviderConfig[] = [];

  if (env.OAUTH_OIDC_CLIENT_ID && env.OAUTH_OIDC_CLIENT_SECRET && (env.OAUTH_OIDC_ISSUER || env.OAUTH_OIDC_AUTH_URL)) {
    providers.push({
      id: "oidc",
      name: (env.OAUTH_OIDC_NAME || "OIDC / userdata.cloud").trim(),
      clientId: env.OAUTH_OIDC_CLIENT_ID.trim(),
      clientSecret: env.OAUTH_OIDC_CLIENT_SECRET.trim(),
      issuer: env.OAUTH_OIDC_ISSUER?.trim(),
      authorizeUrl: env.OAUTH_OIDC_AUTH_URL?.trim(),
      tokenUrl: env.OAUTH_OIDC_TOKEN_URL?.trim(),
      userinfoUrl: env.OAUTH_OIDC_USERINFO_URL?.trim(),
      scopes: (env.OAUTH_OIDC_SCOPES || "openid profile email").trim(),
    });
  }

  if (env.OAUTH_GITHUB_CLIENT_ID && env.OAUTH_GITHUB_CLIENT_SECRET) {
    providers.push({
      id: "github",
      name: "GitHub",
      clientId: env.OAUTH_GITHUB_CLIENT_ID.trim(),
      clientSecret: env.OAUTH_GITHUB_CLIENT_SECRET.trim(),
      authorizeUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      userinfoUrl: "https://api.github.com/user",
      scopes: "read:user user:email",
    });
  }

  if (env.OAUTH_GOOGLE_CLIENT_ID && env.OAUTH_GOOGLE_CLIENT_SECRET) {
    providers.push({
      id: "google",
      name: "Google",
      clientId: env.OAUTH_GOOGLE_CLIENT_ID.trim(),
      clientSecret: env.OAUTH_GOOGLE_CLIENT_SECRET.trim(),
      authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      userinfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
      scopes: "openid profile email",
    });
  }

  if (env.OAUTH_DEV_SIMULATION === "1" || env.OAUTH_DEV_SIMULATION === "true") {
    providers.push({
      id: "dev",
      name: "Simulated OIDC (Dev)",
      clientId: "dev-local",
      clientSecret: "dev-local",
      scopes: "openid profile email",
    });
  }

  return providers;
}

export function getPublicOAuthProviders(env: NodeJS.ProcessEnv = process.env): PublicOAuthProvider[] {
  return listConfiguredOAuthProviders(env).map((p) => ({ id: p.id, name: p.name }));
}

export function findOAuthProvider(providerId: string, env: NodeJS.ProcessEnv = process.env): OAuthProviderConfig | null {
  const norm = providerId.trim().toLowerCase();
  return listConfiguredOAuthProviders(env).find((p) => p.id === norm) ?? null;
}

export function buildOAuthStateCookie(payload: OAuthStateCookiePayload, secure: boolean): string {
  const encoded = base64Url(Buffer.from(JSON.stringify(payload), "utf8"));
  return `${OAUTH_STATE_COOKIE}=${encodeURIComponent(encoded)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure ? "; Secure" : ""}`;
}

export function readOAuthStateCookie(req: Request): OAuthStateCookiePayload | null {
  const cookies = parseCookies(req.headers.get("cookie"));
  const raw = cookies[OAUTH_STATE_COOKIE];
  if (!raw) return null;
  try {
    const padded = raw.replace(/-/g, "+").replace(/_/g, "/");
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as Partial<OAuthStateCookiePayload>;
    if (
      !parsed ||
      typeof parsed.provider !== "string" ||
      typeof parsed.state !== "string" ||
      typeof parsed.codeVerifier !== "string" ||
      typeof parsed.createdAt !== "number"
    ) {
      return null;
    }
    if (Date.now() - parsed.createdAt > 10 * 60 * 1000) return null;
    return parsed as OAuthStateCookiePayload;
  } catch {
    return null;
  }
}

export function clearOAuthStateCookie(secure: boolean): string {
  return `${OAUTH_STATE_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

async function resolveOidcEndpoints(
  provider: OAuthProviderConfig,
  fetchImpl: typeof fetch
): Promise<{ authorizeUrl: string; tokenUrl: string; userinfoUrl: string }> {
  if (provider.authorizeUrl && provider.tokenUrl && provider.userinfoUrl) {
    return {
      authorizeUrl: provider.authorizeUrl,
      tokenUrl: provider.tokenUrl,
      userinfoUrl: provider.userinfoUrl,
    };
  }
  if (!provider.issuer) {
    throw new OAuthSignupError(500, `Provider "${provider.id}" is missing issuer or endpoint URLs.`);
  }
  const discUrl = `${provider.issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
  const res = await fetchImpl(discUrl);
  if (!res.ok) {
    throw new OAuthSignupError(502, `Failed to discover OIDC metadata from ${discUrl}.`);
  }
  const doc = (await res.json()) as {
    authorization_endpoint?: string;
    token_endpoint?: string;
    userinfo_endpoint?: string;
  };
  const authorizeUrl = provider.authorizeUrl || doc.authorization_endpoint;
  const tokenUrl = provider.tokenUrl || doc.token_endpoint;
  const userinfoUrl = provider.userinfoUrl || doc.userinfo_endpoint;
  if (!authorizeUrl || !tokenUrl || !userinfoUrl) {
    throw new OAuthSignupError(502, `OIDC metadata from ${discUrl} is missing required endpoints.`);
  }
  return { authorizeUrl, tokenUrl, userinfoUrl };
}

export async function beginOAuthAuthorization(
  provider: OAuthProviderConfig,
  opts: { redirectUri: string; fetchImpl?: typeof fetch }
): Promise<{ authUrl: string; cookiePayload: OAuthStateCookiePayload }> {
  const state = randomToken(32);
  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = sha256Base64Url(codeVerifier);
  const cookiePayload: OAuthStateCookiePayload = {
    provider: provider.id,
    state,
    codeVerifier,
    createdAt: Date.now(),
  };

  if (provider.id === "dev") {
    const u = new URL(opts.redirectUri);
    u.searchParams.set("code", "dev-simulated-code");
    u.searchParams.set("state", state);
    return { authUrl: u.toString(), cookiePayload };
  }

  const fetchImpl = opts.fetchImpl ?? fetch;
  const endpoints = await resolveOidcEndpoints(provider, fetchImpl);
  const auth = new URL(endpoints.authorizeUrl);
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("client_id", provider.clientId);
  auth.searchParams.set("redirect_uri", opts.redirectUri);
  auth.searchParams.set("scope", provider.scopes);
  auth.searchParams.set("state", state);
  auth.searchParams.set("code_challenge", codeChallenge);
  auth.searchParams.set("code_challenge_method", "S256");
  return { authUrl: auth.toString(), cookiePayload };
}

export async function exchangeOAuthCallback(
  provider: OAuthProviderConfig,
  opts: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    devProfile?: Partial<OAuthUserProfile>;
    fetchImpl?: typeof fetch;
  }
): Promise<OAuthUserProfile> {
  if (provider.id === "dev") {
    const sub = String(opts.devProfile?.subject || "dev-user-1").trim();
    const email = String(opts.devProfile?.email || `${sub}@example.local`).trim().toLowerCase();
    const displayName = String(opts.devProfile?.displayName || sub).trim();
    return {
      provider: "dev",
      subject: sub,
      email,
      displayName,
      suggestedUsername: sanitizeSuggestedUsername(opts.devProfile?.suggestedUsername || displayName || email),
    };
  }

  const fetchImpl = opts.fetchImpl ?? fetch;
  const endpoints = await resolveOidcEndpoints(provider, fetchImpl);
  const tokenRes = await fetchImpl(endpoints.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: opts.code,
      redirect_uri: opts.redirectUri,
      client_id: provider.clientId,
      client_secret: provider.clientSecret,
      code_verifier: opts.codeVerifier,
    }).toString(),
  });
  if (!tokenRes.ok) {
    throw new OAuthSignupError(502, `OAuth token exchange failed for "${provider.id}".`);
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new OAuthSignupError(502, `OAuth provider "${provider.id}" did not return an access token.`);
  }

  const profileRes = await fetchImpl(endpoints.userinfoUrl, {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: "application/json",
      "User-Agent": "GraphWiki-OAuth/1.0",
    },
  });
  if (!profileRes.ok) {
    throw new OAuthSignupError(502, `Failed to load user profile from "${provider.id}".`);
  }
  const profile = (await profileRes.json()) as Record<string, unknown>;

  if (provider.id === "github") {
    const subject = String(profile.id ?? "");
    let email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
    if (!email) {
      const emailRes = await fetchImpl("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: "application/json",
          "User-Agent": "GraphWiki-OAuth/1.0",
        },
      });
      if (emailRes.ok) {
        const list = (await emailRes.json()) as Array<{ email?: string; primary?: boolean; verified?: boolean }>;
        const preferred = list.find((e) => e.primary && e.verified) || list.find((e) => e.verified) || list[0];
        if (preferred?.email) email = preferred.email.trim().toLowerCase();
      }
    }
    const login = String(profile.login || "");
    const displayName = String(profile.name || login || email);
    if (!subject) throw new OAuthSignupError(502, "GitHub profile did not include a user ID.");
    return {
      provider: "github",
      subject,
      email,
      displayName,
      suggestedUsername: sanitizeSuggestedUsername(login || displayName || email),
    };
  }

  const subject = String(profile.sub ?? profile.id ?? "");
  if (!subject) {
    throw new OAuthSignupError(502, `OIDC profile from "${provider.id}" did not include a subject (sub).`);
  }
  const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
  const preferredUsername = typeof profile.preferred_username === "string" ? profile.preferred_username : "";
  const displayName = String(profile.name || preferredUsername || email || subject);
  return {
    provider: provider.id,
    subject,
    email,
    displayName,
    suggestedUsername: sanitizeSuggestedUsername(preferredUsername || displayName || email),
  };
}

/**
 * Handle a verified OAuth identity WITHOUT ever creating a partial user row.
 * Existing linked identities sign in directly; new identities receive a short-lived
 * pending signup token that requires choosing a username + local password atomically.
 */
export function handleOAuthIdentity(db: DatabaseSync, profile: OAuthUserProfile): OAuthCallbackOutcome {
  const existing = db
    .prepare(
      `SELECT u.id, u.username, u.email, u.role
       FROM oauth_identities oi
       JOIN users u ON u.id = oi.user_id
       WHERE oi.provider = ? AND oi.subject = ?`
    )
    .get(profile.provider, profile.subject) as
    | { id: number; username: string; email: string; role: string }
    | undefined;

  if (existing) {
    const sessionToken = createSession(db, existing.id);
    return {
      status: "logged_in",
      user: {
        id: existing.id,
        username: existing.username,
        email: existing.email,
        role: existing.role === "admin" ? "admin" : "editor",
      },
      sessionToken,
      provider: profile.provider,
    };
  }

  // Prune expired pending signups before minting a new 256-bit token
  db.prepare("DELETE FROM oauth_pending_signups WHERE expires_at <= ?").run(new Date().toISOString());

  const pendingToken = randomToken(32);
  const tokenHash = sha256Hex(pendingToken);
  const expiresAt = new Date(Date.now() + PENDING_SIGNUP_TTL_MS).toISOString();

  db.prepare(
    `INSERT INTO oauth_pending_signups (token_hash, provider, subject, email, suggested_username, display_name, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(tokenHash, profile.provider, profile.subject, profile.email, profile.suggestedUsername, profile.displayName, expiresAt);

  return {
    status: "pending_signup",
    pendingToken,
    provider: profile.provider,
    email: profile.email,
    suggestedUsername: profile.suggestedUsername,
    displayName: profile.displayName,
    expiresAt,
  };
}

export function getPendingOAuthSignup(db: DatabaseSync, rawToken: string): PendingOAuthSignup | null {
  if (!rawToken || !rawToken.trim()) return null;
  const row = db
    .prepare(
      `SELECT provider, email, suggested_username, display_name, expires_at
       FROM oauth_pending_signups
       WHERE token_hash = ?`
    )
    .get(sha256Hex(rawToken.trim())) as
    | {
        provider: string;
        email: string;
        suggested_username: string;
        display_name: string;
        expires_at: string;
      }
    | undefined;
  if (!row || new Date(row.expires_at).getTime() <= Date.now()) return null;
  return {
    provider: row.provider as OAuthProviderId,
    email: row.email,
    suggestedUsername: row.suggested_username,
    displayName: row.display_name,
    expiresAt: row.expires_at,
  };
}

/**
 * Atomically completes an OAuth signup inside a single SQLite BEGIN IMMEDIATE ... COMMIT
 * transaction. Inserts users + oauth_identities + sessions and deletes the pending token,
 * or rolls back completely so no orphaned user/identity rows can ever exist.
 */
export function completeOAuthSignup(
  db: DatabaseSync,
  input: { token: string; username: string; email?: string; password: string }
): {
  user: { id: number; username: string; email: string; role: "admin" | "editor" };
  sessionToken: string;
  provider: OAuthProviderId;
} {
  const token = String(input.token || "").trim();
  const username = String(input.username || "").trim();
  const password = String(input.password || "");

  if (!token) throw new OAuthSignupError(400, "Missing OAuth signup token.");
  if (!USERNAME_RE.test(username)) {
    throw new OAuthSignupError(400, "Username must be 3–40 characters (letters, numbers, ., _, -).");
  }
  if (password.length < 8) {
    throw new OAuthSignupError(400, "Password must be at least 8 characters.");
  }

  const tokenHash = sha256Hex(token);
  const passwordHash = hashPassword(password);

  db.exec("BEGIN IMMEDIATE");
  try {
    const pending = db
      .prepare(
        `SELECT token_hash, provider, subject, email, display_name, expires_at
         FROM oauth_pending_signups
         WHERE token_hash = ?`
      )
      .get(tokenHash) as
      | {
          token_hash: string;
          provider: OAuthProviderId;
          subject: string;
          email: string;
          display_name: string;
          expires_at: string;
        }
      | undefined;

    if (!pending || new Date(pending.expires_at).getTime() <= Date.now()) {
      throw new OAuthSignupError(410, "OAuth signup link expired or already used.");
    }

    const email = String(input.email || pending.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      throw new OAuthSignupError(400, "A valid email address is required to complete account setup.");
    }

    const linked = db
      .prepare("SELECT id FROM oauth_identities WHERE provider = ? AND subject = ?")
      .get(pending.provider, pending.subject) as { id: number } | undefined;
    if (linked) {
      throw new OAuthSignupError(409, "This OAuth identity is already linked to an account.");
    }

    const userCount = Number((db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c);
    const role: "admin" | "editor" = userCount === 0 ? "admin" : "editor";

    let userId: number;
    try {
      const ins = db
        .prepare("INSERT INTO users (username, email, password_hash, role, auth_provider) VALUES (?, ?, ?, ?, ?)")
        .run(username, email, passwordHash, role, `oauth:${pending.provider}`);
      userId = Number(ins.lastInsertRowid);
    } catch {
      throw new OAuthSignupError(409, "Username or email is already registered. Choose another and try again.");
    }

    db.prepare(
      "INSERT INTO oauth_identities (user_id, provider, subject, email, display_name) VALUES (?, ?, ?, ?, ?)"
    ).run(userId, pending.provider, pending.subject, email, pending.display_name);

    const sessionToken = createSession(db, userId);
    db.prepare("DELETE FROM oauth_pending_signups WHERE token_hash = ?").run(tokenHash);

    db.exec("COMMIT");
    return {
      user: { id: userId, username, email, role },
      sessionToken,
      provider: pending.provider,
    };
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // transaction already rolled back
    }
    throw err;
  }
}
