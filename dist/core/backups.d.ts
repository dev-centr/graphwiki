import type { DatabaseSync } from "node:sqlite";
export type BackupProviderId = "github" | "gitlab" | "bitbucket" | "forgejo" | "custom_vcs" | "aws_ec2" | "google_drive" | "dropbox" | "box";
export type BackupCategory = "vcs" | "compute" | "cloud_drive";
export type VcsEngine = "git" | "hg" | "jj";
export type BackupSchedule = "hourly" | "daily" | "weekly" | "manual";
export interface BackupFieldSpec {
    key: string;
    label: string;
    placeholder: string;
    required?: boolean;
    defaultValue?: string;
}
export interface BackupProviderSpec {
    id: BackupProviderId;
    name: string;
    category: BackupCategory;
    shortDescription: string;
    supportedVcs: VcsEngine[];
    defaultCredentialEnvVar: string;
    credentialHint: string;
    fields: BackupFieldSpec[];
}
export declare const BACKUP_PROVIDERS: BackupProviderSpec[];
export declare function getBackupProvider(providerId: string): BackupProviderSpec | undefined;
export declare function buildRemoteDestination(provider: BackupProviderId, config: Record<string, string | undefined>): string;
export declare function buildBackupCommandPreview(provider: BackupProviderId, vcsEngine: VcsEngine, config: Record<string, string | undefined>, credentialEnvVar: string): string;
export interface WikiSnapshot {
    generatedAt: string;
    siteName: string;
    fileCount: number;
    byteSize: number;
    checksumSha256: string;
    files: Array<{
        path: string;
        content: string;
    }>;
}
/**
 * Generates a deterministic plain-text snapshot bundle containing articles,
 * revision history, graph model, federation links, and manifest.json.
 */
export declare function buildWikiSnapshot(db: DatabaseSync, siteName: string): WikiSnapshot;
export declare class BackupService {
    private readonly db;
    constructor(db: DatabaseSync);
    listProviders(): BackupProviderSpec[];
    private toPublicTarget;
    listTargets(): {
        id: number;
        slug: string;
        provider: BackupProviderId;
        category: string;
        vcs_engine: VcsEngine;
        label: string;
        enabled: boolean;
        schedule: BackupSchedule;
        config: Record<string, string>;
        destination: string;
        command_preview: string;
        credential_env_var: string;
        credential_configured: boolean;
        last_run_at: any;
        last_status: string;
        last_summary: string;
        recent_runs: any[];
    }[];
    upsertTarget(input: {
        slug?: string;
        provider: string;
        vcsEngine?: string;
        label?: string;
        enabled?: boolean;
        schedule?: string;
        config?: Record<string, unknown>;
        credentialEnvVar?: string;
    }): {
        id: number;
        slug: string;
        provider: BackupProviderId;
        category: string;
        vcs_engine: VcsEngine;
        label: string;
        enabled: boolean;
        schedule: BackupSchedule;
        config: Record<string, string>;
        destination: string;
        command_preview: string;
        credential_env_var: string;
        credential_configured: boolean;
        last_run_at: any;
        last_status: string;
        last_summary: string;
        recent_runs: any[];
    };
    deleteTarget(slug: string): boolean;
    runTarget(slug: string, opts: {
        siteName: string;
        dryRun?: boolean;
        fetchImpl?: typeof fetch;
    }): Promise<{
        target: {
            id: number;
            slug: string;
            provider: BackupProviderId;
            category: string;
            vcs_engine: VcsEngine;
            label: string;
            enabled: boolean;
            schedule: BackupSchedule;
            config: Record<string, string>;
            destination: string;
            command_preview: string;
            credential_env_var: string;
            credential_configured: boolean;
            last_run_at: any;
            last_status: string;
            last_summary: string;
            recent_runs: any[];
        };
        run: {
            status: "ok" | "dry_run" | "error";
            fileCount: number;
            byteSize: number;
            checksumSha256: string;
            message: string;
            createdAt: string;
        };
    }>;
}
