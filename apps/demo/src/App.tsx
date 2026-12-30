import { Head } from "@solidjs/meta";
import { createRouter, defineRoutes } from "@solidjs/router";
import { Loading, Show } from "solid-js";
import {
  AboutPage,
  AdminPage,
  AppShell,
  ArticlePage,
  AuthProvider,
  ExplorePage,
  FederationPage,
  HomePage,
  PipelinePage,
  SiteConfigProvider,
  useSiteConfig,
} from "@dev-centr/graphwiki/ui-modern";
import {
  ClassicAboutPage,
  ClassicArticlePage,
  ClassicExplorePage,
  ClassicFederationPage,
  ClassicHomePage,
  ClassicShell,
} from "@dev-centr/graphwiki/ui-classic";
import "@dev-centr/graphwiki/styles.css";
import "@dev-centr/graphwiki/ui-classic/styles.css";

const DEMO_BASE = {
  siteName: "Graph Wiki Demo",
  eyebrowText: "DEMO",
  heroTitle: "Distributed systems, mapped.",
  heroSubtitle: "Consensus, storage engines, and observability — a live, graph-powered wiki.",
  searchPlaceholder: "Try Raft, LSM-Tree, WAL, Tracing…",
  iconPreset: "graph-constellation" as const,
  enabledFormats: ["markdown" as const],
  showFederationBanner: true,
  footerDisclaimer: "Interactive demo wiki powered by GraphWiki.",
  demoMode: true,
};

function useIsClassic() {
  const { config } = useSiteConfig();
  return () => config().uiSkin === "classic";
}

function HomeSwitch() {
  const isClassic = useIsClassic();
  return (
    <Show when={isClassic()} fallback={<HomePage />}>
      <ClassicHomePage />
    </Show>
  );
}

function AboutSwitch() {
  const isClassic = useIsClassic();
  return (
    <Show when={isClassic()} fallback={<AboutPage />}>
      <ClassicAboutPage />
    </Show>
  );
}

function ArticleSwitch() {
  const isClassic = useIsClassic();
  return (
    <Show when={isClassic()} fallback={<ArticlePage />}>
      <ClassicArticlePage />
    </Show>
  );
}

function ExploreSwitch() {
  const isClassic = useIsClassic();
  return (
    <Show when={isClassic()} fallback={<ExplorePage />}>
      <ClassicExplorePage />
    </Show>
  );
}

function FederationSwitch() {
  const isClassic = useIsClassic();
  return (
    <Show when={isClassic()} fallback={<FederationPage />}>
      <ClassicFederationPage />
    </Show>
  );
}

function ShellSwitch(props: { children: any }) {
  const isClassic = useIsClassic();
  return (
    <Show
      when={isClassic()}
      fallback={
        <AppShell useOuterProviders>
        <Loading
          fallback={
            <div class="mswiki-container py-10 space-y-6">
              <div class="mswiki-skel h-9 w-64" />
              <div class="mswiki-skel h-5 w-96 max-w-full" />
              <div class="mswiki-skel h-64 w-full" />
            </div>
          }
        >
          {props.children}
        </Loading>
      </AppShell>
      }
    >
      <ClassicShell useOuterProviders>
        <Loading
          fallback={
            <div style={{ padding: "1.5rem 0", display: "grid", gap: "1rem" }}>
              <div class="mswiki-skel" style={{ height: "2.25rem", width: "16rem" }} />
              <div class="mswiki-skel" style={{ height: "1.1rem", width: "24rem", "max-width": "100%" }} />
              <div class="mswiki-skel" style={{ height: "16rem", width: "100%" }} />
            </div>
          }
        >
          {props.children}
        </Loading>
      </ClassicShell>
    </Show>
  );
}

const routes = defineRoutes([
  { path: "/", component: HomeSwitch },
  { path: "/about", component: AboutSwitch },
  { path: "/admin", component: AdminPage },
  { path: "/wiki/:slug", component: ArticleSwitch },
  { path: "/explore", component: ExploreSwitch },
  { path: "/federation", component: FederationSwitch },
  { path: "/pipeline", component: PipelinePage },
  { path: "*all", component: HomeSwitch },
]);

const Router = createRouter({ routes });

export default function App() {
  return (
    <Head>
      <SiteConfigProvider initialConfig={DEMO_BASE}>
        <AuthProvider>
          <Router>
            {(props) => <ShellSwitch>{props.children}</ShellSwitch>}
          </Router>
        </AuthProvider>
      </SiteConfigProvider>
    </Head>
  );
}
