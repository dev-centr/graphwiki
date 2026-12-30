export const ALL_DOCUMENT_FORMATS = ["markdown", "wikitext", "asciidoc", "centrmark", "plaintext"];
const DOCUMENT_FORMAT_SET = new Set(ALL_DOCUMENT_FORMATS);
export function sanitizeEnabledFormats(val) {
    if (!Array.isArray(val))
        return null;
    const seen = new Set();
    for (const item of val) {
        if (typeof item !== "string")
            return null;
        const norm = item.trim().toLowerCase();
        if (!DOCUMENT_FORMAT_SET.has(norm))
            return null;
        seen.add(norm);
    }
    return seen.size > 0 ? Array.from(seen) : null;
}
export const DEFAULT_SITE_CONFIG = {
    siteName: "GraphWiki",
    eyebrowText: "COMMUNITY WIKI",
    heroTitle: "Complex systems, mapped.",
    heroSubtitle: "Canonical entities, switchable views, and linked references — a graph-powered wiki.",
    searchPlaceholder: "Search topics, subsystems, specs…",
    iconPreset: "graph-constellation",
    customIconSvg: "",
    accentPrimary: "#005a9e",
    accentHeroBase: "#004b87",
    uiSkin: "modern",
    enabledFormats: ["markdown"],
    showFederationBanner: true,
    footerDisclaimer: "Community-maintained knowledge graph wiki powered by GraphWiki.",
    aboutUrl: "/about",
    demoMode: false,
};
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export function isValidHexColor(value) {
    return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}
/**
 * Strict sanitizer for user/demo custom SVG brand icons.
 * Rejects script execution vectors, event handlers, foreignObject, and embedded resources.
 */
export function sanitizeCustomSvg(raw) {
    if (typeof raw !== "string")
        return { ok: false, reason: "Custom SVG must be a string." };
    const trimmed = raw.trim();
    if (!trimmed)
        return { ok: true, svg: "" };
    if (trimmed.length > 16_384)
        return { ok: false, reason: "Custom SVG exceeds the 16 KB limit." };
    if (!/^<svg[\s>]/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
        return { ok: false, reason: "Custom SVG must start with <svg and end with </svg>." };
    }
    const forbiddenTags = /<(script|foreignObject|iframe|object|embed|link|meta|style|audio|video)\b/i;
    if (forbiddenTags.test(trimmed)) {
        return { ok: false, reason: "Custom SVG contains a disallowed element (script, foreignObject, iframe, object, embed, or style)." };
    }
    if (/\son[a-z]+\s*=/i.test(trimmed)) {
        return { ok: false, reason: "Custom SVG contains disallowed inline event handler attributes (on*)." };
    }
    if (/javascript\s*:/i.test(trimmed) || /data\s*:\s*text\/html/i.test(trimmed)) {
        return { ok: false, reason: "Custom SVG contains a disallowed javascript: or data:text/html URI." };
    }
    if (/\b(?:href|xlink:href)\s*=\s*["']\s*https?:/i.test(trimmed)) {
        return { ok: false, reason: "Custom SVG must not reference external http(s) URLs." };
    }
    return { ok: true, svg: trimmed };
}
export function mergeSiteConfig(base, overrides) {
    if (!overrides || typeof overrides !== "object")
        return { ...base };
    const next = { ...base };
    if (typeof overrides.siteName === "string" && overrides.siteName.trim())
        next.siteName = overrides.siteName.trim().slice(0, 80);
    if (typeof overrides.eyebrowText === "string")
        next.eyebrowText = overrides.eyebrowText.trim().slice(0, 48);
    if (typeof overrides.heroTitle === "string" && overrides.heroTitle.trim())
        next.heroTitle = overrides.heroTitle.trim().slice(0, 140);
    if (typeof overrides.heroSubtitle === "string")
        next.heroSubtitle = overrides.heroSubtitle.trim().slice(0, 280);
    if (typeof overrides.searchPlaceholder === "string")
        next.searchPlaceholder = overrides.searchPlaceholder.trim().slice(0, 120);
    if (overrides.iconPreset === "graph-constellation" ||
        overrides.iconPreset === "graph-mono" ||
        overrides.iconPreset === "graph-quad" ||
        overrides.iconPreset === "cube" ||
        overrides.iconPreset === "book" ||
        overrides.iconPreset === "custom") {
        next.iconPreset = overrides.iconPreset;
    }
    if (typeof overrides.customIconSvg === "string") {
        const clean = sanitizeCustomSvg(overrides.customIconSvg);
        if (clean.ok)
            next.customIconSvg = clean.svg;
    }
    if (isValidHexColor(overrides.accentPrimary))
        next.accentPrimary = overrides.accentPrimary.trim().toLowerCase();
    if (isValidHexColor(overrides.accentHeroBase))
        next.accentHeroBase = overrides.accentHeroBase.trim().toLowerCase();
    if (overrides.uiSkin === "modern" || overrides.uiSkin === "classic")
        next.uiSkin = overrides.uiSkin;
    if (overrides.enabledFormats !== undefined) {
        const cleanFormats = sanitizeEnabledFormats(overrides.enabledFormats);
        if (cleanFormats)
            next.enabledFormats = cleanFormats;
    }
    if (typeof overrides.showFederationBanner === "boolean")
        next.showFederationBanner = overrides.showFederationBanner;
    if (typeof overrides.footerDisclaimer === "string")
        next.footerDisclaimer = overrides.footerDisclaimer.trim().slice(0, 400);
    if (typeof overrides.aboutUrl === "string" && (overrides.aboutUrl.startsWith("/") || /^https?:\/\//i.test(overrides.aboutUrl))) {
        next.aboutUrl = overrides.aboutUrl.trim();
    }
    if (typeof overrides.demoMode === "boolean")
        next.demoMode = overrides.demoMode;
    return next;
}
export function extractOverrides(base, effective) {
    const keys = [
        "siteName",
        "eyebrowText",
        "heroTitle",
        "heroSubtitle",
        "searchPlaceholder",
        "iconPreset",
        "customIconSvg",
        "accentPrimary",
        "accentHeroBase",
        "uiSkin",
        "enabledFormats",
        "showFederationBanner",
        "footerDisclaimer",
        "aboutUrl",
    ];
    const out = {};
    for (const k of keys) {
        if (JSON.stringify(effective[k]) !== JSON.stringify(base[k])) {
            out[k] = effective[k];
        }
    }
    return out;
}
