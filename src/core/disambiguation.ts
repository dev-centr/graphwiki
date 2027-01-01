import type { DatabaseSync } from "node:sqlite";
import { renderWikiMarkup } from "./render.ts";
import { slugifyTitle } from "./schema.ts";

export interface DisambiguationEntry {
  slug: string;
  title: string;
  summary: string;
  entity_kind: string;
  categories: string[];
  node_key: string | null;
  relation_label: string;
  source: "curated" | "link" | "alias" | "search";
}

export interface DisambiguatedByRef {
  slug: string;
  title: string;
  term: string;
}

export interface DisambiguationPageSummary {
  slug: string;
  title: string;
  term: string;
  summary: string;
  entry_count: number;
  targets: Array<{ slug: string; title: string; entity_kind: string }>;
}

export interface DisambiguationResolution {
  term: string;
  normalizedSlug: string;
  isExplicit: boolean;
  page: {
    id: number;
    slug: string;
    title: string;
    summary: string;
    rendered_html: string;
    raw_content: string;
    categories: string[];
  } | null;
  entries: DisambiguationEntry[];
  groupedByKind: Record<string, DisambiguationEntry[]>;
}

const DISAMBIG_SUFFIX_RE = /[\s_]+\(disambiguation\)\s*$/i;

export function stripDisambiguationSuffix(titleOrSlug: string): string {
  return titleOrSlug
    .replace(/_/g, " ")
    .replace(DISAMBIG_SUFFIX_RE, "")
    .trim();
}

function parseJsonArray<T = string>(raw: unknown): T[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function parseAliasesFromMetadata(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];
    const aliases = (parsed as { aliases?: unknown }).aliases;
    return Array.isArray(aliases) ? aliases.filter((a): a is string => typeof a === "string" && a.trim().length > 0) : [];
  } catch {
    return [];
  }
}

