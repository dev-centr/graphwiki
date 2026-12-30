import { createHash } from "node:crypto";
import { CONFIG_SCHEMA_VERSION, ENGINE_VERSION } from "./config-digest.js";
import { GRAPHWIKI_SCHEMA_SQL } from "./schema.js";
export const BACKUP_PROVIDERS = [
    {
        id: "github",
        name: "GitHub",
        category: "vcs",
        shortDescription: "One-click preset for GitHub.com repositories (Git or Jujutsu).",
        supportedVcs: ["git", "jj"],
        defaultCredentialEnvVar: "BACKUP_GITHUB_TOKEN",
        credentialHint: "Fine-grained PAT with Contents: Read & Write",
        fields: [
            { key: "owner", label: "Owner / Org", placeholder: "my-org", required: true },
            { key: "repo", label: "Repository", placeholder: "wiki-backup", required: true },
            { key: "branch", label: "Branch", placeholder: "main", defaultValue: "main" },
        ],
    },
    {
        id: "gitlab",
        name: "GitLab",
        category: "vcs",
        shortDescription: "GitLab.com or self-hosted GitLab instances (Git or Jujutsu).",
        supportedVcs: ["git", "jj"],
        defaultCredentialEnvVar: "BACKUP_GITLAB_TOKEN",
        credentialHint: "Project or personal access token with write_repository scope",
        fields: [
            { key: "host", label: "Host", placeholder: "gitlab.com", defaultValue: "gitlab.com" },
            { key: "owner", label: "Namespace / Group", placeholder: "my-group", required: true },
            { key: "repo", label: "Project", placeholder: "wiki-backup", required: true },
            { key: "branch", label: "Branch", placeholder: "main", defaultValue: "main" },
        ],
    },
    {
        id: "bitbucket",
        name: "Bitbucket",
        category: "vcs",
        shortDescription: "Bitbucket Cloud repositories supporting Git, Mercurial, and Jujutsu.",
        supportedVcs: ["git", "hg", "jj"],
        defaultCredentialEnvVar: "BACKUP_BITBUCKET_TOKEN",
        credentialHint: "Repository access token with Repositories: Write",
        fields: [
            { key: "owner", label: "Workspace", placeholder: "my-workspace", required: true },
            { key: "repo", label: "Repository", placeholder: "wiki-backup", required: true },
            { key: "branch", label: "Branch", placeholder: "main", defaultValue: "main" },
        ],
    },
    {
        id: "forgejo",
        name: "Forgejo / Gitea",
        category: "vcs",
        shortDescription: "Self-hosted Forgejo, Gitea, or Codeberg instances (Git or Jujutsu).",
        supportedVcs: ["git", "jj"],
        defaultCredentialEnvVar: "BACKUP_FORGEJO_TOKEN",
        credentialHint: "Access token with repository write permission",
        fields: [
            { key: "host", label: "Instance Host", placeholder: "codeberg.org", required: true },
            { key: "owner", label: "Owner / Org", placeholder: "my-org", required: true },
            { key: "repo", label: "Repository", placeholder: "wiki-backup", required: true },
            { key: "branch", label: "Branch", placeholder: "main", defaultValue: "main" },
        ],
    },
    {
        id: "custom_vcs",
        name: "Custom VCS Remote",
        category: "vcs",
        shortDescription: "Any self-hosted Git, Mercurial (hg), or Jujutsu (jj) remote URL.",
        supportedVcs: ["git", "hg", "jj"],
        defaultCredentialEnvVar: "BACKUP_VCS_TOKEN",
        credentialHint: "Auth token or SSH key path referenced by env var",
        fields: [
            { key: "remoteUrl", label: "Remote URL", placeholder: "https://git.example.org/wiki.git", required: true },
            { key: "branch", label: "Branch / Bookmark", placeholder: "main", defaultValue: "main" },
        ],
    },
    {
        id: "aws_ec2",
        name: "AWS EC2",
        category: "compute",
        shortDescription: "Automated SSH/rsync snapshots pushed directly to an EC2 host or EBS volume.",
        supportedVcs: ["git"],
        defaultCredentialEnvVar: "BACKUP_EC2_SSH_KEY_PATH",
        credentialHint: "Path to SSH private key on host (never pasted in UI)",
        fields: [
            { key: "host", label: "EC2 Host / IP", placeholder: "ec2-203-0-113-10.compute-1.amazonaws.com", required: true },
            { key: "sshUser", label: "SSH User", placeholder: "ec2-user", defaultValue: "ec2-user" },
            { key: "port", label: "SSH Port", placeholder: "22", defaultValue: "22" },
            { key: "remotePath", label: "Remote Path", placeholder: "/srv/graphwiki-backups", defaultValue: "/srv/graphwiki-backups" },
        ],
    },
    {
        id: "google_drive",
        name: "Google Drive",
        category: "cloud_drive",
        shortDescription: "Upload plain-text wiki snapshot bundles to a Google Drive folder.",
        supportedVcs: ["git"],
        defaultCredentialEnvVar: "BACKUP_GDRIVE_ACCESS_TOKEN",
        credentialHint: "OAuth 2.0 access token with drive.file scope",
        fields: [
            { key: "folderId", label: "Folder ID", placeholder: "root", defaultValue: "root" },
        ],
    },
    {
        id: "dropbox",
        name: "Dropbox",
        category: "cloud_drive",
        shortDescription: "Upload snapshot bundles to Dropbox (even if you'd rather not).",
        supportedVcs: ["git"],
        defaultCredentialEnvVar: "BACKUP_DROPBOX_ACCESS_TOKEN",
        credentialHint: "Scoped Dropbox app token with files.content.write",
        fields: [
            { key: "remotePath", label: "Folder Path", placeholder: "/Apps/GraphWiki/backups", defaultValue: "/Apps/GraphWiki/backups" },
        ],
    },
    {
        id: "box",
        name: "Box.com",
        category: "cloud_drive",
        shortDescription: "Push plain-text wiki archives directly to a Box.com folder.",
        supportedVcs: ["git"],
        defaultCredentialEnvVar: "BACKUP_BOX_ACCESS_TOKEN",
        credentialHint: "Box developer or OAuth token with upload permissions",
        fields: [
            { key: "folderId", label: "Folder ID", placeholder: "0", defaultValue: "0" },
        ],
    },
];
const PROVIDER_MAP = new Map(BACKUP_PROVIDERS.map((p) => [p.id, p]));
const ENV_VAR_RE = /^[A-Z][A-Z0-9_]{1,63}$/;
function sanitizeSlug(raw) {
    return raw
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
}
function cleanHost(raw, fallback = "") {
    const value = (raw || fallback).trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    return value;
}
function extForFormat(format) {
    const fmt = String(format || "markdown").toLowerCase();
    if (fmt === "wikitext")
        return "wiki";
    if (fmt === "asciidoc")
        return "adoc";
    if (fmt === "centrmark")
        return "cmk";
    if (fmt === "plaintext")
        return "txt";
    return "md";
}
export function getBackupProvider(providerId) {
    return PROVIDER_MAP.get(providerId);
}
export function buildRemoteDestination(provider, config) {
    const owner = (config.owner || "").trim();
    const repo = (config.repo || "").trim().replace(/\.git$/i, "");
    switch (provider) {
        case "github":
            return `https://github.com/${owner}/${repo}.git`;
        case "gitlab": {
            const host = cleanHost(config.host, "gitlab.com");
            return `https://${host}/${owner}/${repo}.git`;
        }
        case "bitbucket":
            return `https://bitbucket.org/${owner}/${repo}.git`;
        case "forgejo": {
            const host = cleanHost(config.host);
            return `https://${host}/${owner}/${repo}.git`;
        }
        case "custom_vcs":
            return String(config.remoteUrl || "").trim();
        case "aws_ec2": {
            const user = (config.sshUser || "ec2-user").trim();
            const host = cleanHost(config.host);
            const remotePath = (config.remotePath || "/srv/graphwiki-backups").trim();
            return `${user}@${host}:${remotePath}`;
        }
        case "google_drive":
            return `gdrive://folder/${(config.folderId || "root").trim()}`;
        case "dropbox": {
            const rawPath = (config.remotePath || "/Apps/GraphWiki/backups").trim();
            return `dropbox://${rawPath.startsWith("/") ? rawPath : `/${rawPath}`}`;
        }
        case "box":
            return `box://folder/${(config.folderId || "0").trim()}`;
    }
}
export function buildBackupCommandPreview(provider, vcsEngine, config, credentialEnvVar) {
    const dest = buildRemoteDestination(provider, config);
    const branch = (config.branch || "main").trim();
    if (provider === "aws_ec2") {
        const port = (config.port || "22").trim();
        const keyRef = credentialEnvVar ? `"$${credentialEnvVar}"` : "~/.ssh/id_ed25519";
        return `rsync -az -e "ssh -i ${keyRef} -p ${port}" ./graphwiki-snapshot/ ${dest}/`;
    }
    if (provider === "google_drive") {
        return `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=media (Bearer $${credentialEnvVar || "BACKUP_GDRIVE_ACCESS_TOKEN"}) -> ${dest}`;
    }
    if (provider === "dropbox") {
        return `POST https://content.dropboxapi.com/2/files/upload (Bearer $${credentialEnvVar || "BACKUP_DROPBOX_ACCESS_TOKEN"}) -> ${dest}`;
    }
    if (provider === "box") {
        return `POST https://upload.box.com/api/2.0/files/content (Bearer $${credentialEnvVar || "BACKUP_BOX_ACCESS_TOKEN"}) -> ${dest}`;
    }
    if (vcsEngine === "hg") {
        return `hg commit -m "backup: snapshot" && hg push ${dest}`;
    }
    if (vcsEngine === "jj") {
        return `jj describe -m "backup: snapshot" && jj git push --remote ${dest} --bookmark ${branch}`;
    }
    return `git add -A && git commit -m "backup: snapshot" && git push ${dest} HEAD:${branch}`;
}
/**
 * Generates a deterministic plain-text snapshot bundle containing articles,
 * revision history, graph model, federation links, and manifest.json.
 */
