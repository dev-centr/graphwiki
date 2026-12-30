import type { DatabaseSync } from "node:sqlite";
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
    targets: Array<{
        slug: string;
        title: string;
        entity_kind: string;
    }>;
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
export declare function stripDisambiguationSuffix(titleOrSlug: string): string;
export declare function isPageDisambiguation(page: {
    slug?: string;
    title?: string;
    is_disambiguation?: unknown;
    categories_json?: string;
}, node?: {
    entity_kind?: string;
} | null, categories?: string[]): boolean;
export declare function groupEntriesByKind(entries: DisambiguationEntry[]): Record<string, DisambiguationEntry[]>;
export declare function getDisambiguationEntriesForPage(db: DatabaseSync, pageId: number, rawContent: string): DisambiguationEntry[];
export declare function getDisambiguatedByForPage(db: DatabaseSync, pageId: number, slug: string): DisambiguatedByRef[];
export declare function listDisambiguationPages(db: DatabaseSync): DisambiguationPageSummary[];
export declare function resolveDisambiguationTerm(db: DatabaseSync, rawTerm: string): DisambiguationResolution;
