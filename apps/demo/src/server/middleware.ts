import type { StartMiddleware } from "@solidjs/vite-plugin";
import { createGraphWikiApi, openGraphWikiDb, seedDemoDatabase } from "@dev-centr/graphwiki";

const db = openGraphWikiDb();
seedDemoDatabase(db);

const handleApi = createGraphWikiApi({
  db,
  baseConfig: {
    siteName: "Atlas Wiki",
    eyebrowText: "LIVE DEMO",
    heroTitle: "Distributed systems, mapped.",
    heroSubtitle: "Explore a live graph-powered wiki — then launch a temporary Demo Admin sandbox to customize branding and export a version-signed config digest.",
    searchPlaceholder: "Try Raft, LSM-Tree, WAL, Tracing…",
    iconPreset: "graph-constellation",
    accentPrimary: "#005a9e",
    accentHeroBase: "#004b87",
    uiSkin: "modern",
    showFederationBanner: true,
    footerDisclaimer: "Interactive Demo Wiki for GraphWiki. Demo Admin changes stay inside your temporary session overlay.",
    aboutUrl: "/about",
    demoMode: true,
  },
});

const middleware: StartMiddleware = async (event, next) => {
  const apiRes = await handleApi(event.request);
  if (apiRes) return apiRes;
  return next();
};

export default middleware;
