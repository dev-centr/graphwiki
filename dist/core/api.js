import { buildSessionCookie, clearSessionCookie, consumePasswordResetToken, createPasswordResetToken, createSession, hashPassword, resolveAuth, verifyPassword, } from "./auth.js";
import { BackupService, buildWikiSnapshot } from "./backups.js";
import { analyzeConfigDigestImport, CONFIG_SCHEMA_VERSION, ENGINE_VERSION, signConfigDigest, } from "./config-digest.js";
import { buildDemoCookie, clearDemoCookie, DEMO_RETENTION_DAYS, DemoOverlayStore, readDemoCookie, } from "./demo-overlay.js";
import { APPROVAL_CAPABILITIES, FederationService, PERMISSIONLESS_CAPABILITIES } from "./federation.js";
import { renderAtomFeed, renderRssFeed } from "./feeds.js";
import { getDisambiguatedByForPage, getDisambiguationEntriesForPage, groupEntriesByKind, isPageDisambiguation, listDisambiguationPages, resolveDisambiguationTerm, stripDisambiguationSuffix, } from "./disambiguation.js";
import { getArticleOfTheDay } from "./featured-daily.js";
import { GraphRepository } from "./graph.js";
import { pageIsHidden, viewerCanManageHidden } from "./visibility.js";
import { AdminNotifier } from "./notifier.js";
import { beginOAuthAuthorization, buildOAuthStateCookie, clearOAuthStateCookie, completeOAuthSignup, exchangeOAuthCallback, findOAuthProvider, getPendingOAuthSignup, getPublicOAuthProviders, handleOAuthIdentity, OAuthSignupError, readOAuthStateCookie, } from "./oauth.js";
import { extractPageMetadataFromRow, parseKeywords, serializeAuthorCredit, } from "./metadata.js";
import { renderWikiMarkup } from "./render.js";
import { openGraphWikiDb, slugifyTitle } from "./schema.js";
import { DEFAULT_SITE_CONFIG, extractOverrides, mergeSiteConfig } from "./site-config.js";
function json(data, status = 200, headers) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8", ...(headers ?? {}) },
    });
}
function sanitizeFts(raw) {
    const terms = raw
        .replace(/[^\p{L}\p{N}_\-:]/gu, " ")
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
    if (!terms.length)
        return "";
    return terms.map((t) => `"${t.replace(/"/g, "")}"*`).join(" ");
}
function readStoredSiteOverrides(db) {
    const row = db.prepare("SELECT value FROM wiki_settings WHERE key = 'site_config_overrides'").get();
    if (!row?.value)
        return {};
    try {
        const parsed = JSON.parse(row.value);
        return parsed && typeof parsed === "object" ? parsed : {};
    }
    catch {
        return {};
    }
}
function writeStoredSiteOverrides(db, overrides) {
    db.prepare("INSERT INTO wiki_settings (key, value) VALUES ('site_config_overrides', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(overrides));
}
export function createGraphWikiApi(defaults) {
    const envRetentionRaw = Number(process.env.GRAPHWIKI_DEMO_RETENTION_DAYS);
    const rawRetention = typeof defaults?.demoRetentionDays === "number" && Number.isFinite(defaults.demoRetentionDays)
        ? defaults.demoRetentionDays
        : Number.isFinite(envRetentionRaw) && envRetentionRaw > 0
            ? envRetentionRaw
            : DEMO_RETENTION_DAYS;
    const retentionDays = Math.min(365, Math.max(1, Math.floor(rawRetention)));
    const sharedDemoStore = defaults?.demoStore ?? new DemoOverlayStore({ db: defaults?.db, retentionDays });
    let singletonDb = defaults?.db ?? null;
    const getDb = () => {
        if (!singletonDb) {
            singletonDb = openGraphWikiDb();
        }
        return singletonDb;
    };
    return async function handleGraphWikiRequest(req, overrideOpts) {
        const url = new URL(req.url);
        const path = url.pathname;
        const method = req.method.toUpperCase();
        // Run optional extension route handlers first if they match
        for (const ext of defaults?.extensions ?? []) {
            if (ext.handleRequest) {
                const res = await ext.handleRequest({ request: req, url, path, method });
                if (res)
                    return res;
            }
        }
        if (!path.startsWith("/api/") &&
            !path.startsWith("/feeds/") &&
            path !== "/healthz" &&
            path !== "/robots.txt" &&
            path !== "/sitemap.xml" &&
            path !== "/.well-known/wiki-federation.json" &&
            path !== "/.well-known/design-system.kdl") {
            return null;
        }
        const db = overrideOpts?.db ?? getDb();
        sharedDemoStore.attachDb(db);
        const graph = new GraphRepository(db);
        const backups = new BackupService(db);
        const notifier = new AdminNotifier(db, overrideOpts?.fetchImpl ?? defaults?.fetchImpl);
        const fed = new FederationService(db, notifier);
        const auth = resolveAuth(req, db);
        const isHttps = url.protocol === "https:";
        const pubUrl = (defaults?.publicUrlEnvVar && process.env[defaults.publicUrlEnvVar]) || process.env.GRAPHWIKI_PUBLIC_URL || url.origin;
        const baseCfg = mergeSiteConfig(DEFAULT_SITE_CONFIG, {
            ...defaults?.baseConfig,
            ...(process.env.GRAPHWIKI_DEMO_MODE === "1" || process.env.GRAPHWIKI_DEMO_MODE === "true" ? { demoMode: true } : {}),
        });
        const storedOverrides = readStoredSiteOverrides(db);
        const instanceConfig = mergeSiteConfig(baseCfg, storedOverrides);
        const demoSession = instanceConfig.demoMode ? sharedDemoStore.getSession(readDemoCookie(req)) : null;
        const isDemoAdmin = Boolean(demoSession && auth.role !== "admin");
        const effectiveConfig = demoSession ? mergeSiteConfig(instanceConfig, demoSession.overrides) : instanceConfig;
        const signingSecret = defaults?.signingSecret ?? process.env.CONFIG_SIGNING_SECRET ?? undefined;
        const siteName = (defaults?.siteNameEnvVar && process.env[defaults.siteNameEnvVar]) ||
            process.env.GRAPHWIKI_SITE_NAME ||
            effectiveConfig.siteName;
        if (path === "/healthz") {
            const pages = db.prepare("SELECT COUNT(*) AS c FROM pages WHERE is_deleted = 0").get().c;
            const nodes = db.prepare("SELECT COUNT(*) AS c FROM graph_nodes").get().c;
            return json({ ok: true, engine: "graphwiki", engineVersion: ENGINE_VERSION, schemaVersion: CONFIG_SCHEMA_VERSION, pages, nodes });
        }
        if (path === "/robots.txt") {
            return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${pubUrl.replace(/\/$/, "")}/sitemap.xml\n`, {
                status: 200,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
            });
        }
        if (path === "/sitemap.xml") {
            const pages = db.prepare("SELECT slug, updated_at FROM pages WHERE is_deleted = 0 AND COALESCE(is_hidden, 0) = 0").all();
            const baseOrigin = pubUrl.replace(/\/$/, "");
            const staticUrls = (defaults?.staticSitemapPaths ?? ["/", "/about", "/explore", "/federation", "/disambiguation"])
                .map((p) => `  <url><loc>${baseOrigin}${p}</loc></url>`)
                .join("\n");
            const pageUrls = pages
                .map((p) => `  <url><loc>${baseOrigin}/wiki/${encodeURIComponent(p.slug)}</loc><lastmod>${String(p.updated_at).slice(0, 10)}</lastmod></url>`)
                .join("\n");
            return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${staticUrls}\n${pageUrls}\n</urlset>`, { status: 200, headers: { "Content-Type": "application/xml; charset=utf-8" } });
        }
        if (path === "/.well-known/wiki-federation.json") {
            return json(fed.getWellKnownDescriptor(pubUrl.replace(/\/$/, ""), siteName));
        }
        if (path === "/.well-known/design-system.kdl") {
            return new Response(defaults?.designSystemKdl || `design-system name="graphwiki" version="${ENGINE_VERSION}" tier="system" {\n  skin "${effectiveConfig.uiSkin}"\n  accent-primary "${effectiveConfig.accentPrimary}"\n}\n`, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
        // --- Site Config, Demo Admin Workspace & Version-Signed Config Digests ---
        if (path === "/api/v1/site/config" && method === "GET") {
            return json({
                config: effectiveConfig,
                baseConfig: instanceConfig,
                overrides: demoSession ? demoSession.overrides : storedOverrides,
                engineVersion: ENGINE_VERSION,
                schemaVersion: CONFIG_SCHEMA_VERSION,
                demoMode: instanceConfig.demoMode,
                isDemoAdmin,
                demoHandle: demoSession?.handle ?? null,
                hasDemoOverlay: Boolean(demoSession && Object.keys(demoSession.overrides).length > 0),
                demoExpiresAt: demoSession?.expiresAt ?? null,
                demoRetentionDays: sharedDemoStore.getRetentionDays(),
                extensions: (defaults?.extensions ?? []).map((e) => ({ name: e.name, version: e.version, adminTabs: e.adminTabs ?? [] })),
            });
        }
        if (path === "/api/v1/site/config" && method === "PUT") {
            const body = (await req.json().catch(() => ({})));
            if (auth.role === "admin") {
                const merged = mergeSiteConfig(baseCfg, { ...storedOverrides, ...body });
                const nextOverrides = extractOverrides(baseCfg, merged);
                writeStoredSiteOverrides(db, nextOverrides);
                return json({ ok: true, scope: "instance", config: merged, overrides: nextOverrides });
            }
            if (instanceConfig.demoMode && demoSession) {
                const updated = sharedDemoStore.setOverrides(instanceConfig, demoSession.sessionId, body);
                const eff = mergeSiteConfig(instanceConfig, updated?.overrides);
                return json({
                    ok: true,
                    scope: "demo_overlay",
                    config: eff,
                    overrides: updated?.overrides ?? {},
                    demoExpiresAt: updated?.expiresAt ?? null,
                }, 200, updated ? { "Set-Cookie": buildDemoCookie(updated.sessionId, isHttps, sharedDemoStore.getTtlMs()) } : undefined);
            }
            return json({ error: "Administrator or active Demo Admin session required." }, 403);
        }
        if (path === "/api/v1/demo/session" && method === "POST") {
            if (!instanceConfig.demoMode) {
                return json({ error: "Demo Admin mode is disabled on this instance." }, 403);
            }
            const body = (await req.json().catch(() => ({})));
            const sess = sharedDemoStore.createSession(body.handle);
            const retentionDaysActual = sharedDemoStore.getRetentionDays();
            return json({
                ok: true,
                role: "demo_admin",
                handle: sess.handle,
                expiresAt: sess.expiresAt,
                retentionDays: retentionDaysActual,
                overrides: sess.overrides,
                note: `Private Demo Admin workspace — saved for ${retentionDaysActual} days without modifying the shared demo wiki.`,
            }, 201, { "Set-Cookie": buildDemoCookie(sess.sessionId, isHttps, sharedDemoStore.getTtlMs()) });
        }
        if (path === "/api/v1/demo/session" && method === "DELETE") {
            sharedDemoStore.deleteSession(readDemoCookie(req));
            return json({ ok: true }, 200, { "Set-Cookie": clearDemoCookie() });
        }
        if (path === "/api/v1/demo/overlay" && method === "DELETE") {
            if (!demoSession)
                return json({ error: "No active Demo Admin session." }, 404);
            sharedDemoStore.resetOverrides(demoSession.sessionId);
            return json({ ok: true, config: instanceConfig, overrides: {} });
        }
        if (path === "/api/v1/config/digest/export" && method === "POST") {
            const canExport = auth.role === "admin" || (instanceConfig.demoMode && Boolean(demoSession));
            if (!canExport) {
                return json({ error: "Sign in as admin or Demo Admin to export a config digest." }, 403);
            }
            const body = (await req.json().catch(() => ({})));
            const sourceOverrides = body.overrides && typeof body.overrides === "object"
                ? body.overrides
                : demoSession
                    ? demoSession.overrides
                    : storedOverrides;
            const digest = signConfigDigest(sourceOverrides, {
                signingSecret,
                source: demoSession ? `${effectiveConfig.siteName} (demo:${demoSession.handle})` : effectiveConfig.siteName,
            });
            return json({ ok: true, digest });
        }
        if (path === "/api/v1/config/digest/inspect" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            const analysis = analyzeConfigDigestImport(body.digest ?? body, effectiveConfig, { signingSecret });
            return json(analysis, analysis.signatureStatus === "malformed" ? 400 : 200);
        }
        if (path === "/api/v1/config/digest/apply" && method === "POST") {
            if (auth.role !== "admin" && !(instanceConfig.demoMode && demoSession)) {
                return json({ error: "Administrator or active Demo Admin session required." }, 403);
            }
            const body = (await req.json().catch(() => ({})));
            const analysis = analyzeConfigDigestImport(body.digest ?? body, effectiveConfig, { signingSecret });
            if (!analysis.canApply) {
                return json({ error: "Config digest cannot be applied due to signature or version incompatibility.", analysis }, 400);
            }
            if (auth.role === "admin") {
                const merged = mergeSiteConfig(baseCfg, { ...storedOverrides, ...analysis.sanitizedOverrides });
                const nextOverrides = extractOverrides(baseCfg, merged);
                writeStoredSiteOverrides(db, nextOverrides);
                return json({ ok: true, scope: "instance", config: merged, overrides: nextOverrides, analysis });
            }
            const updated = sharedDemoStore.setOverrides(instanceConfig, demoSession.sessionId, analysis.sanitizedOverrides);
            const eff = mergeSiteConfig(instanceConfig, updated?.overrides);
            return json({
                ok: true,
                scope: "demo_overlay",
                config: eff,
                overrides: updated?.overrides ?? {},
                demoExpiresAt: updated?.expiresAt ?? null,
                analysis,
            }, 200, updated ? { "Set-Cookie": buildDemoCookie(updated.sessionId, isHttps, sharedDemoStore.getTtlMs()) } : undefined);
        }
        // --- Overview ---
        if (path === "/api/v1/overview" && method === "GET") {
            const dateParam = url.searchParams.get("date") || undefined;
            const articleOfTheDay = getArticleOfTheDay(db, dateParam);
            const stats = {
                pages: db.prepare("SELECT COUNT(*) AS c FROM pages WHERE is_deleted = 0 AND COALESCE(is_hidden, 0) = 0").get().c,
                nodes: db.prepare("SELECT COUNT(*) AS c FROM graph_nodes").get().c,
                edges: db.prepare("SELECT COUNT(*) AS c FROM graph_edges").get().c,
                claims: db.prepare("SELECT COUNT(*) AS c FROM claim_provenance").get().c,
                peers: db.prepare("SELECT COUNT(*) AS c FROM federated_peers WHERE status IN ('active','approved')").get().c,
                subscriptions: db.prepare("SELECT COUNT(*) AS c FROM federation_subscriptions").get().c,
            };
            const featured = db
                .prepare(`SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind
             FROM graph_nodes gn JOIN pages p ON p.id = gn.page_id
             WHERE gn.entry_point_tier >= 1 AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
               AND COALESCE(p.is_disambiguation, 0) = 0 AND gn.entity_kind != 'disambiguation'
             ORDER BY gn.entry_point_tier DESC, p.title ASC LIMIT 12`)
                .all().map((r) => ({ ...r, categories: JSON.parse(r.categories_json || "[]") }));
            const recentClaims = db
                .prepare(`SELECT pc.*, gn.node_key, gn.display_name, p.slug AS page_slug
           FROM claim_provenance pc JOIN graph_nodes gn ON gn.id = pc.node_id
           LEFT JOIN pages p ON p.id = gn.page_id
           WHERE p.id IS NULL OR COALESCE(p.is_hidden, 0) = 0
           ORDER BY pc.id DESC LIMIT 6`)
                .all();
            return json({ stats, articleOfTheDay, featured, recentClaims, slices: graph.listSlices() }, 200, {
                "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
            });
        }
        // --- Search ---
        if (path === "/api/v1/search" && method === "GET") {
            const q = (url.searchParams.get("q") || "").trim();
            if (!q)
                return json({ results: [] });
            const ftsQ = sanitizeFts(q);
            if (!ftsQ)
                return json({ results: [] });
            const rows = db
                .prepare(`SELECT p.slug, p.title, p.summary, p.categories_json, p.is_disambiguation, gn.node_key, gn.entity_kind
           FROM pages_fts JOIN pages p ON p.slug = pages_fts.slug
           LEFT JOIN graph_nodes gn ON gn.page_id = p.id
           WHERE pages_fts MATCH ? AND p.is_deleted = 0
             AND (? = 1 OR COALESCE(p.is_hidden, 0) = 0)
           LIMIT 20`)
                .all(ftsQ, viewerCanManageHidden(auth.role) ? 1 : 0);
            return json({
                results: rows.map((r) => ({
                    ...r,
                    is_disambiguation: Boolean(r.is_disambiguation || r.entity_kind === "disambiguation"),
                    categories: JSON.parse(r.categories_json || "[]"),
                })),
            });
        }
        // --- Disambiguation ---
        if (path === "/api/v1/disambiguation" && method === "GET") {
            return json({ pages: listDisambiguationPages(db) });
        }
        const disambigMatch = path.match(/^\/api\/v1\/disambiguation\/(.+)$/);
        if (disambigMatch && method === "GET") {
            const term = decodeURIComponent(disambigMatch[1]);
            return json(resolveDisambiguationTerm(db, term));
        }
        // --- Pages ---
        if (path === "/api/v1/pages" && method === "GET") {
            const rows = db
                .prepare(`SELECT p.slug, p.title, p.summary, p.categories_json, p.updated_at, p.is_hidden, gn.node_key, gn.entity_kind, gn.entry_point_tier
           FROM pages p LEFT JOIN graph_nodes gn ON gn.page_id = p.id
           WHERE p.is_deleted = 0
             AND (? = 1 OR COALESCE(p.is_hidden, 0) = 0)
           ORDER BY p.title ASC`)
                .all(viewerCanManageHidden(auth.role) ? 1 : 0);
            return json({
                pages: rows.map((r) => ({
                    ...r,
                    is_hidden: pageIsHidden(r),
                    categories: JSON.parse(r.categories_json || "[]"),
                })),
            });
        }
        const pageHistoryMatch = path.match(/^\/api\/v1\/pages\/([^/]+)\/history$/);
        if (pageHistoryMatch && method === "GET") {
            const slug = decodeURIComponent(pageHistoryMatch[1]);
            const page = db.prepare("SELECT id FROM pages WHERE slug = ? AND is_deleted = 0").get(slug);
            if (!page)
                return json({ revisions: [] });
            const revisions = db
                .prepare("SELECT id, summary, author_name, source_kind, agent_harness, agent_model, size_bytes, size_delta, created_at FROM revisions WHERE page_id = ? ORDER BY id DESC LIMIT 50")
                .all(page.id);
            return json({ revisions });
        }
        const pageMoveMatch = path.match(/^\/api\/v1\/pages\/([^/]+)\/move$/);
        if (pageMoveMatch && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const fromSlug = decodeURIComponent(pageMoveMatch[1]);
            const body = (await req.json().catch(() => ({})));
            const toSlug = slugifyTitle(body.to || "");
            if (!toSlug || toSlug === fromSlug)
                return json({ error: "Provide a valid destination slug." }, 400);
            const page = db.prepare("SELECT * FROM pages WHERE slug = ? AND is_deleted = 0").get(fromSlug);
            if (!page)
                return json({ error: "Page not found." }, 404);
            const title = toSlug.replace(/_/g, " ");
            const uuid = fed.ensurePageIdentity(page.id, fromSlug).pageUuid;
            fed.recordPreviousSlug(page.id, fromSlug);
            db.prepare("UPDATE pages SET slug = ?, title = ?, full_title = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(toSlug, title, title, page.id);
            db.prepare("UPDATE pages_fts SET slug = ?, title = ? WHERE slug = ?").run(toSlug, title, fromSlug);
            const change = fed.recordChangeEvent({
                eventType: "page.renamed",
                entityUuid: uuid,
                slug: toSlug,
                oldSlug: fromSlug,
                title,
                summary: body.summary || `Renamed from ${fromSlug} to ${toSlug}`,
            });
            await fed.dispatchWebhooksForEvent(change, overrideOpts?.fetchImpl ?? defaults?.fetchImpl);
            return json({ ok: true, uuid, from: fromSlug, to: toSlug, change });
        }
        const pageMatch = path.match(/^\/api\/v1\/pages\/([^/]+)$/);
        if (pageMatch) {
            const slug = decodeURIComponent(pageMatch[1]);
            if (method === "GET") {
                const page = db.prepare("SELECT * FROM pages WHERE slug = ? AND is_deleted = 0").get(slug);
                if (!page)
                    return json({ error: "Article not found." }, 404);
                const latestRev = db
                    .prepare("SELECT * FROM revisions WHERE id = ?")
                    .get(page.latest_rev_id);
                const raw = latestRev?.raw_content || "";
                const transformed = (defaults?.extensions ?? []).reduce((acc, ext) => (ext.transformMarkup ? ext.transformMarkup(acc) : acc), raw);
                const knownRows = db.prepare("SELECT slug FROM pages WHERE is_deleted = 0").all();
                const knownSlugs = new Set(knownRows.map((r) => r.slug));
                const rendered = renderWikiMarkup(transformed, {
                    contentModel: page.content_model,
                    knownSlugs,
                    resolveRemote: (prefix, target) => {
                        const r = fed.resolveRemoteTarget(prefix, target);
                        return r.found && r.remoteUrl ? { remoteUrl: r.remoteUrl, remoteTitle: r.remoteTitle, drifted: r.drifted } : null;
                    },
                });
                const node = graph.getNodeByPageId(page.id);
                const claims = node
                    ? graph.listClaims({ nodeId: node.id, pageId: page.id })
                    : [];
                const uuid = fed.ensurePageIdentity(page.id, page.slug).pageUuid;
                const metadata = extractPageMetadataFromRow(page);
                const categories = JSON.parse(page.categories_json || "[]");
                const isDisambig = isPageDisambiguation(page, node, categories);
                const disambigEntries = isDisambig ? getDisambiguationEntriesForPage(db, Number(page.id), raw) : [];
                return json({
                    page: {
                        ...page,
                        uuid,
                        is_disambiguation: isDisambig,
                        is_hidden: pageIsHidden(page),
                        categories,
                        raw_content: raw,
                        rendered_html: rendered.html,
                        toc: rendered.toc,
                        metadata,
                    },
                    metadata,
                    latestAuthor: latestRev
                        ? {
                            name: latestRev.author_name,
                            harness: latestRev.agent_harness || "",
                            model: latestRev.agent_model || "",
                            sourceKind: latestRev.source_kind || "human",
                        }
                        : null,
                    node,
                    ego: node ? graph.getEgoGraph(node.node_key) : null,
                    claims,
                    disambiguation: isDisambig
                        ? {
                            term: stripDisambiguationSuffix(String(page.title)),
                            entries: disambigEntries,
                            groupedByKind: groupEntriesByKind(disambigEntries),
                        }
                        : null,
                    disambiguatedBy: !isDisambig ? getDisambiguatedByForPage(db, Number(page.id), String(page.slug)) : [],
                }, 200, pageIsHidden(page) ? { "X-Robots-Tag": "noindex, nofollow" } : undefined);
            }
            if (method === "PUT") {
                if (auth.role !== "admin" && auth.role !== "editor") {
                    return json({ error: "Sign in required to edit articles." }, 403);
                }
                const body = (await req.json().catch(() => ({})));
                const enabledFormats = effectiveConfig.enabledFormats?.length ? effectiveConfig.enabledFormats : ["markdown"];
                const requestedFormat = String(body.contentModel || enabledFormats[0] || "markdown").trim().toLowerCase();
                if (!enabledFormats.includes(requestedFormat)) {
                    return json({ error: `Document format "${requestedFormat}" is disabled on this wiki.` }, 400);
                }
                const content = String(body.content ?? "");
                const title = (body.title || slug.replace(/_/g, " ")).trim();
                const existing = db.prepare("SELECT * FROM pages WHERE slug = ?").get(slug);
                const rendered = renderWikiMarkup(content, { contentModel: requestedFormat });
                const existingMeta = extractPageMetadataFromRow(existing);
                const markupMeta = rendered.metadata || {};
                const inMeta = body.metadata;
                const pickStr = (exp, mk, ex) => exp !== undefined ? exp.trim() : mk && mk.trim() ? mk.trim() : (ex || "").trim();
                const mergedDescription = pickStr(inMeta?.description, markupMeta.description, existingMeta.description);
                const mergedAudience = pickStr(inMeta?.audience, markupMeta.audience, existingMeta.audience);
                const mergedUsageContext = pickStr(inMeta?.usageContext, markupMeta.usageContext, existingMeta.usageContext);
                const mergedStatus = pickStr(inMeta?.status, markupMeta.status, existingMeta.status);
                const mergedDiataxis = pickStr(inMeta?.diataxis, markupMeta.diataxis, existingMeta.diataxis);
                const mergedDocType = pickStr(inMeta?.docType, markupMeta.docType, existingMeta.docType);
                const mergedCanonicalUrl = pickStr(inMeta?.canonicalDocsUrl, markupMeta.canonicalDocsUrl, existingMeta.canonicalDocsUrl);
                const mergedKeywords = inMeta?.keywords !== undefined
                    ? parseKeywords(inMeta.keywords)
                    : markupMeta.keywords && markupMeta.keywords.length > 0
                        ? parseKeywords(markupMeta.keywords)
                        : existingMeta.keywords || [];
                const resolvedHarness = (body.harness ?? markupMeta.lastAuthor?.harness ?? "").trim();
                const resolvedModel = (body.model ?? markupMeta.lastAuthor?.model ?? "").trim();
                const nowIso = new Date().toISOString();
                const existingOrigAuthor = String(existing?.orig_author_json || "").trim();
                const origAuthorJson = existingOrigAuthor
                    ? existingOrigAuthor
                    : serializeAuthorCredit(inMeta?.origAuthor ??
                        markupMeta.origAuthor ?? {
                        name: auth.username,
                        ...(resolvedHarness ? { harness: resolvedHarness } : {}),
                        ...(resolvedModel ? { model: resolvedModel } : {}),
                    });
                const existingOrigCreated = String(existing?.orig_created_at || "").trim();
                const origCreatedAt = existingOrigCreated
                    ? existingOrigCreated
                    : (inMeta?.origCreatedAt || markupMeta.origCreatedAt || existing?.created_at || nowIso).trim();
                const mergedCategories = rendered.categories && rendered.categories.length > 0
                    ? rendered.categories
                    : existing
                        ? (() => { try {
                            return JSON.parse(existing.categories_json || "[]");
                        }
                        catch {
                            return [];
                        } })()
                        : [];
                const ftsCats = [...mergedCategories, ...mergedKeywords].join(" ");
                const nextIsDisambig = body.isDisambiguation !== undefined
                    ? Boolean(body.isDisambiguation)
                    : Boolean(rendered.isDisambiguation ||
                        /_\(disambiguation\)$/i.test(slug) ||
                        /\(disambiguation\)$/i.test(title) ||
                        mergedCategories.some((c) => c.trim().toLowerCase() === "disambiguation") ||
                        Number(existing?.is_disambiguation) === 1);
                const nextIsHidden = body.isHidden !== undefined ? Boolean(body.isHidden) : Number(existing?.is_hidden) === 1;
                const newBytes = Buffer.byteLength(content);
                const prevBytes = existing?.latest_rev_id
                    ? Number(db.prepare("SELECT size_bytes FROM revisions WHERE id = ?").get(existing.latest_rev_id)?.size_bytes || 0)
                    : 0;
                const sizeDelta = newBytes - prevBytes;
                if (existing) {
                    const revRes = db
                        .prepare("INSERT INTO revisions (page_id, parent_rev_id, content_model, raw_content, summary, author_name, author_id, agent_harness, agent_model, size_bytes, size_delta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                        .run(existing.id, existing.latest_rev_id, requestedFormat, content, body.summary || "Updated", auth.username, auth.id, resolvedHarness, resolvedModel, newBytes, sizeDelta);
                    db.prepare(`UPDATE pages SET title = ?, full_title = ?, content_model = ?, is_disambiguation = ?, is_hidden = ?, latest_rev_id = ?, rendered_html = ?, rendered_toc_json = ?, plain_text = ?, categories_json = ?,
             description = ?, audience = ?, usage_context = ?, status = ?, diataxis = ?, doc_type = ?, keywords_json = ?, orig_author_json = ?, orig_created_at = ?, canonical_docs_url = ?,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`).run(title, title, requestedFormat, nextIsDisambig ? 1 : 0, nextIsHidden ? 1 : 0, revRes.lastInsertRowid, rendered.html, JSON.stringify(rendered.toc), rendered.plainText, JSON.stringify(mergedCategories), mergedDescription, mergedAudience, mergedUsageContext, mergedStatus, mergedDiataxis, mergedDocType, JSON.stringify(mergedKeywords), origAuthorJson, origCreatedAt, mergedCanonicalUrl, existing.id);
                    db.prepare("DELETE FROM pages_fts WHERE slug = ?").run(slug);
                    db.prepare("INSERT INTO pages_fts (slug, title, categories, body) VALUES (?, ?, ?, ?)").run(slug, title, ftsCats, rendered.plainText);
                    const uuid = fed.ensurePageIdentity(existing.id, slug).pageUuid;
                    fed.recordChangeEvent({ eventType: "page.updated", entityUuid: uuid, slug, title, summary: body.summary || "Updated" });
                    const updatedRow = db.prepare("SELECT * FROM pages WHERE id = ?").get(existing.id);
                    return json({
                        ok: true,
                        slug,
                        uuid,
                        contentModel: requestedFormat,
                        isDisambiguation: nextIsDisambig,
                        isHidden: nextIsHidden,
                        metadata: extractPageMetadataFromRow(updatedRow),
                    });
                }
                const ins = db
                    .prepare(`INSERT INTO pages (title, full_title, slug, content_model, is_disambiguation, is_hidden, rendered_html, rendered_toc_json, plain_text, categories_json, summary,
             description, audience, usage_context, status, diataxis, doc_type, keywords_json, orig_author_json, orig_created_at, canonical_docs_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
                    .run(title, title, slug, requestedFormat, nextIsDisambig ? 1 : 0, nextIsHidden ? 1 : 0, rendered.html, JSON.stringify(rendered.toc), rendered.plainText, JSON.stringify(mergedCategories), body.summary || "", mergedDescription, mergedAudience, mergedUsageContext, mergedStatus, mergedDiataxis, mergedDocType, JSON.stringify(mergedKeywords), origAuthorJson, origCreatedAt, mergedCanonicalUrl);
                const rev = db
                    .prepare("INSERT INTO revisions (page_id, content_model, raw_content, summary, author_name, author_id, agent_harness, agent_model, size_bytes, size_delta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                    .run(ins.lastInsertRowid, requestedFormat, content, body.summary || "Initial revision", auth.username, auth.id, resolvedHarness, resolvedModel, newBytes, newBytes);
                db.prepare("UPDATE pages SET latest_rev_id = ? WHERE id = ?").run(rev.lastInsertRowid, ins.lastInsertRowid);
                db.prepare("INSERT INTO pages_fts (slug, title, categories, body) VALUES (?, ?, ?, ?)").run(slug, title, ftsCats, rendered.plainText);
                const uuid = fed.ensurePageIdentity(Number(ins.lastInsertRowid), slug).pageUuid;
                fed.recordChangeEvent({ eventType: "page.created", entityUuid: uuid, slug, title, summary: "Created" });
                const createdRow = db.prepare("SELECT * FROM pages WHERE id = ?").get(ins.lastInsertRowid);
                return json({
                    ok: true,
                    slug,
                    uuid,
                    contentModel: requestedFormat,
                    isDisambiguation: nextIsDisambig,
                    isHidden: nextIsHidden,
                    metadata: extractPageMetadataFromRow(createdRow),
                }, 201);
            }
        }
        // --- Graph ---
        if (path === "/api/v1/graph/slices" && method === "GET") {
            return json({ slices: graph.listSlices() }, 200, {
                "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
            });
        }
        if (path === "/api/v1/graph/slices" && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const body = (await req.json().catch(() => ({})));
            if (!body.slug || !body.name || !Array.isArray(body.edgeTypes) || !Array.isArray(body.rootKinds)) {
                return json({ error: "slug, name, edgeTypes[], and rootKinds[] are required." }, 400);
            }
            try {
                const slice = graph.upsertSlice({
                    slug: String(body.slug),
                    name: String(body.name),
                    description: body.description ? String(body.description) : "",
                    edgeTypes: body.edgeTypes.map(String),
                    rootKinds: body.rootKinds.map(String),
                    includeContextual: Boolean(body.includeContextual),
                    sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
                });
                return json({ slice }, 201);
            }
            catch (err) {
                return json({ error: err instanceof Error ? err.message : String(err) }, 400);
            }
        }
        const sliceDelMatch = path.match(/^\/api\/v1\/graph\/slices\/([^/]+)$/);
        if (sliceDelMatch && method === "DELETE") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const ok = graph.deleteSlice(decodeURIComponent(sliceDelMatch[1]));
            return ok ? json({ ok: true }) : json({ error: "Slice not found." }, 404);
        }
        const sliceMatch = path.match(/^\/api\/v1\/graph\/slice\/([^/]+)$/);
        if (sliceMatch && method === "GET") {
            const result = graph.getSliceTree(decodeURIComponent(sliceMatch[1]));
            if (!result)
                return json({ error: "Slice not found." }, 404);
            return json(result);
        }
        const egoMatch = path.match(/^\/api\/v1\/graph\/ego\/(.+)$/);
        if (egoMatch && method === "GET") {
            const result = graph.getEgoGraph(decodeURIComponent(egoMatch[1]));
            if (!result)
                return json({ error: "Node not found." }, 404);
            return json(result);
        }
        if (path === "/api/v1/graph/nodes" && method === "GET") {
            return json({ nodes: graph.listNodes() }, 200, {
                "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
            });
        }
        // --- Provenance ---
        if (path === "/api/v1/provenance/claims" && method === "GET") {
            const nodeKey = url.searchParams.get("nodeKey");
            if (nodeKey) {
                const node = graph.getNodeByKey(nodeKey);
                if (!node)
                    return json({ claims: [] });
                return json({ claims: graph.listClaims({ nodeId: node.id }) });
            }
            return json({ claims: graph.listClaims({ limit: 50 }) });
        }
        if (path === "/api/v1/provenance/claims" && method === "POST") {
            if (auth.role !== "admin" && auth.role !== "editor") {
                return json({ error: "Sign in required to record version notes." }, 403);
            }
            const body = (await req.json().catch(() => ({})));
            const claimSummary = String(body.claimSummary || "").trim();
            const scopeKey = String(body.scopeKey || "").trim();
            if (!claimSummary || !scopeKey) {
                return json({ error: "claimSummary and scopeKey are required." }, 400);
            }
            const claim = graph.addClaim({
                pageId: body.pageId != null ? Number(body.pageId) : null,
                nodeId: body.nodeId != null ? Number(body.nodeId) : null,
                claimSummary,
                scopeKey,
                scopeLabel: String(body.scopeLabel || scopeKey).trim(),
                verificationStatus: String(body.verificationStatus || "observed").trim(),
                reproducibleSnippet: String(body.reproducibleSnippet || "").trim(),
                sourceUrl: String(body.sourceUrl || "").trim(),
                authorName: auth.username,
                authorTier: auth.role === "admin" ? "maintainer" : "community",
            });
            return json({ ok: true, claim }, 201);
        }
        if (path === "/api/v1/provenance/badges" && method === "GET") {
            return json({ badges: graph.listBadges() });
        }
        // --- Federation v1.1 ---
        const baseOrigin = pubUrl.replace(/\/$/, "");
        const hiddenSlugs = new Set(db.prepare("SELECT slug FROM pages WHERE COALESCE(is_hidden, 0) = 1").all().map((row) => row.slug));
        const toFeedItems = (events) => events.filter((ev) => !ev.slug || !hiddenSlugs.has(String(ev.slug))).map((ev) => ({
            id: `urn:graphwiki:event:${ev.cursor ?? ev.id}`,
            title: `${ev.event_type}: ${ev.title || ev.slug || ev.entity_uuid || "update"}`,
            link: ev.slug ? `${baseOrigin}/wiki/${encodeURIComponent(ev.slug)}` : baseOrigin,
            summary: ev.summary || ev.event_type,
            updatedAt: ev.created_at,
            category: ev.event_type,
        }));
        if (path === "/api/v1/federation/uuid-map" && method === "GET") {
            const data = fed.buildUuidMap(baseOrigin, siteName);
            const etag = `"${data.etag}"`;
            if (req.headers.get("if-none-match") === etag)
                return new Response(null, { status: 304, headers: { ETag: etag } });
            return json(data, 200, { ETag: etag });
        }
        if (path === "/api/v1/federation/uuid-map/changes" && method === "GET") {
            const since = Number(url.searchParams.get("since") || 0);
            const changes = fed.listChangeEvents({ since }).filter((ev) => !ev.slug || !hiddenSlugs.has(String(ev.slug)));
            return json({ changes, latestCursor: fed.getLatestCursor() });
        }
        if (path === "/feeds/uuid-map.atom" && method === "GET") {
            const xml = renderAtomFeed({
                id: `${baseOrigin}/feeds/uuid-map.atom`,
                title: `${siteName} — UUID Map & Core Model Changes`,
                subtitle: "Rename-safe page UUIDs and core model changes",
                selfUrl: `${baseOrigin}/feeds/uuid-map.atom`,
                alternateUrl: baseOrigin,
                items: toFeedItems(fed.listChangeEvents({ limit: 50 })),
            });
            return new Response(xml, { status: 200, headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
        }
        if (path === "/feeds/changes.rss" && method === "GET") {
            const xml = renderRssFeed({
                title: `${siteName} — Recent Changes`,
                description: "Recent changes and federation events",
                link: baseOrigin,
                selfUrl: `${baseOrigin}/feeds/changes.rss`,
                items: toFeedItems(fed.listChangeEvents({ limit: 50 })),
            });
            return new Response(xml, { status: 200, headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
        }
        const pageFeedMatch = path.match(/^\/feeds\/page\/([^/]+)\.atom$/);
        if (pageFeedMatch && method === "GET") {
            const id = decodeURIComponent(pageFeedMatch[1]);
            const xml = renderAtomFeed({
                id: `${baseOrigin}/feeds/page/${encodeURIComponent(id)}.atom`,
                title: `${siteName} — Page ${id}`,
                subtitle: "Per-page change feed",
                selfUrl: `${baseOrigin}/feeds/page/${encodeURIComponent(id)}.atom`,
                alternateUrl: `${baseOrigin}/wiki/${encodeURIComponent(id)}`,
                items: toFeedItems(fed.listChangeEvents({ entityUuid: id, limit: 30 })),
            });
            return new Response(xml, { status: 200, headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
        }
        if (path === "/api/v1/federation/subscribers/notify" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            if (!body.baseUrl)
                return json({ error: "baseUrl is required." }, 400);
            try {
                const result = await fed.receiveSubscriberNotification({
                    baseUrl: String(body.baseUrl),
                    displayName: body.displayName ? String(body.displayName) : undefined,
                    prefix: body.prefix !== undefined ? String(body.prefix) : undefined,
                    descriptorUrl: body.descriptorUrl ? String(body.descriptorUrl) : undefined,
                    action: body.action === "unsubscribe" ? "unsubscribe" : "subscribe",
                    reviewUrlBase: `${baseOrigin}/federation`,
                });
                return json({ ok: true, ...result }, result.action === "unsubscribed" ? 200 : 201);
            }
            catch (err) {
                return json({ error: err instanceof Error ? err.message : String(err) }, 400);
            }
        }
        if (path === "/api/v1/federation/subscribers" && method === "GET") {
            return json(fed.getSubscriptionBuckets(), 200, {
                "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
            });
        }
        if (path === "/api/v1/federation/subscriptions" && method === "GET") {
            const footerOnly = url.searchParams.get("footer") === "1";
            return json({ subscriptions: fed.listSubscriptions(footerOnly) }, 200, {
                "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
            });
        }
        if (path === "/api/v1/federation/subscriptions" && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const body = (await req.json().catch(() => ({})));
            const localPrefix = String(body.localPrefix || siteName)
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9_-]/g, "")
                .slice(0, 24);
            const result = await fed.createOneWaySubscription({
                baseUrl: String(body.baseUrl || ""),
                prefix: String(body.prefix || ""),
                displayName: String(body.displayName || body.prefix || ""),
                showInFooter: Boolean(body.showInFooter),
                registerWebhook: Boolean(body.registerWebhook),
                localPublicUrl: baseOrigin,
                localSiteName: siteName,
                localPrefix,
                fetchImpl: overrideOpts?.fetchImpl ?? defaults?.fetchImpl,
            });
            return json(result, 201);
        }
        const subSyncMatch = path.match(/^\/api\/v1\/federation\/subscriptions\/([^/]+)\/sync$/);
        if (subSyncMatch && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            try {
                return json(await fed.syncSubscription(decodeURIComponent(subSyncMatch[1]), overrideOpts?.fetchImpl ?? defaults?.fetchImpl));
            }
            catch (err) {
                return json({ error: err instanceof Error ? err.message : String(err) }, 400);
            }
        }
        const subDelMatch = path.match(/^\/api\/v1\/federation\/subscriptions\/([^/]+)$/);
        if (subDelMatch && method === "DELETE") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const ok = await fed.deleteSubscriptionAndNotify(decodeURIComponent(subDelMatch[1]), {
                localPublicUrl: baseOrigin,
                fetchImpl: overrideOpts?.fetchImpl ?? defaults?.fetchImpl,
            });
            return ok ? json({ ok: true }) : json({ error: "Subscription not found." }, 404);
        }
        if (path === "/api/v1/federation/resolve" && method === "GET") {
            const prefix = url.searchParams.get("prefix") || "";
            const target = url.searchParams.get("target") || "";
            return json(fed.resolveRemoteTarget(prefix, target));
        }
        if (path === "/api/v1/federation/peers" && method === "GET") {
            const buckets = fed.getSubscriptionBuckets();
            return json({
                coreModelVersion: fed.getCoreModelVersion(),
                capabilityMatrix: { permissionless: PERMISSIONLESS_CAPABILITIES, approvalRequired: APPROVAL_CAPABILITIES },
                peers: fed.listPeers(),
                subscriptions: fed.listSubscriptions(false),
                friends: buckets.friends,
                subscribedTo: buckets.subscribedTo,
                subscribers: buckets.subscribers,
            });
        }
        if (path === "/api/v1/federation/handshakes" && method === "GET") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            return json({ handshakes: fed.listHandshakes() });
        }
        if (path === "/api/v1/federation/handshake/request" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            const hs = await fed.receiveInbound(body);
            return json({ ok: true, handshake: hs }, 202);
        }
        const approveMatch = path.match(/^\/api\/v1\/federation\/handshake\/([^/]+)\/approve$/);
        if (approveMatch && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const body = (await req.json().catch(() => ({})));
            const out = await fed.approveHandshake({
                id: decodeURIComponent(approveMatch[1]),
                adminUser: auth.username,
                localPublicUrl: baseOrigin,
                localSiteName: siteName,
                grantedScopes: Array.isArray(body.grantedScopes) ? body.grantedScopes : undefined,
                skipCallback: Boolean(body.skipCallback),
                fetchImpl: overrideOpts?.fetchImpl ?? defaults?.fetchImpl,
            });
            return json({ ok: true, ...out });
        }
        // --- Admin Notifications ---
        if (path === "/api/v1/admin/notifications" && method === "GET") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            return json({ notifications: notifier.list(), unreadCount: notifier.countUnread(), tiers: notifier.configuredTiers() });
        }
        if (path === "/api/v1/admin/notifications/test" && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const res = await notifier.notify({
                kind: "system.test",
                title: "Test notification",
                body: `Notification pipeline test from ${siteName}.`,
            });
            return json({ ok: true, result: res });
        }
        // --- Auth ---
        if (path === "/api/v1/auth/me" && method === "GET") {
            const count = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
            return json({
                user: auth.via === "none" ? null : auth,
                hasUsers: count > 0,
                demoMode: instanceConfig.demoMode,
                isDemoAdmin,
                demoHandle: demoSession?.handle ?? null,
            });
        }
        if (path === "/api/v1/auth/register" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            const u = (body.username || "").trim();
            const e = (body.email || "").trim().toLowerCase();
            const p = String(body.password || "");
            if (!u || !e || p.length < 8)
                return json({ error: "Username, valid email, and 8+ character password required." }, 400);
            const existingCount = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
            const role = existingCount === 0 ? "admin" : "editor";
            try {
                const ins = db
                    .prepare("INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)")
                    .run(u, e, hashPassword(p), role);
                const token = createSession(db, Number(ins.lastInsertRowid));
                return json({ user: { id: Number(ins.lastInsertRowid), username: u, email: e, role } }, 201, {
                    "Set-Cookie": buildSessionCookie(token, isHttps),
                });
            }
            catch {
                return json({ error: "Username or email already exists." }, 409);
            }
        }
        if (path === "/api/v1/auth/login" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            const id = (body.username || "").trim();
            const row = db.prepare("SELECT * FROM users WHERE username = ? OR email = ?").get(id, id.toLowerCase());
            if (!row || !verifyPassword(String(body.password || ""), row.password_hash)) {
                return json({ error: "Invalid credentials." }, 401);
            }
            const token = createSession(db, row.id);
            return json({ user: { id: row.id, username: row.username, email: row.email, role: row.role } }, 200, { "Set-Cookie": buildSessionCookie(token, isHttps) });
        }
        if (path === "/api/v1/auth/logout" && method === "POST") {
            return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(isHttps) });
        }
        if (path === "/api/v1/auth/reset/request" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            const id = (body.identifier || "").trim();
            const { token: tok } = createPasswordResetToken(db, id);
            if (!tok)
                return json({ message: "If an account matches, a reset token has been generated." });
            return json({ message: "Single-use reset token generated.", devResetToken: process.env.NODE_ENV === "production" ? undefined : tok });
        }
        if (path === "/api/v1/auth/reset/confirm" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            if (!body.token || String(body.newPassword || "").length < 8) {
                return json({ error: "Token and 8+ character new password required." }, 400);
            }
            const ok = consumePasswordResetToken(db, body.token, String(body.newPassword));
            return ok ? json({ ok: true }) : json({ error: "Invalid or expired reset token." }, 400);
        }
        // --- OAuth / OIDC (Atomic Signup: requires username + local password before creating user) ---
        if (path === "/api/v1/auth/oauth/providers" && method === "GET") {
            return json({ providers: getPublicOAuthProviders() });
        }
        const oauthStartMatch = path.match(/^\/api\/v1\/auth\/oauth\/([^/]+)\/start$/);
        if (oauthStartMatch && method === "GET") {
            const provider = findOAuthProvider(decodeURIComponent(oauthStartMatch[1]));
            if (!provider)
                return json({ error: "OAuth provider is not configured." }, 404);
            const redirectUri = `${baseOrigin}/api/v1/auth/oauth/${encodeURIComponent(provider.id)}/callback`;
            try {
                const { authUrl, cookiePayload } = await beginOAuthAuthorization(provider, {
                    redirectUri,
                    fetchImpl: overrideOpts?.fetchImpl ?? defaults?.fetchImpl,
                });
                const headers = new Headers();
                headers.set("Location", authUrl);
                headers.append("Set-Cookie", buildOAuthStateCookie(cookiePayload, isHttps));
                return new Response(null, { status: 302, headers });
            }
            catch (err) {
                return json({ error: err instanceof Error ? err.message : "Failed to start OAuth flow." }, 502);
            }
        }
        const oauthCallbackMatch = path.match(/^\/api\/v1\/auth\/oauth\/([^/]+)\/callback$/);
        if (oauthCallbackMatch && method === "GET") {
            const providerId = decodeURIComponent(oauthCallbackMatch[1]);
            const provider = findOAuthProvider(providerId);
            if (!provider)
                return json({ error: "OAuth provider is not configured." }, 404);
            const savedState = readOAuthStateCookie(req);
            const stateParam = url.searchParams.get("state") || "";
            const code = url.searchParams.get("code") || "";
            const errParam = url.searchParams.get("error");
            const wantsJson = (req.headers.get("accept") || "").includes("application/json");
            if (errParam) {
                return json({ error: `OAuth provider returned error: ${errParam}` }, 400, {
                    "Set-Cookie": clearOAuthStateCookie(isHttps),
                });
            }
            if (!savedState || savedState.provider !== provider.id || !stateParam || savedState.state !== stateParam) {
                return json({ error: "Invalid or expired OAuth state cookie." }, 400, {
                    "Set-Cookie": clearOAuthStateCookie(isHttps),
                });
            }
            const redirectUri = `${baseOrigin}/api/v1/auth/oauth/${encodeURIComponent(provider.id)}/callback`;
            try {
                const profile = await exchangeOAuthCallback(provider, {
                    code,
                    codeVerifier: savedState.codeVerifier,
                    redirectUri,
                    fetchImpl: overrideOpts?.fetchImpl ?? defaults?.fetchImpl,
                    devProfile: provider.id === "dev"
                        ? {
                            subject: url.searchParams.get("sub") || undefined,
                            email: url.searchParams.get("email") || undefined,
                            displayName: url.searchParams.get("name") || undefined,
                            suggestedUsername: url.searchParams.get("username") || undefined,
                        }
                        : undefined,
                });
                const outcome = handleOAuthIdentity(db, profile);
                const headers = new Headers();
                headers.append("Set-Cookie", clearOAuthStateCookie(isHttps));
                if (outcome.status === "logged_in") {
                    headers.append("Set-Cookie", buildSessionCookie(outcome.sessionToken, isHttps));
                    if (wantsJson) {
                        headers.set("Content-Type", "application/json; charset=utf-8");
                        return new Response(JSON.stringify({ ok: true, status: "logged_in", user: outcome.user, provider: outcome.provider }), {
                            status: 200,
                            headers,
                        });
                    }
                    headers.set("Location", "/");
                    return new Response(null, { status: 302, headers });
                }
                if (wantsJson) {
                    headers.set("Content-Type", "application/json; charset=utf-8");
                    return new Response(JSON.stringify({ ok: true, ...outcome }), { status: 202, headers });
                }
                headers.set("Location", `/?oauth_signup=${encodeURIComponent(outcome.pendingToken)}`);
                return new Response(null, { status: 302, headers });
            }
            catch (err) {
                const status = err instanceof OAuthSignupError ? err.status : 502;
                return json({ error: err instanceof Error ? err.message : "OAuth callback failed." }, status, {
                    "Set-Cookie": clearOAuthStateCookie(isHttps),
                });
            }
        }
        if (path === "/api/v1/auth/oauth/pending" && method === "GET") {
            const token = url.searchParams.get("token") || "";
            const pending = getPendingOAuthSignup(db, token);
            if (!pending)
                return json({ error: "OAuth signup link expired or not found." }, 404);
            return json({ ok: true, pending });
        }
        if (path === "/api/v1/auth/oauth/complete" && method === "POST") {
            const body = (await req.json().catch(() => ({})));
            try {
                const done = completeOAuthSignup(db, {
                    token: String(body.token || ""),
                    username: String(body.username || ""),
                    email: body.email ? String(body.email) : undefined,
                    password: String(body.password || ""),
                });
                return json({ ok: true, user: done.user, provider: done.provider }, 201, { "Set-Cookie": buildSessionCookie(done.sessionToken, isHttps) });
            }
            catch (err) {
                const status = err instanceof OAuthSignupError ? err.status : 500;
                return json({ error: err instanceof Error ? err.message : "Failed to complete OAuth signup." }, status);
            }
        }
        // --- Backups (VCS, AWS EC2, Google Drive, Dropbox, Box.com) ---
        if (path === "/api/v1/backups/providers" && method === "GET") {
            return json({ providers: backups.listProviders() }, 200, {
                "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
            });
        }
        if (path === "/api/v1/backups/targets" && method === "GET") {
            const canView = auth.role === "admin" || (instanceConfig.demoMode && Boolean(demoSession));
            if (!canView)
                return json({ error: "Admin or Demo Admin session required." }, 403);
            return json({
                providers: backups.listProviders(),
                targets: auth.role === "admin" ? backups.listTargets() : [],
            });
        }
        if (path === "/api/v1/backups/targets" && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const body = (await req.json().catch(() => ({})));
            try {
                const target = backups.upsertTarget({
                    slug: body.slug ? String(body.slug) : undefined,
                    provider: String(body.provider || ""),
                    vcsEngine: body.vcsEngine ? String(body.vcsEngine) : undefined,
                    label: body.label ? String(body.label) : undefined,
                    enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
                    schedule: body.schedule ? String(body.schedule) : undefined,
                    config: body.config && typeof body.config === "object" ? body.config : {},
                    credentialEnvVar: body.credentialEnvVar !== undefined ? String(body.credentialEnvVar) : undefined,
                });
                return json({ ok: true, target }, 201);
            }
            catch (err) {
                return json({ error: err instanceof Error ? err.message : String(err) }, 400);
            }
        }
        const backupRunMatch = path.match(/^\/api\/v1\/backups\/targets\/([^/]+)\/run$/);
        if (backupRunMatch && method === "POST") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const body = (await req.json().catch(() => ({})));
            try {
                const result = await backups.runTarget(decodeURIComponent(backupRunMatch[1]), {
                    siteName,
                    dryRun: Boolean(body.dryRun),
                    fetchImpl: overrideOpts?.fetchImpl ?? defaults?.fetchImpl,
                });
                return json({ ok: true, ...result });
            }
            catch (err) {
                return json({ error: err instanceof Error ? err.message : String(err) }, 400);
            }
        }
        const backupDelMatch = path.match(/^\/api\/v1\/backups\/targets\/([^/]+)$/);
        if (backupDelMatch && method === "DELETE") {
            if (auth.role !== "admin")
                return json({ error: "Admin sign-in required." }, 403);
            const ok = backups.deleteTarget(decodeURIComponent(backupDelMatch[1]));
            return ok ? json({ ok: true }) : json({ error: "Backup target not found." }, 404);
        }
        if (path === "/api/v1/backups/snapshot" && method === "GET") {
            const canExport = auth.role === "admin" || (instanceConfig.demoMode && Boolean(demoSession));
            if (!canExport)
                return json({ error: "Admin or Demo Admin session required." }, 403);
            return json({ ok: true, snapshot: buildWikiSnapshot(db, siteName) });
        }
        return json({ error: "Not found." }, 404);
    };
}
