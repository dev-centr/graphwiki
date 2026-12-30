import { type PageContextMetadata } from "./metadata.ts";
import type { DocumentFormat } from "./site-config.ts";
export interface TocItem {
    id: string;
    text: string;
    level: number;
}
export interface RenderResult {
    html: string;
    toc: TocItem[];
    plainText: string;
    internalLinks: string[];
    peerLinks: Array<{
        prefix: string;
        slug: string;
    }>;
    isDisambiguation: boolean;
    hatnotes: string[];
    metadata?: PageContextMetadata;
    categories?: string[];
}
export declare function escapeHtml(raw: string): string;
export interface RenderWikiOptions {
    contentModel?: DocumentFormat | string;
    knownSlugs?: Set<string>;
    peerMap?: Map<string, string>;
    resolveRemote?: (prefix: string, target: string) => {
        remoteUrl: string;
        remoteTitle?: string;
        drifted?: boolean;
    } | null;
}
/**
 * Multi-format, safe wiki markup renderer shared across GraphWiki skins.
 * Never allows raw script/style HTML injection; supports:
 *   - markdown (with optional YAML frontmatter)
 *   - wikitext (with optional {{Page_meta|...}})
 *   - centrmark (.cmk SDL frontmatter, ((...)) quotes, ::: directives, :: toc, @badge/@mention, [[semantic]] links)
 *   - asciidoc (:description:/:page-*:, == headings, |=== tables, [source,lang] ---- blocks)
 *   - plaintext
 * Plus federated [[Internal_Slug|Label]], [[peer:Remote_Slug|Label]], and rename-safe [[peer@uuid|Label]] links.
 */
export declare function renderWikiMarkup(raw: string, opts?: RenderWikiOptions): RenderResult;
