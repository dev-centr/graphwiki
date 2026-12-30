export interface StructuredAuthorCredit {
    name: string;
    harness?: string;
    model?: string;
    /** Legacy attribution string when source used `<Agent> on behalf of <Person>` or `<Person> via <Agent>` without explicit harness/model keys */
    legacyAgent?: string;
    raw?: string;
}
export interface PageContextMetadata {
    description?: string;
    audience?: string;
    usageContext?: string;
    status?: string;
    diataxis?: string;
    docType?: string;
    keywords?: string[];
    origAuthor?: StructuredAuthorCredit;
    lastAuthor?: StructuredAuthorCredit;
    origCreatedAt?: string;
    lastEditedAt?: string;
    canonicalDocsUrl?: string;
}
/**
 * Parse an Antora page-context 0.8 author credit from:
 *   - Structured object (`{ name, harness?, model?, legacyAgent? }`)
 *   - JSON string (`{"name":"Ryan Johnson","harness":"antigravity","model":"gemini-3.5"}`)
 *   - Antora key=value syntax (`name=Ryan Johnson; harness=antigravity; model=gemini-3.5`)
 *   - Legacy syntax (`<Agent> on behalf of <Person>` or `<Person> via <Agent>`)
 *   - Plain human name (`Ryan Johnson`)
 *
 * Keeps `harness` and `model` strictly separated.
 */
export declare function parseAuthorCredit(raw: string | StructuredAuthorCredit | null | undefined): StructuredAuthorCredit | null;
/**
 * Format an author credit using the exact Antora page-context 0.8 display form:
 *   - Structured: `Ryan Johnson, harness antigravity, agent gemini-3.5`
 *   - Legacy: `Ryan Johnson via Claude`
 *   - Human only: `Ryan Johnson`
 */
export declare function formatAuthorCredit(credit: StructuredAuthorCredit | string | null | undefined): string;
/** Serialize a structured author credit to canonical JSON for DB storage (`orig_author_json`). */
export declare function serializeAuthorCredit(credit: StructuredAuthorCredit | string | null | undefined): string;
/** Parse comma-separated keyword strings or arrays with case-insensitive deduplication. */
export declare function parseKeywords(raw: string | string[] | null | undefined): string[];
/** Normalize page metadata: trim strings, normalize keywords & author credits, drop empty fields. */
export declare function normalizePageMetadata(raw?: Partial<PageContextMetadata> | null): PageContextMetadata;
export declare function extractPageMetadataFromRow(page: Record<string, any> | null | undefined): PageContextMetadata;
