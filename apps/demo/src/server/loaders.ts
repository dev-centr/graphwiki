"use server";

import {
  AdminNotifier,
  FederationService,
  GraphRepository,
  getArticleOfTheDay,
  getDisambiguatedByForPage,
  getDisambiguationEntriesForPage,
  groupEntriesByKind,
  isPageDisambiguation,
  listDisambiguationPages,
  renderWikiMarkup,
  resolveDisambiguationTerm,
  stripDisambiguationSuffix,
} from "@dev-centr/graphwiki";
import { getDemoDb } from "./db.ts";

export async function loadOverviewServer() {
  const db = getDemoDb();
  const graph = new GraphRepository(db);
  const articleOfTheDay = getArticleOfTheDay(db);
  const stats = {
    pages: Number((db.prepare("SELECT COUNT(*) AS c FROM pages WHERE is_deleted = 0 AND COALESCE(is_hidden, 0) = 0").get() as any).c),
    nodes: Number((db.prepare("SELECT COUNT(*) AS c FROM graph_nodes").get() as any).c),
    edges: Number((db.prepare("SELECT COUNT(*) AS c FROM graph_edges").get() as any).c),
    claims: Number((db.prepare("SELECT COUNT(*) AS c FROM claim_provenance").get() as any).c),
    peers: Number(
      (db.prepare("SELECT COUNT(*) AS c FROM federated_peers WHERE status IN ('active','approved')").get() as any).c
    ),
    subscriptions: Number((db.prepare("SELECT COUNT(*) AS c FROM federation_subscriptions").get() as any).c),
  };
  const featured = (
    db
      .prepare(
        `SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind
         FROM graph_nodes gn JOIN pages p ON p.id = gn.page_id
         WHERE gn.entry_point_tier >= 1 AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
           AND COALESCE(p.is_disambiguation, 0) = 0 AND gn.entity_kind != 'disambiguation'
         ORDER BY gn.entry_point_tier DESC, p.title ASC LIMIT 12`
      )
      .all() as any[]
  ).map((r) => ({ ...r, categories: JSON.parse(r.categories_json || "[]") }));
  const recentClaims = db
    .prepare(
      `SELECT pc.*, gn.node_key, gn.display_name, p.slug AS page_slug
       FROM claim_provenance pc JOIN graph_nodes gn ON gn.id = pc.node_id
       LEFT JOIN pages p ON p.id = gn.page_id
       WHERE p.id IS NULL OR COALESCE(p.is_hidden, 0) = 0
       ORDER BY pc.id DESC LIMIT 6`
    )
    .all() as any[];

  return {
    stats,
    articleOfTheDay,
    featured,
    recentClaims,
    slices: graph.listSlices(),
  };
}

