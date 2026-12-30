import { Head } from "@solidjs/meta";
import { createRouter, defineRoutes } from "@solidjs/router";
import { Loading } from "solid-js";
import {
  AboutPage,
  AdminPage,
  AppShell,
  ArticlePage,
  ExplorePage,
  FederationPage,
  HomePage,
  PipelinePage,
} from "@dev-centr/graphwiki/ui-modern";
import "@dev-centr/graphwiki/styles.css";

const DEMO_BASE = {
  siteName: "Graph Wiki Demo",
  eyebrowText: "DEMO",
  heroTitle: "Distributed systems, mapped.",
  heroSubtitle: "Consensus, storage engines, and observability — a live, graph-powered wiki.",
  searchPlaceholder: "Try Raft, LSM-Tree, WAL, Tracing…",
  iconPreset: "graph-constellation" as const,
  enabledFormats: ["markdown" as const],
  showFederationBanner: false,
  footerDisclaimer: "Interactive demo wiki powered by GraphWiki.",
  demoMode: true,
};

const routes = defineRoutes([
  { path: "/", component: HomePage },
  { path: "/about", component: AboutPage },
  { path: "/admin", component: AdminPage },
  { path: "/wiki/:slug", component: ArticlePage },
  { path: "/explore", component: ExplorePage },
  { path: "/federation", component: FederationPage },
  { path: "/pipeline", component: PipelinePage },
  { path: "*all", component: HomePage },
]);

const Router = createRouter({ routes });

export default function App() {
  return (
    <Head>
      <Router>
        {(props) => (
          <AppShell initialConfig={DEMO_BASE}>
            <Loading fallback={<div class="mswiki-container py-12 text-sm text-[var(--ink-muted)]">Loading…</div>}>
              {props.children}
            </Loading>
          </AppShell>
        )}
      </Router>
    </Head>
  );
}
