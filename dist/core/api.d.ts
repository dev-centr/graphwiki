import type { DatabaseSync } from "node:sqlite";
import { DemoOverlayStore } from "./demo-overlay.ts";
import type { GraphWikiExtension } from "./extensions.ts";
import { type WikiSiteConfig } from "./site-config.ts";
export interface GraphWikiApiOptions {
    baseConfig?: Partial<WikiSiteConfig>;
    db?: DatabaseSync;
    fetchImpl?: typeof fetch;
    demoStore?: DemoOverlayStore;
    demoRetentionDays?: number;
    extensions?: GraphWikiExtension[];
    signingSecret?: string;
    apiTokenEnvVar?: string;
    siteNameEnvVar?: string;
    publicUrlEnvVar?: string;
    staticSitemapPaths?: string[];
    designSystemKdl?: string;
}
export declare function createGraphWikiApi(defaults?: GraphWikiApiOptions): (req: Request, overrideOpts?: {
    db?: DatabaseSync;
    fetchImpl?: typeof fetch;
}) => Promise<Response | null>;