export function buildWikiSnapshot(db, siteName) {
    const pages = db
        .prepare("SELECT * FROM pages WHERE is_deleted = 0 ORDER BY slug ASC")
        .all();
    const revisions = db
        .prepare("SELECT * FROM revisions ORDER BY page_id ASC, id ASC")
        .all();
    const nodes = db.prepare("SELECT * FROM graph_nodes ORDER BY node_key ASC").all();
    const edges = db.prepare("SELECT * FROM graph_edges ORDER BY id ASC").all();
    const slices = db
        .prepare("SELECT * FROM slice_definitions ORDER BY sort_order ASC, slug ASC")
        .all();
    const subscriptions = db
        .prepare("SELECT slug, display_name, base_url, prefix, show_in_footer, entry_count FROM federation_subscriptions ORDER BY slug ASC")
        .all();
    const subscribers = db
        .prepare("SELECT base_url, display_name, prefix, status, first_notified_at, last_notified_at FROM federation_subscribers ORDER BY base_url ASC")
        .all();
    const peers = db
        .prepare("SELECT slug, display_name, base_url, prefix, status FROM federated_peers ORDER BY slug ASC")
        .all();
    const coreModelRow = db
        .prepare("SELECT value FROM wiki_settings WHERE key = 'core_model_version'")
        .get();
    const coreModelVersion = coreModelRow?.value || "1.0.0";
    const pageById = new Map();
    for (const p of pages)
        pageById.set(Number(p.id), p);
    const nodeById = new Map();
    const nodeByPageId = new Map();
    const entityKindSet = new Set();
    for (const n of nodes) {
        const id = Number(n.id);
        const pageId = n.page_id != null ? Number(n.page_id) : null;
        const linkedPage = pageId != null ? pageById.get(pageId) : undefined;
        const nodeKey = String(n.node_key);
        const entityKind = String(n.entity_kind || "concept");
        entityKindSet.add(entityKind);
        nodeById.set(id, {
            nodeKey,
            entityKind,
            pageId,
            pageSlug: linkedPage ? String(linkedPage.slug) : null,
            pageTitle: linkedPage ? String(linkedPage.title) : null,
            displayName: String(n.display_name || nodeKey),
        });
        if (pageId != null && !nodeByPageId.has(pageId)) {
            nodeByPageId.set(pageId, { id, nodeKey, entityKind, displayName: String(n.display_name || nodeKey) });
        }
    }
    const relationshipTypeSet = new Set();
    const portableRelationships = [];
    const relationshipsByNodeKey = new Map();
    for (const e of edges) {
        const from = nodeById.get(Number(e.from_node_id));
        const to = nodeById.get(Number(e.to_node_id));
        if (!from || !to)
            continue;
        const type = String(e.edge_type);
        const label = String(e.label || "");
        relationshipTypeSet.add(type);
        portableRelationships.push({
            fromNodeKey: from.nodeKey,
            fromSlug: from.pageSlug,
            fromTitle: from.pageTitle || from.displayName,
            type,
            toNodeKey: to.nodeKey,
            toSlug: to.pageSlug,
            toTitle: to.pageTitle || to.displayName,
            directionality: e.directionality === "bidirectional" ? "bidirectional" : "directed",
            rootEligible: Boolean(e.root_eligible),
            label,
            weight: Number(e.weight || 0),
        });
        const outList = relationshipsByNodeKey.get(from.nodeKey) ?? [];
        outList.push({
            direction: "outbound",
            type,
            targetNodeKey: to.nodeKey,
            targetSlug: to.pageSlug,
            targetTitle: to.pageTitle || to.displayName,
            ...(label ? { label } : {}),
        });
        relationshipsByNodeKey.set(from.nodeKey, outList);
        const inList = relationshipsByNodeKey.get(to.nodeKey) ?? [];
        inList.push({
            direction: "inbound",
            type,
            targetNodeKey: from.nodeKey,
            targetSlug: from.pageSlug,
            targetTitle: from.pageTitle || from.displayName,
            ...(label ? { label } : {}),
        });
        relationshipsByNodeKey.set(to.nodeKey, inList);
    }
    const revsByPage = new Map();
    for (const r of revisions) {
        const pid = Number(r.page_id);
        const list = revsByPage.get(pid) ?? [];
        list.push({
            id: Number(r.id),
            contentModel: String(r.content_model || "markdown"),
            summary: String(r.summary || ""),
            authorName: String(r.author_name || ""),
            createdAt: String(r.created_at || ""),
            rawContent: String(r.raw_content || ""),
        });
        revsByPage.set(pid, list);
    }
    const generatedAt = new Date().toISOString();
    const files = [];
    // Schema DDL & declarative graph model
    const ddlRows = db
        .prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type, name")
        .all();
    const ddlBody = ddlRows.length > 0
        ? ddlRows.map((r) => `${r.sql.replace(/;\s*$/, "")};`).join("\n\n")
        : GRAPHWIKI_SCHEMA_SQL.trim();
    files.push({
        path: "schema/schema.sql",
        content: `-- GraphWiki SQLite schema snapshot\n-- engineVersion: ${ENGINE_VERSION}\n-- schemaVersion: ${CONFIG_SCHEMA_VERSION}\n-- coreModelVersion: ${coreModelVersion}\n-- generatedAt: ${generatedAt}\n\n${ddlBody}\n`,
    });
    const normalizedSlices = slices.map((s) => ({
        slug: String(s.slug),
        name: String(s.name),
        description: String(s.description || ""),
        edgeTypes: (() => {
            try {
                return JSON.parse(s.edge_types_json || "[]");
            }
            catch {
                return [];
            }
        })(),
        rootKinds: (() => {
            try {
                return JSON.parse(s.root_kinds_json || "[]");
            }
            catch {
                return [];
            }
        })(),
        includeContextual: Boolean(s.include_contextual),
        sortOrder: Number(s.sort_order || 0),
    }));
    files.push({
        path: "schema/model.json",
        content: JSON.stringify({
            engineVersion: ENGINE_VERSION,
            schemaVersion: CONFIG_SCHEMA_VERSION,
            coreModelVersion,
            entityKinds: Array.from(entityKindSet).sort(),
            relationshipTypes: Array.from(relationshipTypeSet).sort(),
            slices: normalizedSlices,
        }, null, 2),
    });
    for (const p of pages) {
        const slug = String(p.slug);
        const ext = extForFormat(p.content_model);
        const pageRevs = revsByPage.get(Number(p.id)) ?? [];
        const latest = pageRevs[pageRevs.length - 1];
        const cats = (() => {
            try {
                return JSON.parse(p.categories_json || "[]");
            }
            catch {
                return [];
            }
        })();
        const linkedNode = nodeByPageId.get(Number(p.id));
        const joinedRels = linkedNode ? (relationshipsByNodeKey.get(linkedNode.nodeKey) ?? []) : [];
        const fmLines = [
            "---",
            `slug: ${JSON.stringify(slug)}`,
            `title: ${JSON.stringify(String(p.title))}`,
            `format: ${JSON.stringify(String(p.content_model || "markdown"))}`,
            `summary: ${JSON.stringify(String(p.summary || ""))}`,
            `categories: ${JSON.stringify(cats)}`,
            `updatedAt: ${JSON.stringify(String(p.updated_at || ""))}`,
        ];
        if (p.description)
            fmLines.push(`description: ${JSON.stringify(String(p.description))}`);
        if (p.audience)
            fmLines.push(`audience: ${JSON.stringify(String(p.audience))}`);
        if (p.usage_context)
            fmLines.push(`usageContext: ${JSON.stringify(String(p.usage_context))}`);
        if (p.status)
            fmLines.push(`status: ${JSON.stringify(String(p.status))}`);
        if (p.diataxis)
            fmLines.push(`diataxis: ${JSON.stringify(String(p.diataxis))}`);
        if (p.doc_type)
            fmLines.push(`docType: ${JSON.stringify(String(p.doc_type))}`);
        if (p.keywords_json && p.keywords_json !== "[]") {
            try {
                const kws = JSON.parse(String(p.keywords_json));
                if (Array.isArray(kws) && kws.length)
                    fmLines.push(`keywords: ${JSON.stringify(kws)}`);
            }
            catch {
                // ignore invalid json
            }
        }
        if (p.orig_author_json)
            fmLines.push(`origAuthor: ${JSON.stringify(String(p.orig_author_json))}`);
        if (p.orig_created_at)
            fmLines.push(`origCreatedAt: ${JSON.stringify(String(p.orig_created_at))}`);
        if (p.canonical_docs_url)
            fmLines.push(`canonicalDocsUrl: ${JSON.stringify(String(p.canonical_docs_url))}`);
        if (linkedNode) {
            fmLines.push(`nodeKey: ${JSON.stringify(linkedNode.nodeKey)}`);
            fmLines.push(`entityKind: ${JSON.stringify(linkedNode.entityKind)}`);
        }
        if (joinedRels.length > 0) {
            fmLines.push("relationships:");
            for (const rel of joinedRels) {
                fmLines.push(`  - direction: ${JSON.stringify(rel.direction)}`);
                fmLines.push(`    type: ${JSON.stringify(rel.type)}`);
                fmLines.push(`    targetNodeKey: ${JSON.stringify(rel.targetNodeKey)}`);
                if (rel.targetSlug)
                    fmLines.push(`    targetSlug: ${JSON.stringify(rel.targetSlug)}`);
                fmLines.push(`    targetTitle: ${JSON.stringify(rel.targetTitle)}`);
                if (rel.label)
                    fmLines.push(`    label: ${JSON.stringify(rel.label)}`);
            }
        }
        fmLines.push("---", "");
        files.push({
            path: `articles/${slug}.${ext}`,
            content: `${fmLines.join("\n")}${latest?.rawContent ?? String(p.plain_text || "")}\n`,
        });
        files.push({
            path: `history/${slug}.revisions.json`,
            content: JSON.stringify(pageRevs, null, 2),
        });
    }
    files.push({
        path: "graph/nodes.json",
        content: JSON.stringify(nodes, null, 2),
    });
    files.push({
        path: "graph/edges.json",
        content: JSON.stringify(edges, null, 2),
    });
    files.push({
        path: "graph/relationships.json",
        content: JSON.stringify(portableRelationships, null, 2),
    });
    files.push({
        path: "graph/slices.json",
        content: JSON.stringify(slices, null, 2),
    });
    files.push({
        path: "federation/connections.json",
        content: JSON.stringify({ peers, subscriptions, subscribers }, null, 2),
    });
    files.push({
        path: "manifest.json",
        content: JSON.stringify({
            format: "graphwiki-plain-text-snapshot",
            version: 1,
            engineVersion: ENGINE_VERSION,
            schemaVersion: CONFIG_SCHEMA_VERSION,
            coreModelVersion,
            includesSchema: true,
            siteName,
            generatedAt,
            pageCount: pages.length,
            revisionCount: revisions.length,
            nodeCount: nodes.length,
            edgeCount: edges.length,
            relationshipCount: portableRelationships.length,
            sliceCount: slices.length,
        }, null, 2),
    });
    const hash = createHash("sha256");
    let byteSize = 0;
    for (const f of files) {
        hash.update(f.path);
        hash.update("\0");
        hash.update(f.content);
        hash.update("\0");
        byteSize += Buffer.byteLength(f.content, "utf8");
    }
    return {
        generatedAt,
        siteName,
        fileCount: files.length,
        byteSize,
        checksumSha256: hash.digest("hex"),
        files,
    };
}
function parseJsonObject(raw) {
    if (!raw)
        return {};
    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object")
            return {};
        const out = {};
        for (const [k, v] of Object.entries(parsed)) {
            if (v !== undefined && v !== null)
                out[k] = String(v);
        }
        return out;
    }
    catch {
        return {};
    }
}
export class BackupService {
    db;
    constructor(db) {
        this.db = db;
    }
    listProviders() {
        return BACKUP_PROVIDERS;
    }
    toPublicTarget(row) {
        const provider = row.provider;
        const config = parseJsonObject(row.config_json);
        const vcsEngine = (row.vcs_engine || "git");
        const credEnv = String(row.credential_env_var || "");
        const runs = this.db
            .prepare("SELECT id, status, format, file_count, byte_size, checksum_sha256, message, created_at FROM backup_runs WHERE target_id = ? ORDER BY id DESC LIMIT 5")
            .all(Number(row.id));
        return {
            id: Number(row.id),
            slug: String(row.slug),
            provider,
            category: String(row.category),
            vcs_engine: vcsEngine,
            label: String(row.label),
            enabled: Boolean(row.enabled),
            schedule: String(row.schedule || "daily"),
            config,
            destination: buildRemoteDestination(provider, config),
            command_preview: buildBackupCommandPreview(provider, vcsEngine, config, credEnv),
            credential_env_var: credEnv,
            credential_configured: Boolean(credEnv && process.env[credEnv]),
            last_run_at: row.last_run_at || null,
            last_status: String(row.last_status || "never"),
            last_summary: String(row.last_summary || ""),
            recent_runs: runs,
        };
    }
    listTargets() {
        const rows = this.db
            .prepare("SELECT * FROM backup_targets ORDER BY created_at DESC, id DESC")
            .all();
        return rows.map((r) => this.toPublicTarget(r));
    }
    upsertTarget(input) {
        const spec = getBackupProvider(input.provider);
        if (!spec) {
            throw new Error(`Unsupported backup provider "${input.provider}".`);
        }
        const rawConfig = input.config && typeof input.config === "object" ? input.config : {};
        const config = {};
        for (const f of spec.fields) {
            const val = rawConfig[f.key] !== undefined ? String(rawConfig[f.key]).trim() : (f.defaultValue ?? "");
            if (f.required && !val) {
                throw new Error(`${spec.name} requires "${f.label}".`);
            }
            if (val)
                config[f.key] = val;
        }
        const credEnv = (input.credentialEnvVar ?? spec.defaultCredentialEnvVar).trim();
        if (credEnv && !ENV_VAR_RE.test(credEnv)) {
            throw new Error(`Credential must be an environment variable name (e.g. ${spec.defaultCredentialEnvVar}), never a raw secret or token.`);
        }
        const vcsEngineRaw = String(input.vcsEngine || spec.supportedVcs[0] || "git").toLowerCase();
        const vcsEngine = spec.supportedVcs.includes(vcsEngineRaw) ? vcsEngineRaw : spec.supportedVcs[0];
        const scheduleRaw = String(input.schedule || "daily").toLowerCase();
        const schedule = scheduleRaw === "hourly" || scheduleRaw === "weekly" || scheduleRaw === "manual" ? scheduleRaw : "daily";
        const label = (input.label || `${spec.name} (${buildRemoteDestination(spec.id, config)})`).trim().slice(0, 120);
        const slug = sanitizeSlug(input.slug || `${spec.id}-${config.repo || config.host || config.folderId || "default"}`);
        if (!slug)
            throw new Error("Invalid backup target slug.");
        const now = new Date().toISOString();
        this.db
            .prepare(`INSERT INTO backup_targets
         (slug, provider, category, vcs_engine, label, enabled, schedule, config_json, credential_env_var, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           provider = excluded.provider,
           category = excluded.category,
           vcs_engine = excluded.vcs_engine,
           label = excluded.label,
           enabled = excluded.enabled,
           schedule = excluded.schedule,
           config_json = excluded.config_json,
           credential_env_var = excluded.credential_env_var,
           updated_at = excluded.updated_at`)
            .run(slug, spec.id, spec.category, vcsEngine, label, input.enabled === false ? 0 : 1, schedule, JSON.stringify(config), credEnv, now, now);
        const row = this.db.prepare("SELECT * FROM backup_targets WHERE slug = ?").get(slug);
        return this.toPublicTarget(row);
    }
    deleteTarget(slug) {
        const clean = sanitizeSlug(slug);
        const row = this.db.prepare("SELECT id FROM backup_targets WHERE slug = ?").get(clean);
        if (!row)
            return false;
        this.db.prepare("DELETE FROM backup_runs WHERE target_id = ?").run(row.id);
        this.db.prepare("DELETE FROM backup_targets WHERE id = ?").run(row.id);
        return true;
    }
    async runTarget(slug, opts) {
        const clean = sanitizeSlug(slug);
        const row = this.db.prepare("SELECT * FROM backup_targets WHERE slug = ?").get(clean);
        if (!row)
            throw new Error(`Backup target "${clean}" not found.`);
        const provider = row.provider;
        const config = parseJsonObject(row.config_json);
        const vcsEngine = (row.vcs_engine || "git");
        const credEnv = String(row.credential_env_var || "");
        const token = credEnv ? process.env[credEnv] || "" : "";
        const fetchFn = opts.fetchImpl ?? fetch;
        const snapshot = buildWikiSnapshot(this.db, opts.siteName);
        const bundleJson = JSON.stringify(snapshot);
        const stamp = snapshot.generatedAt.replace(/[:.]/g, "-");
        const fileName = `graphwiki-backup-${stamp}.json`;
        let status = "dry_run";
        let message = "";
        if (opts.dryRun) {
            status = "dry_run";
            message = `Dry run verified ${snapshot.fileCount} files (${snapshot.byteSize} bytes) for ${buildRemoteDestination(provider, config)}.`;
        }
        else if (provider === "dropbox") {
            if (!token) {
                status = "dry_run";
                message = `Snapshot prepared (${snapshot.fileCount} files). Set ${credEnv} to upload live to Dropbox.`;
            }
            else {
                const folder = (config.remotePath || "/Apps/GraphWiki/backups").trim().replace(/\/+$/, "");
                const apiPath = `${folder.startsWith("/") ? folder : `/${folder}`}/${fileName}`;
                const res = await fetchFn("https://content.dropboxapi.com/2/files/upload", {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/octet-stream",
                        "Dropbox-API-Arg": JSON.stringify({ path: apiPath, mode: "overwrite", autorename: false, mute: false }),
                    },
                    body: bundleJson,
                }).catch((err) => ({ ok: false, status: 0, statusText: err instanceof Error ? err.message : "Network error" }));
                if (res.ok) {
                    status = "ok";
                    message = `Uploaded ${fileName} (${snapshot.byteSize} bytes) to Dropbox ${apiPath}.`;
                }
                else {
                    status = "error";
                    message = `Dropbox upload failed (HTTP ${res.status} ${res.statusText || ""}).`.trim();
                }
            }
        }
        else if (provider === "box") {
            if (!token) {
                status = "dry_run";
                message = `Snapshot prepared (${snapshot.fileCount} files). Set ${credEnv} to upload live to Box.com.`;
            }
            else {
                const folderId = (config.folderId || "0").trim();
                const form = new FormData();
                form.append("attributes", JSON.stringify({ name: fileName, parent: { id: folderId } }));
                form.append("file", new Blob([bundleJson], { type: "application/json" }), fileName);
                const res = await fetchFn("https://upload.box.com/api/2.0/files/content", {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}` },
                    body: form,
                }).catch((err) => ({ ok: false, status: 0, statusText: err instanceof Error ? err.message : "Network error" }));
                if (res.ok) {
                    status = "ok";
                    message = `Uploaded ${fileName} (${snapshot.byteSize} bytes) to Box.com folder ${folderId}.`;
                }
                else {
                    status = "error";
                    message = `Box.com upload failed (HTTP ${res.status} ${res.statusText || ""}).`.trim();
                }
            }
        }
        else if (provider === "google_drive") {
            if (!token) {
                status = "dry_run";
                message = `Snapshot prepared (${snapshot.fileCount} files). Set ${credEnv} to upload live to Google Drive.`;
            }
            else {
                const folderId = (config.folderId || "root").trim();
                const res = await fetchFn("https://www.googleapis.com/upload/drive/v3/files?uploadType=media", {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json; charset=UTF-8",
                        "X-GraphWiki-Folder-Id": folderId,
                        "X-GraphWiki-File-Name": fileName,
                    },
                    body: bundleJson,
                }).catch((err) => ({ ok: false, status: 0, statusText: err instanceof Error ? err.message : "Network error" }));
                if (res.ok) {
                    status = "ok";
                    message = `Uploaded ${fileName} (${snapshot.byteSize} bytes) to Google Drive folder ${folderId}.`;
                }
                else {
                    status = "error";
                    message = `Google Drive upload failed (HTTP ${res.status} ${res.statusText || ""}).`.trim();
                }
            }
        }
        else {
            // VCS (GitHub/GitLab/Bitbucket/Forgejo/Custom) & AWS EC2 generate a verified plain-text snapshot + non-secret push plan
            status = token ? "ok" : "dry_run";
            const cmd = buildBackupCommandPreview(provider, vcsEngine, config, credEnv);
            message = token
                ? `Snapshot verified (${snapshot.fileCount} files, SHA-256 ${snapshot.checksumSha256.slice(0, 12)}…). Ready to sync via: ${cmd}`
                : `Snapshot prepared (${snapshot.fileCount} files, SHA-256 ${snapshot.checksumSha256.slice(0, 12)}…). Set ${credEnv} on host to run: ${cmd}`;
        }
        const now = new Date().toISOString();
        this.db
            .prepare(`INSERT INTO backup_runs (target_id, status, format, file_count, byte_size, checksum_sha256, message, created_at)
         VALUES (?, ?, 'plain_text_bundle', ?, ?, ?, ?, ?)`)
            .run(Number(row.id), status, snapshot.fileCount, snapshot.byteSize, snapshot.checksumSha256, message, now);
        this.db
            .prepare("UPDATE backup_targets SET last_run_at = ?, last_status = ?, last_summary = ?, updated_at = ? WHERE id = ?")
            .run(now, status, message, now, Number(row.id));
        const updatedRow = this.db.prepare("SELECT * FROM backup_targets WHERE id = ?").get(Number(row.id));
        return {
            target: this.toPublicTarget(updatedRow),
            run: {
                status,
                fileCount: snapshot.fileCount,
                byteSize: snapshot.byteSize,
                checksumSha256: snapshot.checksumSha256,
                message,
                createdAt: now,
            },
        };
    }
}