export async function loadArticleServer(slug: string) {
  const db = getDemoDb();
  const graph = new GraphRepository(db);
  const fed = new FederationService(db, new AdminNotifier(db));
  const page = db.prepare("SELECT * FROM pages WHERE slug = ? AND is_deleted = 0").get(slug) as any;
  if (!page) return null;
  const rev = page.latest_rev_id
    ? (db
        .prepare("SELECT id, raw_content, summary, author_name, created_at FROM revisions WHERE id = ?")
        .get(page.latest_rev_id) as any)
    : null;
  const raw = String(rev?.raw_content ?? "");
  const knownRows = db.prepare("SELECT slug FROM pages WHERE is_deleted = 0").all() as Array<{ slug: string }>;
  const knownSlugs = new Set(knownRows.map((r) => r.slug));
  const rendered = renderWikiMarkup(raw, {
    knownSlugs,
    resolveRemote: (prefix, target) => {
      const r = fed.resolveRemoteTarget(prefix, target);
      return r.found && r.remoteUrl
        ? { remoteUrl: r.remoteUrl, remoteTitle: r.remoteTitle, drifted: r.drifted }
        : null;
    },
  });
  const node = graph.getNodeByPageId(Number(page.id));
  const ego = node ? graph.getEgoGraph(node.node_key) : null;
  const claims = node ? graph.listClaims({ nodeId: node.id, pageId: Number(page.id) }) : [];
  const revisions = db
    .prepare(
      "SELECT id, summary, author_name, source_kind, agent_harness, agent_model, size_bytes, size_delta, created_at FROM revisions WHERE page_id = ? ORDER BY id DESC LIMIT 50"
    )
    .all(page.id) as any[];
  const uuid = fed.ensurePageIdentity(Number(page.id), String(page.slug)).pageUuid;
  const slices = graph.listSlices();
  const defaultSliceSlug = slices[0]?.slug || "overview";
  const categories = JSON.parse(page.categories_json || "[]") as string[];
  const isDisambig = isPageDisambiguation(page, node, categories);
  const disambigEntries = isDisambig ? getDisambiguationEntriesForPage(db, Number(page.id), raw) : [];

  return {
    page: {
      id: Number(page.id),
      uuid,
      slug: String(page.slug),
      title: String(page.title),
      summary: String(page.summary || ""),
      content_model: String(page.content_model || "markdown"),
      is_disambiguation: isDisambig,
      is_hidden: Number(page.is_hidden) === 1,
      rendered_html: rendered.html,
      toc: rendered.toc,
      categories,
      raw_content: raw,
      latest_author: String(rev?.author_name ?? "GraphWiki Seed"),
      updated_at: String(page.updated_at || ""),
    },
    node,
    ego,
    claims,
    revisions,
    slices,
    initialSliceSlug: defaultSliceSlug,
    initialSlice: graph.getSliceTree(defaultSliceSlug),
    disambiguation: isDisambig
      ? {
          term: stripDisambiguationSuffix(String(page.title)),
          entries: disambigEntries,
          groupedByKind: groupEntriesByKind(disambigEntries),
        }
      : null,
    disambiguatedBy: !isDisambig ? getDisambiguatedByForPage(db, Number(page.id), String(page.slug)) : [],
  };
}

export async function loadDisambiguationServer(term?: string) {
  const db = getDemoDb();
  const clean = (term || "").trim();
  if (clean) return resolveDisambiguationTerm(db, clean);
  return { pages: listDisambiguationPages(db) };
}

export async function loadExploreServer(focus = "") {
  const db = getDemoDb();
  const graph = new GraphRepository(db);
  const slices = graph.listSlices();
  const defaultSliceSlug = slices[0]?.slug || "overview";
  const sliceTree = graph.getSliceTree(defaultSliceSlug);
  const nodes = graph.listNodes();
  const defaultFocus = nodes.find((n) => n.entry_point_tier === 1)?.node_key || nodes[0]?.node_key || "";
  const focusKey = focus && nodes.some((n) => n.node_key === focus) ? focus : defaultFocus;
  const ego = focusKey ? graph.getEgoGraph(focusKey) : null;

  return {
    slices,
    sliceSlug: defaultSliceSlug,
    sliceTree,
    nodes,
    focusKey,
    ego,
  };
}

export async function loadFederationServer() {
  const db = getDemoDb();
  const fed = new FederationService(db, new AdminNotifier(db));
  const buckets = fed.getSubscriptionBuckets();
  return {
    protocolVersion: "1.1",
    coreModelVersion: fed.getCoreModelVersion(),
    peers: fed.listPeers(),
    subscriptions: fed.listSubscriptions(false),
    friends: buckets.friends,
    subscribedTo: buckets.subscribedTo,
    subscribers: buckets.subscribers,
    webhookCount: fed.listWebhookSubscribers().length,
  };
}

export async function loadShellServer() {
  const db = getDemoDb();
  const fed = new FederationService(db, new AdminNotifier(db));
  const treePages = (
    db
      .prepare(
        `SELECT p.slug, p.title, p.categories_json
         FROM graph_nodes gn JOIN pages p ON p.id = gn.page_id
         WHERE gn.entry_point_tier >= 1 AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
           AND COALESCE(p.is_disambiguation, 0) = 0 AND gn.entity_kind != 'disambiguation'
         ORDER BY gn.entry_point_tier DESC, p.title ASC LIMIT 12`
      )
      .all() as any[]
  ).map((p) => ({
    slug: String(p.slug),
    title: String(p.title),
    category: (JSON.parse(p.categories_json || "[]") as string[])[0] || "Main",
  }));
  return {
    relatedWikis: fed.listSubscriptions(true),
    treePages,
  };
}
