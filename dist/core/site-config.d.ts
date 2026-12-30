export type IconPreset = "graph-constellation" | "graph-mono" | "graph-quad" | "cube" | "book" | "custom";
export type UiSkin = "modern" | "classic";
export interface WikiSiteConfig {
    siteName: string;
    eyebrowText: string;
    heroTitle: string;
    heroSubtitle: string;
    searchPlaceholder: string;
    iconPreset: IconPreset;
    customIconSvg: string;
    accentPrimary: string;
    accentHeroBase: string;
    uiSkin: UiSkin;
    showFederationBanner: boolean;
    footerDisclaimer: string;
    aboutUrl: string;
    demoMode: boolean;
}
export declare const DEFAULT_SITE_CONFIG: WikiSiteConfig;
export declare function isValidHexColor(value: unknown): value is string;
/**
 * Strict sanitizer for user/demo custom SVG brand icons.
 * Rejects script execution vectors, event handlers, foreignObject, and embedded resources.
 */
export declare function sanitizeCustomSvg(raw: string): {
    ok: true;
    svg: string;
} | {
    ok: false;
    reason: string;
};
export declare function mergeSiteConfig(base: WikiSiteConfig, overrides?: Partial<WikiSiteConfig> | null): WikiSiteConfig;
export declare function extractOverrides(base: WikiSiteConfig, effective: WikiSiteConfig): Partial<WikiSiteConfig>;
