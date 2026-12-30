/**
 * Classic Vector 2022 Web Interface (@dev-centr/graphwiki/ui-classic).
 *
 * Full standalone SolidJS 2.0 web interface reimplementing
 * antora-supplemental/antora-wiki's MediaWiki Vector 2022 + Hybrid Shell
 * against the shared @dev-centr/graphwiki engine API.
 */
export interface ClassicSkinDescriptor {
  id: "classic";
  label: string;
  description: string;
  cssVariables: Record<string, string>;
}

export const CLASSIC_VECTOR_SKIN: ClassicSkinDescriptor = {
  id: "classic",
  label: "Classic Vector (2022)",
  description:
    "Full standalone MediaWiki Vector 2022 web interface reimplementing antora-supplemental/antora-wiki on the shared GraphWiki engine.",
  cssVariables: {
    "--hybrid-canvas": "#f3f5f8",
    "--hybrid-elevated": "#ffffff",
    "--color-base": "#202122",
    "--color-subtle": "#54595d",
    "--color-link": "#3366cc",
    "--border-color-base": "#a2a9b1",
    "--border-color-subtle": "#c8ccd1",
  },
};

export { ClassicShell } from "./components/ClassicShell.tsx";
export { ClassicPageProvider, useClassicPage } from "./lib/classic-page-context.tsx";
export { default as ClassicHomePage } from "./routes/ClassicHome.tsx";
export { default as ClassicArticlePage } from "./routes/ClassicArticle.tsx";
export { default as ClassicDisambiguationPage } from "./routes/ClassicDisambiguation.tsx";
export { default as ClassicExplorePage } from "./routes/ClassicExplore.tsx";
export { default as ClassicAboutPage } from "./routes/ClassicAbout.tsx";
export { default as ClassicFederationPage } from "./routes/ClassicFederation.tsx";
export { AuthProvider, useAuth } from "../ui-shared/auth-context.tsx";
export { ReadingPrefsProvider, useReadingPrefs } from "../ui-shared/reading-prefs.tsx";
export { SiteConfigProvider, useSiteConfig } from "../ui-modern/lib/site-config-context.tsx";
export { default as AdminPage } from "../ui-modern/routes/Admin.tsx";
