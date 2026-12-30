import { type WikiSiteConfig } from "./site-config.ts";
export declare const ENGINE_VERSION = "0.1.0";
export declare const CONFIG_SCHEMA_VERSION = "1.0.0";
export declare const DIGEST_FORMAT = "graphwiki-config-digest";
export declare const DIGEST_VERSION = 1;
export interface SignedConfigDigest {
    format: typeof DIGEST_FORMAT;
    digestVersion: typeof DIGEST_VERSION;
    engineVersion: string;
    schemaVersion: string;
    exportedAt: string;
    source?: string;
    overrides: Record<string, unknown>;
    signature: {
        alg: "sha256" | "sha256+hmac-sha256";
        contentHash: string;
        instanceSignature?: string;
    };
}
export interface ConfigFieldSpec {
    key: keyof WikiSiteConfig;
    label: string;
    type: "string" | "boolean" | "color" | "enum" | "enum-list" | "svg";
    minSchemaVersion: string;
    maxSchemaVersion?: string;
    deprecatedIn?: string;
    removedIn?: string;
    validate: (val: unknown) => {
        ok: true;
        value: unknown;
    } | {
        ok: false;
        reason: string;
    };
}
/** Declarative compatibility registry for every versioned GraphWiki config field. */
export declare const CONFIG_FIELD_REGISTRY: ConfigFieldSpec[];
/** Sign a config override bundle with its exact engine & schema versions + SHA-256 hash (+ optional HMAC). */
export declare function signConfigDigest(overrides: Record<string, unknown>, opts?: {
    signingSecret?: string;
    source?: string;
    engineVersion?: string;
    schemaVersion?: string;
}): SignedConfigDigest;
export type SignatureStatus = "verified_local" | "verified_portable" | "invalid_tampered" | "malformed";
export declare function verifyConfigDigest(rawInput: string | unknown, opts?: {
    signingSecret?: string;
}): {
    valid: boolean;
    status: SignatureStatus;
    digest?: SignedConfigDigest;
    error?: string;
};
export type VersionCompatibility = "exact" | "compatible_minor" | "newer_than_target" | "major_mismatch";
export interface WillImportItem {
    key: string;
    label: string;
    currentValue: unknown;
    incomingValue: unknown;
    changed: boolean;
}
export interface WillNotImportItem {
    key: string;
    label: string;
    incomingValue: unknown;
    reasonCode: "tampered_digest" | "major_version_mismatch" | "unknown_key" | "requires_newer_schema" | "removed_in_target" | "validation_failed";
    message: string;
}
export interface ConfigDigestAnalysis {
    ok: boolean;
    canApply: boolean;
    signatureStatus: SignatureStatus;
    versionCompatibility: VersionCompatibility;
    digestVersion: number | null;
    sourceEngineVersion: string | null;
    sourceSchemaVersion: string | null;
    targetEngineVersion: string;
    targetSchemaVersion: string;
    warnings: string[];
    willImport: WillImportItem[];
    willNotImport: WillNotImportItem[];
    sanitizedOverrides: Partial<WikiSiteConfig>;
}
/**
 * Dry-run compatibility analyzer for version-signed config digests.
 * Tells the user EXACTLY what will import, what will NOT import, and why — without mutating state.
 */
export declare function analyzeConfigDigestImport(rawInput: string | unknown, currentConfig: WikiSiteConfig, opts?: {
    signingSecret?: string;
    targetEngineVersion?: string;
    targetSchemaVersion?: string;
    fieldRegistry?: ConfigFieldSpec[];
}): ConfigDigestAnalysis;
