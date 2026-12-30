import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
const SESSION_COOKIE = "gw_session";
export function sha256Hex(input) {
    return createHash("sha256").update(input).digest("hex");
}
export function randomToken(bytes = 24) {
    return randomBytes(bytes).toString("hex");
}
export function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    const derived = pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex");
    return `pbkdf2$${salt}$${derived}`;
}
export function verifyPassword(password, stored) {
    const parts = stored.split("$");
    if (parts.length !== 3 || parts[0] !== "pbkdf2")
        return false;
    const actual = pbkdf2Sync(password, parts[1], 100_000, 32, "sha256");
    const expected = Buffer.from(parts[2], "hex");
    if (actual.length !== expected.length)
        return false;
    return timingSafeEqual(actual, expected);
}
export function parseCookies(header) {
    const out = {};
    if (!header)
        return out;
    for (const part of header.split(";")) {
        const eq = part.indexOf("=");
        if (eq < 0)
            continue;
        out[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
    }
    return out;
}
export function buildSessionCookie(token, secure) {
    return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}${secure ? "; Secure" : ""}`;
}
export function clearSessionCookie(secure) {
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}
export function resolveAuth(req, db) {
    const authHeader = req.headers.get("authorization") || "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
        const token = authHeader.slice(7).trim();
        if (token && process.env.GRAPHWIKI_API_TOKEN && token === process.env.GRAPHWIKI_API_TOKEN.trim()) {
            return { id: null, username: "Admin-Token", email: "", role: "admin", via: "bearer" };
        }
    }
    const cookies = parseCookies(req.headers.get("cookie"));
    const sessId = cookies[SESSION_COOKIE];
    if (sessId) {
        const row = db
            .prepare(`SELECT s.user_id, u.username, u.email, u.role, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.id = ?`)
            .get(sessId);
        if (row && new Date(row.expires_at).getTime() > Date.now()) {
            return {
                id: row.user_id,
                username: row.username,
                email: row.email,
                role: row.role === "admin" ? "admin" : "editor",
                via: "session",
            };
        }
    }
    return { id: null, username: "Anonymous", email: "", role: "anonymous", via: "none" };
}
export function createSession(db, userId) {
    const token = randomToken(24);
    const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();
    db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(token, userId, expires);
    return token;
}
export function createPasswordResetToken(db, identifier) {
    const row = db
        .prepare("SELECT id, email FROM users WHERE lower(email) = lower(?) OR lower(username) = lower(?)")
        .get(identifier.trim(), identifier.trim());
    if (!row)
        return { token: null, email: null };
    const token = randomToken(18);
    const hash = sha256Hex(token);
    const expires = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    db.prepare("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(hash, row.id, expires);
    return { token, email: row.email };
}
export function consumePasswordResetToken(db, rawToken, newPassword) {
    if (!rawToken || newPassword.length < 8)
        return false;
    const hash = sha256Hex(rawToken.trim());
    const row = db
        .prepare("SELECT user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?")
        .get(hash);
    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now())
        return false;
    const pwHash = hashPassword(newPassword);
    db.exec("BEGIN");
    try {
        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(pwHash, row.user_id);
        db.prepare("UPDATE password_resets SET used_at = ? WHERE token_hash = ?").run(new Date().toISOString(), hash);
        db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
        db.exec("COMMIT");
        return true;
    }
    catch (err) {
        db.exec("ROLLBACK");
        throw err;
    }
}
