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
/**
 * Selects, persists, and returns the Article of the Day for the given YYYY-MM-DD UTC date.
 * Rotates deterministically across non-deleted pages (prioritizing Tier-1 anchors) and
 * avoids repeating yesterday's featured article whenever 2+ candidates exist.
 */
export declare function getArticleOfTheDay(db: DatabaseSync, dateKey?: string): ArticleOfTheDayView | null;
