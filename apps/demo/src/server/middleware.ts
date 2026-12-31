import type { StartMiddleware } from "@solidjs/vite-plugin";
import { createGraphWikiApi } from "@dev-centr/graphwiki";
import { getDemoDb } from "./db.ts";

let handleApiFn: ReturnType<typeof createGraphWikiApi> | null = null;
let handleApiDb: ReturnType<typeof getDemoDb> | null = null;

function getHandleApi() {
  const db = getDemoDb();
  if (!handleApiFn || handleApiDb !== db) {
    handleApiDb = db;
    handleApiFn = createGraphWikiApi({
      db,
      baseConfig: {
        siteName: "Ocean Wiki",
        eyebrowText: "DEMO",
        heroTitle: "Oceans and marine life, mapped.",
        heroSubtitle:
          "Whales, cephalopods, coral reefs, deep-sea hydrothermal vents, migration corridors, and ocean-zone food webs — a live, graph-powered demo wiki.",
        searchPlaceholder: "Try Blue Whale, Giant Squid, Coral Reef, Orca…",
        iconPreset: "graph-constellation",
        accentPrimary: "#005a9e",
        accentHeroBase: "#004b87",
        uiSkin: "modern",
        enabledFormats: ["markdown"],
        showFederationBanner: true,
        footerDisclaimer: "Interactive Ocean Wiki demo powered by GraphWiki.",
        aboutUrl: "/about",
        demoMode: true,
      },
    });
  }
  return handleApiFn;
}

const middleware: StartMiddleware = async (event, next) => {
  const db = getDemoDb();
  const apiRes = await getHandleApi()(event.request, { db });
  if (apiRes) return apiRes;
  return next();
};

export default middleware;
