import { Head } from "@solidjs/meta";
import { createRouter, defineRoutes, useParams, useSearchParams } from "@solidjs/router";
import { createMemo, Loading, Show } from "solid-js";
import {
  AboutPage,
  AdminPage,
  AppShell,
  ArticlePage,
  AuthProvider,
  BLUE_WHALE_BREACH_LOTTIE,
  DisambiguationPage,
  ExplorePage,
  FederationPage,
  HomePage,
  PipelinePage,
  ReadingPrefsProvider,
  SiteConfigProvider,
  useSiteConfig,
} from "@dev-centr/graphwiki/ui-modern";
import {
  ClassicAboutPage,
  ClassicArticlePage,
  ClassicDisambiguationPage,
  ClassicExplorePage,
  ClassicFederationPage,
  ClassicHomePage,
  ClassicShell,
} from "@dev-centr/graphwiki/ui-classic";
import {
  loadArticleServer,
  loadDisambiguationServer,
  loadExploreServer,
  loadFederationServer,
  loadOverviewServer,
  loadShellServer,
} from "./server/loaders.ts";
import "@dev-centr/graphwiki/styles.css";
import "@dev-centr/graphwiki/ui-classic/styles.css";

const DEMO_BASE = {
  siteName: "Ocean Wiki",
  eyebrowText: "DEMO",
  heroTitle: "Oceans and marine life, mapped.",
  heroSubtitle:
    "Whales, cephalopods, coral reefs, deep-sea hydrothermal vents, migration corridors, and ocean-zone food webs — a live, graph-powered demo wiki.",
  searchPlaceholder: "Try Blue Whale, Giant Squid, Coral Reef, Orca…",
  iconPreset: "graph-constellation" as const,
  enabledFormats: ["markdown" as const],
  showFederationBanner: true,
  footerDisclaimer: "Interactive Ocean Wiki demo powered by GraphWiki.",
  demoMode: true,
};

function useIsClassic() {
  const { config } = useSiteConfig();
  return () => config().uiSkin === "classic";
}

const DEMO_AOTD_CURTAIN = {
  lottieData: BLUE_WHALE_BREACH_LOTTIE,
  layout: "full" as const,
  headline: "Oh, what will it be today?",
  subtitle: "Surfacing today's deep-sea feature…",
};

function HomeSwitch() {
  const isClassic = useIsClassic();
  const ssrOverview = createMemo(() => loadOverviewServer());
  return (
    <Show
      when={isClassic()}
      fallback={
        <HomePage
          initialOverview={ssrOverview()}
          aotdCurtain={DEMO_AOTD_CURTAIN}
          heroBackdrop="water-ripple"
        />
      }
    >
      <ClassicHomePage initialOverview={ssrOverview()} aotdCurtain={DEMO_AOTD_CURTAIN} />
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
  const params = useParams();
  const ssrArticle = createMemo(() => loadArticleServer(params.slug || "Blue_Whale"));
  const articleReady = () => {
    ssrArticle();
    return true;
  };
  return (
    <Show when={articleReady()}>
      <Show when={isClassic()} fallback={<ArticlePage initialData={ssrArticle()} />}>
        <ClassicArticlePage initialData={ssrArticle()} />
      </Show>
    </Show>
  );
}

function DisambiguationSwitch() {
  const isClassic = useIsClassic();
  const params = useParams();
  const ssrDisambig = createMemo(() => loadDisambiguationServer(params.term ? decodeURIComponent(params.term) : ""));
  return (
    <Show when={ssrDisambig()}>
      {(data) => (
        <Show when={isClassic()} fallback={<DisambiguationPage initialData={data()} />}>
          <ClassicDisambiguationPage initialData={data()} />
        </Show>
      )}
    </Show>
  );
}

function ExploreSwitch() {
  const isClassic = useIsClassic();
  const [searchParams] = useSearchParams();
  const focusKey = () => (typeof searchParams.focus === "string" ? searchParams.focus : "");
  const ssrExplore = createMemo(() => loadExploreServer(focusKey()));
  return (
    <Show when={ssrExplore()}>
      {(data) => (
        <Show when={isClassic()} fallback={<ExplorePage initialExplore={data()} />}>
          <ClassicExplorePage initialExplore={data()} />
        </Show>
      )}
    </Show>
  );
}

function FederationSwitch() {
  const isClassic = useIsClassic();
  const ssrFed = createMemo(() => loadFederationServer());
  return (
    <Show when={isClassic()} fallback={<FederationPage initialData={ssrFed()} />}>
      <ClassicFederationPage initialData={ssrFed()} />
    </Show>
  );
}

function ShellSwitch(props: { children: any }) {
  const isClassic = useIsClassic();
  const ssrShell = createMemo(() => loadShellServer());
  return (
    <Show
      when={isClassic()}
      fallback={
        <AppShell useOuterProviders initialRelatedWikis={ssrShell()?.relatedWikis}>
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
      <ClassicShell useOuterProviders initialRelatedWikis={ssrShell()?.relatedWikis} initialTreePages={ssrShell()?.treePages}>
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
  { path: "/disambiguation", component: DisambiguationSwitch },
  { path: "/disambiguation/:term", component: DisambiguationSwitch },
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
        <ReadingPrefsProvider>
          <AuthProvider>
            <Router>
              {(props) => <ShellSwitch>{props.children}</ShellSwitch>}
            </Router>
          </AuthProvider>
        </ReadingPrefsProvider>
      </SiteConfigProvider>
    </Head>
  );
}
