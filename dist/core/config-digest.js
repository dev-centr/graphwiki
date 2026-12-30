import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isValidHexColor, sanitizeCustomSvg, sanitizeEnabledFormats } from "./site-config.js";
export const ENGINE_VERSION = "0.1.0";
export const CONFIG_SCHEMA_VERSION = "1.0.0";
export const DIGEST_FORMAT = "graphwiki-config-digest";
export const DIGEST_VERSION = 1;
const strValidator = (max, nonEmpty = false) => (val) => {
    if (typeof val !== "string")
        return { ok: false, reason: "Expected a string." };
    const t = val.trim();
    if (nonEmpty && !t)
        return { ok: false, reason: "Value cannot be empty." };
    if (t.length > max)
        return { ok: false, reason: `Exceeds max length (${max} chars).` };
    return { ok: true, value: t };
};
const ICON_PRESETS = new Set(["graph-constellation", "graph-mono", "graph-quad", "cube", "book", "custom"]);
const UI_SKINS = new Set(["modern", "classic"]);
/** Declarative compatibility registry for every versioned GraphWiki config field. */
export const CONFIG_FIELD_REGISTRY = [
    { key: "siteName", label: "Site Name", type: "string", minSchemaVersion: "1.0.0", validate: strValidator(80, true) },
    { key: "eyebrowText", label: "Eyebrow Badge", type: "string", minSchemaVersion: "1.0.0", validate: strValidator(48) },
    { key: "heroTitle", label: "Hero Title", type: "string", minSchemaVersion: "1.0.0", validate: strValidator(140, true) },
    { key: "heroSubtitle", label: "Hero Subtitle", type: "string", minSchemaVersion: "1.0.0", validate: strValidator(280) },
    { key: "searchPlaceholder", label: "Search Placeholder", type: "string", minSchemaVersion: "1.0.0", validate: strValidator(120) },
    {
        key: "iconPreset",
        label: "Icon Preset",
        type: "enum",
        minSchemaVersion: "1.0.0",
        validate: (val) => typeof val === "string" && ICON_PRESETS.has(val)
            ? { ok: true, value: val }
            : { ok: false, reason: `Unsupported icon preset "${String(val)}".` },
    },
    {
        key: "customIconSvg",
        label: "Custom Icon SVG",
        type: "svg",
        minSchemaVersion: "1.0.0",
        validate: (val) => {
            const res = sanitizeCustomSvg(String(val ?? ""));
            return res.ok ? { ok: true, value: res.svg } : { ok: false, reason: res.reason };
        },
    },
    {
        key: "accentPrimary",
        label: "Primary Accent Color",
        type: "color",
        minSchemaVersion: "1.0.0",
        validate: (val) => isValidHexColor(val)
            ? { ok: true, value: val.trim().toLowerCase() }
            : { ok: false, reason: "Expected a 6-digit hex color like #005a9e." },
    },
    {
        key: "accentHeroBase",
        label: "Hero Button Base Color",
        type: "color",
        minSchemaVersion: "1.0.0",
        validate: (val) => isValidHexColor(val)
            ? { ok: true, value: val.trim().toLowerCase() }
            : { ok: false, reason: "Expected a 6-digit hex color like #004b87." },
    },
    {
        key: "uiSkin",
        label: "UI Skin",
        type: "enum",
        minSchemaVersion: "1.0.0",
        validate: (val) => typeof val === "string" && UI_SKINS.has(val)
            ? { ok: true, value: val }
            : { ok: false, reason: `Unsupported UI skin "${String(val)}".` },
    },
    {
        key: "enabledFormats",
        label: "Allowed Document Formats",
        type: "enum-list",
        minSchemaVersion: "1.0.0",
        validate: (val) => {
            const clean = sanitizeEnabledFormats(val);
            return clean
                ? { ok: true, value: clean }
                : { ok: false, reason: "Expected a non-empty list of supported formats (markdown, wikitext, asciidoc, centrmark, plaintext)." };
        },
    },
    {
        key: "showFederationBanner",
        label: "Show Federation Banner",
        type: "boolean",
        minSchemaVersion: "1.0.0",
        validate: (val) => (typeof val === "boolean" ? { ok: true, value: val } : { ok: false, reason: "Expected a boolean." }),
    },
    { key: "footerDisclaimer", label: "Footer Disclaimer", type: "string", minSchemaVersion: "1.0.0", validate: strValidator(400) },
    {
        key: "aboutUrl",
        label: "About URL",
        type: "string",
        minSchemaVersion: "1.0.0",
        validate: (val) => {
            if (typeof val !== "string")
                return { ok: false, reason: "Expected a string URL." };
            const t = val.trim();
            if (!t.startsWith("/") && !/^https?:\/\//i.test(t)) {
                return { ok: false, reason: "URL must be relative (starting with /) or http(s)." };
            }
            return { ok: true, value: t };
        },
    },
];
const FIELD_MAP = new Map(CONFIG_FIELD_REGISTRY.map((f) => [f.key, f]));
function canonicalJson(val) {
    if (val === null || typeof val !== "object")
        return JSON.stringify(val);
    if (Array.isArray(val))
        return `[${val.map(canonicalJson).join(",")}]`;
    const entries = Object.entries(val).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}
