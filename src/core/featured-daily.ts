import type { DatabaseSync } from "node:sqlite";

export interface ArticleOfTheDayView {
  id: number;
  slug: string;
  title: string;
  summary: string;
  rendered_html: string;
  categories: string[];
  updated_at: string;
  node_key: string | null;
  entity_kind: string | null;
  featured_date: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function resolveDateKey(raw?: string): string {
  if (raw && ISO_DATE_RE.test(raw.trim())) return raw.trim();
  return new Date().toISOString().slice(0, 10);
}

function previousDateKey(dateKey: string): string {
  const ms = Date.parse(`${dateKey}T00:00:00Z`) - 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function parseCategories(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Selects, persists, and returns the Article of the Day for the given YYYY-MM-DD UTC date.
 * Rotates deterministically across non-deleted pages (prioritizing Tier-1 anchors) and
 * avoids repeating yesterday's featured article whenever 2+ candidates exist.
 */
export function getArticleOfTheDay(db: DatabaseSync, dateKey?: string): ArticleOfTheDayView | null {
  const today = resolveDateKey(dateKey);

  const existing = db
    .prepare(
      `SELECT p.id, p.slug, p.title, p.summary, p.rendered_html, p.categories_json, p.updated_at,
              gn.node_key, gn.entity_kind
       FROM daily_featured_articles d
       JOIN pages p ON p.id = d.page_id
       LEFT JOIN graph_nodes gn ON gn.page_id = p.id
       WHERE d.featured_date = ? AND p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
         AND COALESCE(p.is_disambiguation, 0) = 0 AND COALESCE(gn.entity_kind, '') != 'disambiguation'
       LIMIT 1`
    )
    .get(today) as Record<string, unknown> | undefined;

  if (existing) {
    return {
      id: Number(existing.id),
      slug: String(existing.slug),
      title: String(existing.title),
      summary: String(existing.summary || ""),
      rendered_html: String(existing.rendered_html || ""),
      categories: parseCategories(existing.categories_json),
      updated_at: String(existing.updated_at || ""),
      node_key: existing.node_key ? String(existing.node_key) : null,
      entity_kind: existing.entity_kind ? String(existing.entity_kind) : null,
      featured_date: today,
    };
  }

  const candidates = db
    .prepare(
      `SELECT p.id, p.slug, p.title, p.summary, p.rendered_html, p.categories_json, p.updated_at,
              gn.node_key, gn.entity_kind
       FROM pages p
       LEFT JOIN graph_nodes gn ON gn.page_id = p.id
       WHERE p.is_deleted = 0 AND COALESCE(p.is_hidden, 0) = 0
         AND COALESCE(p.is_disambiguation, 0) = 0 AND COALESCE(gn.entity_kind, '') != 'disambiguation'
       ORDER BY COALESCE(gn.entry_point_tier, 0) DESC, p.id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  if (candidates.length === 0) return null;

  const yestRow = db
    .prepare("SELECT page_id FROM daily_featured_articles WHERE featured_date = ? LIMIT 1")
    .get(previousDateKey(today)) as { page_id: number } | undefined;

  let pool = candidates;
  if (yestRow && candidates.length > 1) {
    const filtered = candidates.filter((c) => Number(c.id) !== Number(yestRow.page_id));
    if (filtered.length > 0) pool = filtered;
  }

  const dayEpoch = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  const idx = ((dayEpoch % pool.length) + pool.length) % pool.length;
  const chosen = pool[idx];

  db.prepare(
    `INSERT OR REPLACE INTO daily_featured_articles (featured_date, page_id)
     VALUES (?, ?)`
  ).run(today, Number(chosen.id));

  return {
    id: Number(chosen.id),
    slug: String(chosen.slug),
    title: String(chosen.title),
    summary: String(chosen.summary || ""),
    rendered_html: String(chosen.rendered_html || ""),
    categories: parseCategories(chosen.categories_json),
    updated_at: String(chosen.updated_at || ""),
    node_key: chosen.node_key ? String(chosen.node_key) : null,
    entity_kind: chosen.entity_kind ? String(chosen.entity_kind) : null,
    featured_date: today,
  };
}
