import type { StartMiddleware } from "@solidjs/vite-plugin";
import { createGraphWikiApi, openGraphWikiDb, seedDemoDatabase } from "@dev-centr/graphwiki";

const db = openGraphWikiDb();
seedDemoDatabase(db);

const handleApi = createGraphWikiApi({
  db,
  baseConfig: {
    siteName: "Graph Wiki Demo",
    eyebrowText: "DEMO",
    heroTitle: "Distributed systems, mapped.",
    heroSubtitle: "Consensus, storage engines, and observability — a live, graph-powered wiki.",
    searchPlaceholder: "Try Raft, LSM-Tree, WAL, Tracing…",
    iconPreset: "graph-constellation",
    accentPrimary: "#005a9e",
    accentHeroBase: "#004b87",
    uiSkin: "modern",
    enabledFormats: ["markdown"],
    showFederationBanner: false,
    footerDisclaimer: "Interactive demo wiki powered by GraphWiki.",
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
