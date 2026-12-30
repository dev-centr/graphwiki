/**
 * Extension hook interface for optional ecosystem integrations
 * (e.g., Antora 3 bridge, custom seeders, domain-specific claim verifiers)
 * without coupling GraphWiki's core engine or branding to any single ecosystem.
 */
export interface GraphWikiExtensionRouteContext {
    request: Request;
    url: URL;
    path: string;
    method: string;
}
export interface GraphWikiAdminTabSpec {
    id: string;
    label: string;
    description?: string;
}
export interface GraphWikiExtension {
    name: string;
    version: string;
    description?: string;
    /** Optional server-side API route handler returning a Response or null to pass through. */
    handleRequest?: (ctx: GraphWikiExtensionRouteContext) => Promise<Response | null> | Response | null;
    /** Optional custom inline macro transformer applied during wiki markup rendering. */
    transformMarkup?: (raw: string) => string;
    /** Optional extra tabs exposed inside the Admin Console. */
    adminTabs?: GraphWikiAdminTabSpec[];
}
