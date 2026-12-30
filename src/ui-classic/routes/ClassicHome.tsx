import { Meta, Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { QuadBeamCard, Skeleton } from "../../ui-modern/components/ui/card.tsx";
import { ArrowRightIcon, FeaturedStarIcon, FocusIcon, GlobeIcon, SearchIcon } from "../../ui-modern/components/ui/icons.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import { useClassicPage } from "../lib/classic-page-context.tsx";

function TopicMapBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 960 280"
      preserveAspectRatio="xMidYMid slice"
      class="mswiki-topic-map-bg pointer-events-none absolute inset-0 h-full w-full"
    >
      <g stroke="var(--hybrid-accent)" stroke-width="1.5" fill="none" stroke-linecap="round">
        <path d="M90 64 Q 210 18, 320 76 T 560 66 T 820 90" />
        <path d="M160 154 Q 280 96, 410 142 T 680 128 T 890 164" />
        <path d="M90 64 L 160 154 L 250 220" />
        <path d="M320 76 L 410 142 L 500 228" />
        <path d="M560 66 L 680 128 L 760 212" />
        <path d="M320 76 L 470 36 L 560 66" />
        <path d="M680 128 L 820 90" />
      </g>
      <g fill="var(--hybrid-accent)">
        <circle cx="90" cy="64" r="6" />
        <circle cx="320" cy="76" r="8" />
        <circle cx="470" cy="36" r="5" />
        <circle cx="560" cy="66" r="7" />
        <circle cx="820" cy="90" r="6" />
        <circle cx="160" cy="154" r="5.5" />
        <circle cx="410" cy="142" r="9" />
        <circle cx="680" cy="128" r="6.5" />
        <circle cx="890" cy="164" r="5" />
        <circle cx="250" cy="220" r="4.5" />
        <circle cx="500" cy="228" r="5" />
        <circle cx="760" cy="212" r="4.5" />
      </g>
    </svg>
  );
}

