import type { DatabaseSync } from "node:sqlite";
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
export type OAuthCallbackOutcome = {
    status: "logged_in";
    user: {
        id: number;
        username: string;
        email: string;
        role: "admin" | "editor";
    };
    sessionToken: string;
    provider: OAuthProviderId;
} | ({
    status: "pending_signup";
    pendingToken: string;
} & PendingOAuthSignup);
export interface OAuthStateCookiePayload {
    provider: OAuthProviderId;
    state: string;
    codeVerifier: string;
    createdAt: number;
}
export declare class OAuthSignupError extends Error {
    status: number;
    constructor(status: number, message: string);
}
export declare const OAUTH_STATE_COOKIE = "gw_oauth_state";
export declare function listConfiguredOAuthProviders(env?: NodeJS.ProcessEnv): OAuthProviderConfig[];
export declare function getPublicOAuthProviders(env?: NodeJS.ProcessEnv): PublicOAuthProvider[];
export declare function findOAuthProvider(providerId: string, env?: NodeJS.ProcessEnv): OAuthProviderConfig | null;
export declare function buildOAuthStateCookie(payload: OAuthStateCookiePayload, secure: boolean): string;
export declare function readOAuthStateCookie(req: Request): OAuthStateCookiePayload | null;
export declare function clearOAuthStateCookie(secure: boolean): string;
export declare function beginOAuthAuthorization(provider: OAuthProviderConfig, opts: {
    redirectUri: string;
    fetchImpl?: typeof fetch;
}): Promise<{
    authUrl: string;
    cookiePayload: OAuthStateCookiePayload;
}>;
export declare function exchangeOAuthCallback(provider: OAuthProviderConfig, opts: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    devProfile?: Partial<OAuthUserProfile>;
    fetchImpl?: typeof fetch;
}): Promise<OAuthUserProfile>;
/**
 * Handle a verified OAuth identity WITHOUT ever creating a partial user row.
 * Existing linked identities sign in directly; new identities receive a short-lived
 * pending signup token that requires choosing a username + local password atomically.
 */
export declare function handleOAuthIdentity(db: DatabaseSync, profile: OAuthUserProfile): OAuthCallbackOutcome;
export declare function getPendingOAuthSignup(db: DatabaseSync, rawToken: string): PendingOAuthSignup | null;
/**
 * Atomically completes an OAuth signup inside a single SQLite BEGIN IMMEDIATE ... COMMIT
 * transaction. Inserts users + oauth_identities + sessions and deletes the pending token,
 * or rolls back completely so no orphaned user/identity rows can ever exist.
 */
export declare function completeOAuthSignup(db: DatabaseSync, input: {
    token: string;
    username: string;
    email?: string;
    password: string;
}): {
    user: {
        id: number;
        username: string;
        email: string;
        role: "admin" | "editor";
    };
    sessionToken: string;
    provider: OAuthProviderId;
};
