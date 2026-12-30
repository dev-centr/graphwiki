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
}
export declare function escapeHtml(raw: string): string;
/**
 * Lightweight, safe Markdown + Wikitext-compatible renderer for MSWiki articles.
 * Never allows raw script/style HTML injection; supports:
 *   - ## / ### headings and == / === headings
 *   - ```lang ... ``` fenced code blocks
 *   - GFM pipe tables (wrapped in sticky-header .wiki-table-wrap)
 *   - [[Internal_Slug|Label]] and [[peer:Remote_Slug|Label]] cross-links
 *   - > / > [!WARNING] callouts
 *   - **bold**, *italic*, `inline code`, [label](https://...)
 */
export declare function renderWikiMarkup(raw: string, opts?: {
    knownSlugs?: Set<string>;
    peerMap?: Map<string, string>;
    resolveRemote?: (prefix: string, target: string) => {
        remoteUrl: string;
        remoteTitle?: string;
        drifted?: boolean;
    } | null;
}): RenderResult;