const UTC_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatFeaturedDate(isoDate?: string | null): string {
  if (!isoDate) return "";
  const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      return `${UTC_MONTHS[month]} ${day}, ${m[1]}`;
    }
  }
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return `${UTC_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export default function ClassicHomePage(props: { initialOverview?: any }) {
  const navigate = useNavigate();
  const { config } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra } = useClassicPage();

  const [query, setQuery] = createSignal("");
  const [overview, setOverview] = createSignal<any>(null);
  const [aotdWiped, setAotdWiped] = createSignal(false);
  const effectiveOverview = () => overview() ?? props.initialOverview ?? null;

  const scheduleReveal = () => {
    if (typeof window === "undefined") {
      setAotdWiped(true);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      setAotdWiped(true);
      return;
    }
    window.setTimeout(() => setAotdWiped(true), 650);
  };

  onSettled(() => {
    setCurrentSlug(undefined);
    setRightRailExtra(null);
    setToc([
      { id: "article-of-the-day", text: "Article of the Day", level: 2 },
      { id: "other-entries", text: "Other Entries", level: 2 },
      { id: "topic-map", text: "Topic Map", level: 2 },
      { id: "connected-wikis", text: "Connected Wikis", level: 2 },
    ]);

    if (effectiveOverview()?.articleOfTheDay) {
      scheduleReveal();
    } else {
      void (async () => {
        try {
          const res = await fetch("/api/v1/overview");
          if (res.ok) setOverview(await res.json());
        } finally {
          scheduleReveal();
        }
      })();
    }
  });

  onCleanup(() => {
    setToc([]);
  });

  const handleSearch = async (e: Event) => {
    e.preventDefault();
    const q = query().trim();
    if (!q) return;
    const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.results?.length > 0) {
        navigate(`/wiki/${encodeURIComponent(data.results[0].slug)}`);
        return;
      }
    }
    navigate("/explore");
  };

  const loaded = () => Boolean(effectiveOverview());
  const featuredList = () => (effectiveOverview()?.featured ?? []) as any[];
  const articleOfTheDay = () => effectiveOverview()?.articleOfTheDay ?? featuredList()[0] ?? null;
  const otherEntries = () => {
    const aotdSlug = articleOfTheDay()?.slug;
    return featuredList()
      .filter((item) => item.slug !== aotdSlug)
      .slice(0, 4);
  };
  const topicChips = () => featuredList().slice(0, 6);

  return (
    <article class="mw-body">
      <Title>{config().siteName}</Title>
      <Meta name="description" content={config().heroSubtitle} />

      <div class="vector-page-titlebar">
        <h1 class="firstHeading">Main Page</h1>
        <div class="vector-page-titlebar-meta">
          <span class="hybrid-badge hybrid-badge-live">Live Wiki</span>
        </div>
      </div>

      <div class="vector-page-toolbar" role="navigation" aria-label="Main Page actions">
        <ul class="vector-menu-tabs">
          <li class="selected"><a href="/">Main Page</a></li>
          <li><a href="/explore">Article Explorer</a></li>
        </ul>
        <ul class="vector-menu-tabs">
          <li class="selected"><a href="/">Read</a></li>
          <li><a href="/federation">Connected Wikis</a></li>
          <li><a href="/about">How it works</a></li>
        </ul>
      </div>

      <div class="mw-sitesub">From {config().siteName}</div>

      <div class="mw-parser-output">
        {/* Authentic Right-Floated Infobox */}
        <table class="infobox" aria-label="Wiki summary">
          <tbody>
            <tr>
              <th colspan={2} class="infobox-title">{config().siteName}</th>
            </tr>
            <tr>
              <th>Topics</th>
              <td>
                <Show when={loaded()} fallback={<Skeleton class="h-4 w-10" />}>
                  {effectiveOverview()?.stats?.nodes ?? 0}
                </Show>
              </td>
            </tr>
            <tr>
              <th>Connections</th>
              <td>
                <Show when={loaded()} fallback={<Skeleton class="h-4 w-10" />}>
                  {effectiveOverview()?.stats?.edges ?? 0}
                </Show>
              </td>
            </tr>
            <tr>
              <th>Version notes</th>
              <td>
                <Show when={loaded()} fallback={<Skeleton class="h-4 w-10" />}>
                  {effectiveOverview()?.stats?.claims ?? 0}
                </Show>
              </td>
            </tr>
            <tr>
              <th>Connected wikis</th>
              <td>
                <Show when={loaded()} fallback={<Skeleton class="h-4 w-8" />}>
                  {effectiveOverview()?.stats?.peers ?? 0}
                </Show>
              </td>
            </tr>
            <tr>
              <th>Interface</th>
              <td>Classic Vector 2022</td>
            </tr>
            <tr>
              <th>Engine</th>
              <td>GraphWiki</td>
            </tr>
          </tbody>
        </table>

        <p style={{ "font-size": "1.05em", "margin-top": "0.65rem" }}>
          <strong>{config().heroTitle}</strong> {config().heroSubtitle}
        </p>

        {/* Authentic ambox-notice quick-search callout */}
        <div class="ambox ambox-notice">
          <div class="ambox-title">Quick Lookup</div>
          <p style={{ margin: "0.2rem 0 0.55rem" }}>
            Search topics directly, or read <a href="/about">How it works</a> to learn how views and version notes work.
          </p>
          <form onSubmit={handleSearch} style={{ display: "flex", gap: "0.45rem", "flex-wrap": "wrap" }}>
            <div style={{ position: "relative", flex: "1 1 14rem", "min-width": "0" }}>
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: "0.65rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  display: "inline-flex",
                  color: "var(--color-placeholder)",
                  "pointer-events": "none",
                }}
              >
                <SearchIcon class="h-4 w-4" />
              </span>
              <input
                type="search"
                class="mw-input"
                style={{ width: "100%", "padding-left": "2rem", "box-sizing": "border-box" }}
                value={query()}
                onInput={(e) => setQuery(e.currentTarget.value)}
                placeholder={config().searchPlaceholder}
                aria-label="Search articles"
              />
            </div>
            <button type="submit" class="hybrid-btn hybrid-btn-primary">
              Search
            </button>
          </form>
        </div>

        {/* Clear float before solo Article of the Day */}
        <div style={{ clear: "both" }} />

        {/* Article of the Day — centered, distinct 3-zone Vector 2022 card with sharp real-article preview */}
        <div id="article-of-the-day" class="mx-auto w-full max-w-[46rem]" style={{ "margin-top": "1.5rem", "margin-bottom": "1.5rem" }}>
          <div class="mw-aotd-card">
            <div class="mw-aotd-header" style={{ "justify-content": "flex-start" }}>
              <span
                class="inline-flex items-center gap-1.5"
                style={{ "font-family": "var(--mw-mono-font)", "font-size": "0.72rem", "font-weight": "600", "letter-spacing": "0.08em", "text-transform": "uppercase", color: "var(--color-subtle)" }}
              >
                <span style={{ display: "inline-flex", color: "var(--color-progressive)" }}>
                  <FeaturedStarIcon class="h-3.5 w-3.5" />
                </span>
                Article of the Day
              </span>
            </div>

            <div class="mw-aotd-viewport">
              <Show when={articleOfTheDay()}>
                {(item) => (
                  <div class="mswiki-aotd-snippet-fade pointer-events-none select-none h-full px-6 py-5">
                    <div class="vector-page-titlebar">
                      <div
                        style={{
                          "font-family": "var(--mw-heading-font)",
                          "font-size": "1.95rem",
                          "font-weight": "400",
                          "line-height": "1.25",
                          color: "var(--color-emphasized)",
                        }}
                      >
                        {item().title}
                      </div>
                      <div class="vector-page-titlebar-meta">
                        <span class="hybrid-badge hybrid-badge-live">Live Wiki</span>
                        <Show when={item().entity_kind || (item().categories || [])[0]}>
                          {(label) => <span class="hybrid-badge hybrid-badge-docs">{label().replace(/_/g, " ")}</span>}
                        </Show>
                      </div>
                    </div>
                    <div class="vector-page-toolbar" aria-hidden="true">
                      <ul class="vector-menu-tabs">
                        <li class="selected"><span style={{ display: "inline-flex", "align-items": "center", padding: "0.45rem 0.05rem 0.4rem", "font-size": "0.84rem", "font-weight": "600", color: "var(--color-emphasized)", "border-bottom": "2px solid var(--border-color-progressive)" }}>Article</span></li>
                      </ul>
                      <ul class="vector-menu-tabs">
                        <li class="selected"><span style={{ display: "inline-flex", "align-items": "center", padding: "0.45rem 0.05rem 0.4rem", "font-size": "0.84rem", "font-weight": "600", color: "var(--color-emphasized)", "border-bottom": "2px solid var(--border-color-progressive)" }}>Read</span></li>
                      </ul>
                    </div>
                    <div class="mw-sitesub">From {config().siteName}</div>
                    <div class="mw-parser-output" innerHTML={item().rendered_html || ""} />
                  </div>
                )}
              </Show>

              <div
                aria-hidden={aotdWiped() ? "true" : "false"}
                class={`mswiki-aotd-curtain absolute inset-0 z-10 flex flex-col justify-center gap-3 px-6 py-5 ${
                  aotdWiped() ? "mswiki-aotd-curtain-wiped" : ""
                }`}
                style={{ "background-color": "var(--background-color-base)", "border-radius": "0" }}
              >
                <p
                  style={{
                    margin: "0",
                    "font-family": "var(--mw-heading-font)",
                    "font-size": "1.4rem",
                    "font-weight": "500",
                    color: "var(--color-subtle)",
                  }}
                >
                  Oh, what will it be today?
                </p>
                <div class="space-y-2.5 max-w-xl">
                  <Skeleton class="h-3.5 w-11/12" />
                  <Skeleton class="h-3.5 w-4/5" />
                  <Skeleton class="h-3.5 w-3/4" />
                </div>
              </div>
            </div>

            <div class="mw-aotd-footer">
              <Show
                when={formatFeaturedDate(articleOfTheDay()?.featured_date)}
                fallback={<Skeleton class="h-4 w-32" />}
              >
                {(label) => <span style={{ "font-size": "0.78rem", color: "var(--color-subtle)" }}>{label()}</span>}
              </Show>
              <Show when={articleOfTheDay()} fallback={<Skeleton class="h-8 w-[124px]" />}>
                {(item) => (
                  <a href={`/wiki/${encodeURIComponent(item().slug)}`} class="hybrid-btn hybrid-btn-primary">
                    Read article <ArrowRightIcon class="h-4 w-4" />
                  </a>
                )}
              </Show>
            </div>
          </div>
        </div>

        {/* Other Entries — Authentic Portal Boxes */}
        <h2 id="other-entries">Other Entries</h2>
        <div class="mw-portal-grid">
          <Show
            when={loaded()}
            fallback={
              <For each={[0, 1, 2, 3]}>
                {() => (
                  <div class="mw-portal-box min-h-[9.5rem]">
                    <div class="space-y-2">
                      <Skeleton class="h-[20px] w-24 rounded-full" />
                      <Skeleton class="h-5 w-3/4" />
                      <div class="space-y-1.5 pt-0.5">
                        <Skeleton class="h-3.5 w-full" />
                        <Skeleton class="h-3.5 w-5/6" />
                      </div>
                    </div>
                    <Skeleton class="h-3.5 w-14 mt-3" />
                  </div>
                )}
              </For>
            }
          >
            <For each={otherEntries()}>
              {(item: any) => (
                <a href={`/wiki/${encodeURIComponent(item.slug)}`} class="mw-portal-box min-h-[9.5rem]">
                  <div>
                    <Show when={(item.categories || [])[0]}>
                      {(cat) => <span class="hybrid-badge hybrid-badge-neutral" style={{ "margin-bottom": "0.35rem" }}>{cat()}</span>}
                    </Show>
                    <h3>{item.title}</h3>
                    <p class="line-clamp-2">{item.summary}</p>
                  </div>
                  <span style={{ "font-size": "0.8rem", color: "var(--color-link)", "font-weight": "600" }}>
                    Read &rarr;
                  </span>
                </a>
              )}
            </For>
          </Show>
        </div>

        {/* Topic Map — AFTER Other Entries, 20% -> 0% bottom-faded backdrop */}
        <h2 id="topic-map">Topic Map</h2>
        <div class="mw-topic-map-card p-5 sm:p-6">
          <TopicMapBackdrop />
          <div class="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-2.5 max-w-xl">
              <div style={{ "font-family": "var(--mw-heading-font)", "font-size": "1.2rem", "font-weight": "600", color: "var(--color-emphasized)" }}>
                See how topics connect
              </div>
              <p class="text-sm" style={{ margin: "0", color: "var(--color-subtle)" }}>
                Every article links directly to related systems and references. Jump around visually instead of digging
                through nested folders.
              </p>
              <div class="flex min-h-[22px] flex-wrap gap-1.5 pt-1">
                <Show
                  when={loaded()}
                  fallback={
                    <For each={[0, 1, 2, 3, 4]}>
                      {() => <Skeleton class="h-[22px] w-28 rounded-full" />}
                    </For>
                  }
                >
                  <For each={topicChips()}>
                    {(item: any) => (
                      <a
                        href={item.node_key ? `/explore?focus=${encodeURIComponent(item.node_key)}` : "/explore"}
                        class="hybrid-badge hybrid-badge-neutral"
                        style={{ "text-decoration": "none", background: "var(--background-color-base)" }}
                      >
                        {item.title}
                      </a>
                    )}
                  </For>
                </Show>
              </div>
            </div>
            <a href="/explore" class="hybrid-btn" style={{ "text-decoration": "none", "flex-shrink": "0" }}>
              <FocusIcon class="h-3.5 w-3.5" /> Open Article Explorer
            </a>
          </div>
        </div>

        {/* User-Reworded Colorful Federation Card */}
        <Show when={config().showFederationBanner}>
          <h2 id="connected-wikis">Connected Wikis</h2>
          <div style={{ "margin-top": "0.75rem" }}>
            <QuadBeamCard innerClass="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div class="space-y-1.5 max-w-xl">
                <div class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--color-subtle)" }}>
                  <GlobeIcon class="h-3.5 w-3.5" />
                  Connected Wikis
                </div>
                <div style={{ "font-family": "var(--mw-heading-font)", "font-size": "1.25rem", "font-weight": "600", color: "var(--color-emphasized)" }}>
                  Explore related community wikis
                </div>
                <p class="text-sm" style={{ margin: "0", color: "var(--color-subtle)" }}>
                  Follow links out to trusted sister wikis and technical guides without leaving the trail. Even if a page
                  moves on another site, its link here keeps working.
                </p>
              </div>
              <div class="flex flex-wrap gap-2 shrink-0">
                <a href="/about#federation" class="hybrid-btn hybrid-btn-primary" style={{ "text-decoration": "none" }}>
                  What is Federation?
                </a>
                <a href="/federation" class="hybrid-btn" style={{ "text-decoration": "none" }}>
                  View Connections
                </a>
              </div>
            </QuadBeamCard>
          </div>
        </Show>
      </div>
    </article>
  );
}
