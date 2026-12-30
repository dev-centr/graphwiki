import type { DatabaseSync } from "node:sqlite";
export interface AuthUser {
    id: number | null;
    username: string;
    email: string;
    role: "admin" | "editor" | "anonymous";
    via: "session" | "bearer" | "none";
}
export declare function sha256Hex(input: string): string;
export declare function randomToken(bytes?: number): string;
export declare function hashPassword(password: string): string;
export declare function verifyPassword(password: string, stored: string): boolean;
export declare function parseCookies(header: string | null): Record<string, string>;
export declare function buildSessionCookie(token: string, secure: boolean): string;
export declare function clearSessionCookie(secure: boolean): string;
export declare function resolveAuth(req: Request, db: DatabaseSync): AuthUser;
export declare function createSession(db: DatabaseSync, userId: number): string;
export declare function createPasswordResetToken(db: DatabaseSync, identifier: string): {
    token: string | null;
    email: string | null;
};
export declare function consumePasswordResetToken(db: DatabaseSync, rawToken: string, newPassword: string): boolean;