function parseSemver(v) {
    const m = String(v || "").trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
    if (!m)
        return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
}
function compareSemver(a, b) {
    const pa = parseSemver(a);
    const pb = parseSemver(b);
    if (!pa || !pb)
        return 0;
    for (let i = 0; i < 3; i++) {
        if (pa[i] !== pb[i])
            return pa[i] < pb[i] ? -1 : 1;
    }
    return 0;
}
function computeContentHash(format, digestVersion, engineVersion, schemaVersion, overrides) {
    const payload = `${format}|${digestVersion}|${engineVersion}|${schemaVersion}|${canonicalJson(overrides)}`;
    return createHash("sha256").update(payload, "utf8").digest("hex");
}
function computeHmac(secret, contentHash) {
    return createHmac("sha256", secret).update(contentHash, "utf8").digest("hex");
}
/** Sign a config override bundle with its exact engine & schema versions + SHA-256 hash (+ optional HMAC). */
export function signConfigDigest(overrides, opts) {
    const engineVersion = opts?.engineVersion || ENGINE_VERSION;
    const schemaVersion = opts?.schemaVersion || CONFIG_SCHEMA_VERSION;
    const contentHash = computeContentHash(DIGEST_FORMAT, DIGEST_VERSION, engineVersion, schemaVersion, overrides);
    const hasSecret = Boolean(opts?.signingSecret && opts.signingSecret.trim());
    const instanceSignature = hasSecret ? computeHmac(opts.signingSecret.trim(), contentHash) : undefined;
    return {
        format: DIGEST_FORMAT,
        digestVersion: DIGEST_VERSION,
        engineVersion,
        schemaVersion,
        exportedAt: new Date().toISOString(),
        ...(opts?.source ? { source: opts.source } : {}),
        overrides: { ...overrides },
        signature: {
            alg: hasSecret ? "sha256+hmac-sha256" : "sha256",
            contentHash,
            ...(instanceSignature ? { instanceSignature } : {}),
        },
    };
}
export function verifyConfigDigest(rawInput, opts) {
    let parsed = rawInput;
    if (typeof rawInput === "string") {
        try {
            parsed = JSON.parse(rawInput);
        }
        catch {
            return { valid: false, status: "malformed", error: "Config digest is not valid JSON." };
        }
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { valid: false, status: "malformed", error: "Config digest must be a JSON object." };
    }
    const d = parsed;
    if (d.format !== DIGEST_FORMAT ||
        d.digestVersion !== DIGEST_VERSION ||
        typeof d.engineVersion !== "string" ||
        typeof d.schemaVersion !== "string" ||
        !d.overrides ||
        typeof d.overrides !== "object" ||
        Array.isArray(d.overrides) ||
        !d.signature ||
        typeof d.signature.contentHash !== "string") {
        return { valid: false, status: "malformed", error: "Digest envelope is missing required version or signature fields." };
    }
    const expectedHash = computeContentHash(d.format, d.digestVersion, d.engineVersion, d.schemaVersion, d.overrides);
    const actualBuf = Buffer.from(d.signature.contentHash, "utf8");
    const expectedBuf = Buffer.from(expectedHash, "utf8");
    if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
        return {
            valid: false,
            status: "invalid_tampered",
            digest: d,
            error: "Version or payload hash mismatch — this config digest was modified or corrupted after signing.",
        };
    }
    const secret = opts?.signingSecret?.trim();
    if (d.signature.instanceSignature && secret) {
        const expectedHmac = computeHmac(secret, expectedHash);
        const a = Buffer.from(d.signature.instanceSignature, "utf8");
        const b = Buffer.from(expectedHmac, "utf8");
        if (a.length !== b.length || !timingSafeEqual(a, b)) {
            return {
                valid: false,
                status: "invalid_tampered",
                digest: d,
                error: "HMAC instance signature failed verification.",
            };
        }
        return { valid: true, status: "verified_local", digest: d };
    }
    return { valid: true, status: "verified_portable", digest: d };
}
/**
 * Dry-run compatibility analyzer for version-signed config digests.
 * Tells the user EXACTLY what will import, what will NOT import, and why — without mutating state.
 */