function sanitizeFtsQuery(raw: string): string {
  const terms = raw
    .replace(/[^\p{L}\p{N}_\-:]/gu, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
  if (!terms.length) return "";
  return terms.map((t) => `"${t.replace(/"/g, "")}"*`).join(" ");
}

export function isPageDisambiguation(
  page: { slug?: string; title?: string; is_disambiguation?: unknown; categories_json?: string },
  node?: { entity_kind?: string } | null,
  categories?: string[]
): boolean {
  if (Number(page.is_disambiguation) === 1 || page.is_disambiguation === true) return true;
  if (node?.entity_kind === "disambiguation") return true;
  const slug = String(page.slug || "");
  const title = String(page.title || "");
  if (DISAMBIG_SUFFIX_RE.test(slug) || DISAMBIG_SUFFIX_RE.test(title)) return true;
  const cats = categories ?? parseJsonArray<string>(page.categories_json);
  return cats.some((c) => typeof c === "string" && c.trim().toLowerCase() === "disambiguation");
}

export function groupEntriesByKind(entries: DisambiguationEntry[]): Record<string, DisambiguationEntry[]> {
  const grouped: Record<string, DisambiguationEntry[]> = {};
  for (const entry of entries) {
    const kind = (entry.entity_kind || "article").trim().toLowerCase();
    grouped[kind] = grouped[kind] ?? [];
    grouped[kind].push(entry);
  }
  return grouped;
}

export function getDisambiguationEntriesForPage(
  db: DatabaseSync,
  pageId: number,
  rawContent: string
): DisambiguationEntry[] {
  const bySlug = new Map<string, DisambiguationEntry>();
  const selfRow = db.prepare("SELECT slug FROM pages WHERE id = ? LIMIT 1").get(pageId) as { slug: string } | undefined;
  const selfSlug = selfRow?.slug ? String(selfRow.slug).toLowerCase() : "";

  const srcNode = db
    .prepare("SELECT id FROM graph_nodes WHERE page_id = ? LIMIT 1")
    .get(pageId) as { id: number } | undefined;

  if (srcNode) {
    const curatedRows = db
      .prepare(
        `SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind, ge.label AS relation_label
         FROM graph_edges ge
         JOIN graph_nodes gn ON gn.id = ge.to_node_id
         JOIN pages p ON p.id = gn.page_id
         WHERE ge.from_node_id = ? AND ge.edge_type = 'disambiguates' AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
         ORDER BY ge.weight DESC, p.title ASC`
      )
      .all(srcNode.id) as any[];
    for (const r of curatedRows) {
      const slug = String(r.slug);
      if (slug.toLowerCase() === selfSlug) continue;
      bySlug.set(slug.toLowerCase(), {
        slug,
        title: String(r.title),
        summary: String(r.summary || ""),
        entity_kind: String(r.entity_kind || "article"),
        categories: parseJsonArray<string>(r.categories_json),
        node_key: r.node_key ? String(r.node_key) : null,
        relation_label: String(r.relation_label || ""),
        source: "curated",
      });
    }
  }

  const parsed = renderWikiMarkup(rawContent);
  for (const linkedSlug of parsed.internalLinks) {
    const key = linkedSlug.toLowerCase();
    if (!key || key === selfSlug || bySlug.has(key)) continue;
    const row = db
      .prepare(
        `SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind
         FROM pages p
         LEFT JOIN graph_nodes gn ON gn.page_id = p.id
         WHERE LOWER(p.slug) = LOWER(?) AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
         LIMIT 1`
      )
      .get(linkedSlug) as any;
    if (!row) continue;
    bySlug.set(String(row.slug).toLowerCase(), {
      slug: String(row.slug),
      title: String(row.title),
      summary: String(row.summary || ""),
      entity_kind: String(row.entity_kind || "article"),
      categories: parseJsonArray<string>(row.categories_json),
      node_key: row.node_key ? String(row.node_key) : null,
      relation_label: "",
      source: "link",
    });
  }

  return Array.from(bySlug.values());
}

export function getDisambiguatedByForPage(
  db: DatabaseSync,
  pageId: number,
  slug: string
): DisambiguatedByRef[] {
  const refs = new Map<string, DisambiguatedByRef>();

  const targetNode = db
    .prepare("SELECT id FROM graph_nodes WHERE page_id = ? LIMIT 1")
    .get(pageId) as { id: number } | undefined;

  if (targetNode) {
    const edgeRows = db
      .prepare(
        `SELECT p.slug, p.title
         FROM graph_edges ge
         JOIN graph_nodes gn ON gn.id = ge.from_node_id
         JOIN pages p ON p.id = gn.page_id
         WHERE ge.to_node_id = ? AND ge.edge_type = 'disambiguates' AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0 AND p.id != ?
         ORDER BY p.title ASC`
      )
      .all(targetNode.id, pageId) as any[];
    for (const r of edgeRows) {
      const s = String(r.slug);
      const t = String(r.title);
      refs.set(s.toLowerCase(), { slug: s, title: t, term: stripDisambiguationSuffix(t) });
    }
  }

  const disambigRows = db
    .prepare(
      `SELECT p.id, p.slug, p.title, r.raw_content
       FROM pages p
       LEFT JOIN revisions r ON r.id = p.latest_rev_id
       LEFT JOIN graph_nodes gn ON gn.page_id = p.id
       WHERE p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0 AND p.id != ?
         AND (COALESCE(p.is_disambiguation, 0) = 1 OR COALESCE(gn.entity_kind, '') = 'disambiguation')
       ORDER BY p.title ASC`
    )
    .all(pageId) as any[];

  const slugLower = slug.toLowerCase();
  for (const r of disambigRows) {
    const s = String(r.slug);
    if (refs.has(s.toLowerCase())) continue;
    const raw = String(r.raw_content || "");
    if (!raw) continue;
    const links = renderWikiMarkup(raw).internalLinks;
    if (links.some((l) => l.toLowerCase() === slugLower)) {
      const t = String(r.title);
      refs.set(s.toLowerCase(), { slug: s, title: t, term: stripDisambiguationSuffix(t) });
    }
  }

  return Array.from(refs.values());
}

export function listDisambiguationPages(db: DatabaseSync): DisambiguationPageSummary[] {
  const rows = db
    .prepare(
      `SELECT p.id, p.slug, p.title, p.summary, r.raw_content
       FROM pages p
       LEFT JOIN revisions r ON r.id = p.latest_rev_id
       LEFT JOIN graph_nodes gn ON gn.page_id = p.id
       WHERE p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
         AND (
           COALESCE(p.is_disambiguation, 0) = 1
           OR COALESCE(gn.entity_kind, '') = 'disambiguation'
           OR LOWER(p.slug) LIKE '%_(disambiguation)'
           OR LOWER(p.title) LIKE '%(disambiguation)'
         )
       ORDER BY p.title ASC`
    )
    .all() as any[];

  return rows.map((r) => {
    const entries = getDisambiguationEntriesForPage(db, Number(r.id), String(r.raw_content || ""));
    const title = String(r.title);
    return {
      slug: String(r.slug),
      title,
      term: stripDisambiguationSuffix(title),
      summary: String(r.summary || ""),
      entry_count: entries.length,
      targets: entries.slice(0, 6).map((e) => ({
        slug: e.slug,
        title: e.title,
        entity_kind: e.entity_kind,
      })),
    };
  });
}

export function resolveDisambiguationTerm(db: DatabaseSync, rawTerm: string): DisambiguationResolution {
  const cleaned = stripDisambiguationSuffix(rawTerm.replace(/_/g, " ").trim());
  const term = cleaned || rawTerm.trim();
  const normalizedSlug = slugifyTitle(term);

  const bySlug = new Map<string, DisambiguationEntry>();
  const explicitRow = normalizedSlug
    ? (db
        .prepare(
          `SELECT p.id, p.slug, p.title, p.summary, p.content_model, p.categories_json, p.is_disambiguation, r.raw_content, gn.entity_kind
           FROM pages p
           LEFT JOIN revisions r ON r.id = p.latest_rev_id
           LEFT JOIN graph_nodes gn ON gn.page_id = p.id
           WHERE p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
             AND (LOWER(p.slug) = LOWER(?) OR LOWER(p.slug) = LOWER(?))
             AND (
               COALESCE(p.is_disambiguation, 0) = 1
               OR COALESCE(gn.entity_kind, '') = 'disambiguation'
               OR LOWER(p.slug) LIKE '%_(disambiguation)'
               OR LOWER(p.title) LIKE '%(disambiguation)'
             )
           ORDER BY CASE WHEN LOWER(p.slug) = LOWER(?) THEN 0 ELSE 1 END
           LIMIT 1`
        )
        .get(normalizedSlug, `${normalizedSlug}_(disambiguation)`, normalizedSlug) as any)
    : null;

  let pagePayload: DisambiguationResolution["page"] = null;
  let isExplicit = false;

  if (explicitRow) {
    isExplicit = true;
    const rawContent = String(explicitRow.raw_content || "");
    const knownRows = db.prepare("SELECT slug FROM pages WHERE is_deleted = 0").all() as Array<{ slug: string }>;
    const knownSlugs = new Set(knownRows.map((r) => r.slug));
    const rendered = renderWikiMarkup(rawContent, { contentModel: explicitRow.content_model || "markdown", knownSlugs });
    pagePayload = {
      id: Number(explicitRow.id),
      slug: String(explicitRow.slug),
      title: String(explicitRow.title),
      summary: String(explicitRow.summary || ""),
      rendered_html: rendered.html,
      raw_content: rawContent,
      categories: parseJsonArray<string>(explicitRow.categories_json),
    };
    for (const entry of getDisambiguationEntriesForPage(db, pagePayload.id, rawContent)) {
      bySlug.set(entry.slug.toLowerCase(), entry);
    }
  }

  const termLower = term.toLowerCase();
  const explicitSlugLower = pagePayload?.slug.toLowerCase() ?? "";

  if (termLower) {
    // 1. Title substring matches (non-disambiguation pages)
    const likeTerm = `%${termLower}%`;
    const titleRows = db
      .prepare(
        `SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind
         FROM pages p
         LEFT JOIN graph_nodes gn ON gn.page_id = p.id
         WHERE p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
           AND COALESCE(p.is_disambiguation, 0) = 0
           AND COALESCE(gn.entity_kind, '') != 'disambiguation'
           AND (LOWER(p.title) LIKE ? OR LOWER(p.slug) LIKE ?)
         ORDER BY CASE WHEN LOWER(p.title) = ? THEN 0 WHEN LOWER(p.title) LIKE ? THEN 1 ELSE 2 END, p.title ASC
         LIMIT 20`
      )
      .all(likeTerm, `%${normalizedSlug.toLowerCase()}%`, termLower, `${termLower}%`) as any[];

    if (!isExplicit) {
      for (const r of titleRows) {
        const s = String(r.slug);
        const key = s.toLowerCase();
        if (key === explicitSlugLower || bySlug.has(key)) continue;
        bySlug.set(key, {
          slug: s,
          title: String(r.title),
          summary: String(r.summary || ""),
          entity_kind: String(r.entity_kind || "article"),
          categories: parseJsonArray<string>(r.categories_json),
          node_key: r.node_key ? String(r.node_key) : null,
          relation_label: "",
          source: "search",
        });
      }
    }

    // 2. Alias matches from graph_nodes.metadata_json
    const aliasRows = db
      .prepare(
        `SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind, gn.metadata_json
         FROM graph_nodes gn
         JOIN pages p ON p.id = gn.page_id
         WHERE p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
           AND COALESCE(p.is_disambiguation, 0) = 0
           AND COALESCE(gn.entity_kind, '') != 'disambiguation'
           AND gn.metadata_json LIKE '%aliases%'`
      )
      .all() as any[];

    for (const r of aliasRows) {
      const s = String(r.slug);
      const key = s.toLowerCase();
      if (key === explicitSlugLower || bySlug.has(key)) continue;
      const aliases = parseAliasesFromMetadata(r.metadata_json);
      const matchedAlias = aliases.find((a) => a.toLowerCase().includes(termLower));
      if (matchedAlias) {
        bySlug.set(key, {
          slug: s,
          title: String(r.title),
          summary: String(r.summary || ""),
          entity_kind: String(r.entity_kind || "article"),
          categories: parseJsonArray<string>(r.categories_json),
          node_key: r.node_key ? String(r.node_key) : null,
          relation_label: `Alias: ${matchedAlias}`,
          source: "alias",
        });
      }
    }

    // 3. FTS5 search fallback / enrichment
    const ftsQ = sanitizeFtsQuery(term);
    if (ftsQ) {
      const ftsRows = db
        .prepare(
          `SELECT p.slug, p.title, p.summary, p.categories_json, gn.node_key, gn.entity_kind
           FROM pages_fts
           JOIN pages p ON p.slug = pages_fts.slug
           LEFT JOIN graph_nodes gn ON gn.page_id = p.id
           WHERE pages_fts MATCH ?
             AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
             AND COALESCE(p.is_disambiguation, 0) = 0
             AND COALESCE(gn.entity_kind, '') != 'disambiguation'
           LIMIT 20`
        )
        .all(ftsQ) as any[];
      for (const r of ftsRows) {
        const s = String(r.slug);
        const key = s.toLowerCase();
        if (key === explicitSlugLower || bySlug.has(key)) continue;
        bySlug.set(key, {
          slug: s,
          title: String(r.title),
          summary: String(r.summary || ""),
          entity_kind: String(r.entity_kind || "article"),
          categories: parseJsonArray<string>(r.categories_json),
          node_key: r.node_key ? String(r.node_key) : null,
          relation_label: "",
          source: "search",
        });
      }
    }
  }

  const entries = Array.from(bySlug.values());
  return {
    term,
    normalizedSlug,
    isExplicit,
    page: pagePayload,
    entries,
    groupedByKind: groupEntriesByKind(entries),
  };
}