export function analyzeConfigDigestImport(rawInput, currentConfig, opts) {
    const targetEngineVersion = opts?.targetEngineVersion || ENGINE_VERSION;
    const targetSchemaVersion = opts?.targetSchemaVersion || CONFIG_SCHEMA_VERSION;
    const registry = opts?.fieldRegistry ? new Map(opts.fieldRegistry.map((f) => [f.key, f])) : FIELD_MAP;
    const verification = verifyConfigDigest(rawInput, { signingSecret: opts?.signingSecret });
    if (verification.status === "malformed" || !verification.digest) {
        return {
            ok: false,
            canApply: false,
            signatureStatus: "malformed",
            versionCompatibility: "major_mismatch",
            digestVersion: null,
            sourceEngineVersion: null,
            sourceSchemaVersion: null,
            targetEngineVersion,
            targetSchemaVersion,
            warnings: [verification.error || "Invalid config digest format."],
            willImport: [],
            willNotImport: [],
            sanitizedOverrides: {},
        };
    }
    const digest = verification.digest;
    const warnings = [];
    const willImport = [];
    const willNotImport = [];
    const sanitizedOverrides = {};
    if (verification.status === "invalid_tampered") {
        warnings.push(verification.error || "Signature check failed — import blocked.");
        for (const [key, val] of Object.entries(digest.overrides)) {
            willNotImport.push({
                key,
                label: registry.get(key)?.label || key,
                incomingValue: val,
                reasonCode: "tampered_digest",
                message: "Blocked because the version-signed hash failed verification.",
            });
        }
        return {
            ok: false,
            canApply: false,
            signatureStatus: verification.status,
            versionCompatibility: "major_mismatch",
            digestVersion: digest.digestVersion,
            sourceEngineVersion: digest.engineVersion,
            sourceSchemaVersion: digest.schemaVersion,
            targetEngineVersion,
            targetSchemaVersion,
            warnings,
            willImport,
            willNotImport,
            sanitizedOverrides,
        };
    }
    const srcSem = parseSemver(digest.schemaVersion);
    const tgtSem = parseSemver(targetSchemaVersion);
    let versionCompatibility = "exact";
    if (!srcSem || !tgtSem || srcSem[0] !== tgtSem[0]) {
        versionCompatibility = "major_mismatch";
        warnings.push(`Incompatible major schema version: digest is v${digest.schemaVersion}, but this instance runs v${targetSchemaVersion}.`);
    }
    else if (compareSemver(digest.schemaVersion, targetSchemaVersion) === 0) {
        versionCompatibility = "exact";
    }
    else if (compareSemver(digest.schemaVersion, targetSchemaVersion) > 0) {
        versionCompatibility = "newer_than_target";
        warnings.push(`This digest was exported from a newer schema (v${digest.schemaVersion} > v${targetSchemaVersion}). Only fields supported by your version will import.`);
    }
    else {
        versionCompatibility = "compatible_minor";
        warnings.push(`Older compatible schema detected (v${digest.schemaVersion} → v${targetSchemaVersion}). Reviewing each field for compatibility.`);
    }
    if (versionCompatibility === "major_mismatch") {
        for (const [key, val] of Object.entries(digest.overrides)) {
            willNotImport.push({
                key,
                label: registry.get(key)?.label || key,
                incomingValue: val,
                reasonCode: "major_version_mismatch",
                message: `Blocked because schema v${digest.schemaVersion} is incompatible with v${targetSchemaVersion}.`,
            });
        }
        return {
            ok: true,
            canApply: false,
            signatureStatus: verification.status,
            versionCompatibility,
            digestVersion: digest.digestVersion,
            sourceEngineVersion: digest.engineVersion,
            sourceSchemaVersion: digest.schemaVersion,
            targetEngineVersion,
            targetSchemaVersion,
            warnings,
            willImport,
            willNotImport,
            sanitizedOverrides,
        };
    }
    for (const [key, incomingValue] of Object.entries(digest.overrides)) {
        const spec = registry.get(key);
        if (!spec) {
            willNotImport.push({
                key,
                label: key,
                incomingValue,
                reasonCode: "unknown_key",
                message: `Unknown setting "${key}" is not recognized by schema v${targetSchemaVersion}.`,
            });
            continue;
        }
        if (compareSemver(spec.minSchemaVersion, targetSchemaVersion) > 0) {
            willNotImport.push({
                key,
                label: spec.label,
                incomingValue,
                reasonCode: "requires_newer_schema",
                message: `Requires schema v${spec.minSchemaVersion} (current instance is v${targetSchemaVersion}).`,
            });
            continue;
        }
        if (spec.removedIn && compareSemver(targetSchemaVersion, spec.removedIn) >= 0) {
            willNotImport.push({
                key,
                label: spec.label,
                incomingValue,
                reasonCode: "removed_in_target",
                message: `Removed in schema v${spec.removedIn} and no longer supported.`,
            });
            continue;
        }
        if (spec.deprecatedIn && compareSemver(targetSchemaVersion, spec.deprecatedIn) >= 0) {
            warnings.push(`"${spec.label}" (${key}) is deprecated since v${spec.deprecatedIn}.`);
        }
        const validRes = spec.validate(incomingValue);
        if (!validRes.ok) {
            willNotImport.push({
                key,
                label: spec.label,
                incomingValue,
                reasonCode: "validation_failed",
                message: validRes.reason,
            });
            continue;
        }
        const currentValue = currentConfig[key];
        const changed = canonicalJson(currentValue) !== canonicalJson(validRes.value);
        sanitizedOverrides[key] = validRes.value;
        willImport.push({
            key,
            label: spec.label,
            currentValue,
            incomingValue: validRes.value,
            changed,
        });
    }
    return {
        ok: true,
        canApply: willImport.length > 0,
        signatureStatus: verification.status,
        versionCompatibility,
        digestVersion: digest.digestVersion,
        sourceEngineVersion: digest.engineVersion,
        sourceSchemaVersion: digest.schemaVersion,
        targetEngineVersion,
        targetSchemaVersion,
        warnings,
        willImport,
        willNotImport,
        sanitizedOverrides,
    };
}
