import { useLocation, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { createSignal, For, onSettled, Show } from "solid-js";
import { AuthProvider, useAuth } from "../../ui-shared/auth-context.tsx";
import { ReadingPrefsProvider, useReadingPrefs } from "../../ui-shared/reading-prefs.tsx";
import { resolveSearchNavigation } from "../../ui-shared/wiki-helpers.ts";
import { BrandMark } from "../../ui-modern/components/ui/brand-mark.tsx";
import { BellIcon, MoonIcon, SearchIcon, SunIcon } from "../../ui-modern/components/ui/icons.tsx";
import { SiteConfigProvider, useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import { registerMsWikiWebMcp } from "../../ui-modern/lib/webmcp.ts";
import type { WikiSiteConfig } from "../../core/site-config.ts";
import { ClassicPageProvider, useClassicPage } from "../lib/classic-page-context.tsx";

function ClassicShellInner(props: {
  initialRelatedWikis?: Array<{ slug: string; display_name: string; base_url: string }>;
  initialTreePages?: Array<{ slug: string; title: string; category: string }>;
  children?: JSX.Element;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { config, demoMode, isDemoAdmin, demoHandle, hasDemoOverlay, demoRetentionDays, refreshConfig, setPreviewUi, applyLocalConfigState } = useSiteConfig();
  const { user, hasUsers, unreadCount, openAuthModal, exitDemoAdmin, logout } = useAuth();
  const { toc, currentSlug, rightRailExtra, leftExploreExtra } = useClassicPage();
  const {
    fontSize,
    setFontSize,
    widthPref,
    setWidthPref,
    colorPref,
    setColorPref,
    isDark,
    toggleQuickDark,
    stickyTables,
    setStickyTables,
  } = useReadingPrefs();

  const [sidebarTab, setSidebarTab] = createSignal<"toc" | "tree">("toc");

  const [searchQuery, setSearchQuery] = createSignal("");
  const [searchHits, setSearchHits] = createSignal<any[]>([]);
  const [searchOpen, setSearchOpen] = createSignal(false);
  const [treePages, setTreePages] = createSignal<Array<{ slug: string; title: string; category: string }> | null>(null);
  const [relatedWikis, setRelatedWikis] = createSignal<Array<{ slug: string; display_name: string; base_url: string }> | null>(null);
  const effectiveTreePages = () => treePages() ?? props.initialTreePages ?? [];
  const effectiveRelatedWikis = () => relatedWikis() ?? props.initialRelatedWikis ?? [];

  let searchInputRef: HTMLInputElement | undefined;
  let searchTimer: number | undefined;

  const applyColorMode = (pref: "system" | "light" | "dark") => {
    setColorPref(pref);
    void refreshConfig();
  };

  const applyFontSize = setFontSize;
  const applyWidth = setWidthPref;
  const applySticky = setStickyTables;

  const loadSidebarData = async () => {
    try {
      const needTree = props.initialTreePages === undefined;
      const needFed = props.initialRelatedWikis === undefined;
      if (!needTree && !needFed) return;
      const [ovRes, fedRes] = await Promise.all([
        needTree ? fetch("/api/v1/overview") : Promise.resolve(null),
        needFed ? fetch("/api/v1/federation/subscriptions?footer=1") : Promise.resolve(null),
      ]);
      if (ovRes?.ok) {
        const ov = await ovRes.json();
        const items = (ov.featured || []).map((p: any) => ({
          slug: p.slug,
          title: p.title,
          category: (p.categories || [])[0] || "Main",
        }));
        setTreePages(items);
      }
      if (fedRes?.ok) {
        const fd = await fedRes.json();
        setRelatedWikis(Array.isArray(fd.subscriptions) ? fd.subscriptions : []);
      }
    } catch {
      // ignore
    }
  };

  onSettled(() => {
    if (typeof window === "undefined") return;
    registerMsWikiWebMcp((to) => navigate(to));

    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef?.focus();
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    void loadSidebarData();
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleSearchInput = (val: string) => {
    setSearchQuery(val);
    if (typeof window === "undefined") return;
    window.clearTimeout(searchTimer);
    if (!val.trim()) {
      setSearchHits([]);
      setSearchOpen(false);
      return;
    }
    searchTimer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(val.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setSearchHits(data.results || []);
          setSearchOpen(true);
        }
      } catch {
        // ignore
      }
    }, 180);
  };

  const handleSearchSubmit = async (e: Event) => {
    e.preventDefault();
    const q = searchQuery().trim();
    if (!q) return;
    let results: any[] = [];
    const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      results = data.results || [];
    }
    setSearchOpen(false);
    navigate(resolveSearchNavigation(q, results));
  };

  const resetDemoOverlay = async () => {
    const res = await fetch("/api/v1/demo/overlay", { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      applyLocalConfigState({ config: data.config, overrides: {}, hasDemoOverlay: false });
      await refreshConfig();
    }
  };

  const isAdminOrDemo = () => user()?.role === "admin" || isDemoAdmin();

  const toggleQuickTheme = () => {
    toggleQuickDark();
    void refreshConfig();
  };

  return (
    <div
      class={`gw-classic-root vector-font-${fontSize()} ${widthPref() === "0" ? "vector-width-wide" : ""}`}
      data-sticky-tables={stickyTables() ? "on" : "off"}
      style={
        config().accentPrimary && config().accentPrimary !== "#005a9e"
          ? { "--gw-classic-accent": config().accentPrimary }
          : undefined
      }
    >
      <Show when={isDemoAdmin()}>
        <div class="gw-classic-demo-bar">
          <div class="gw-classic-demo-bar-inner">
            <div style={{ display: "flex", "align-items": "center", gap: "0.5rem", "flex-wrap": "wrap" }}>
              <span class="hybrid-badge hybrid-badge-warn">Demo Admin</span>
              <span>
                Signed in as <strong>{demoHandle() || "sandbox"}</strong> — private Demo Admin workspace (retained {demoRetentionDays()} days).
              </span>
            </div>
            <div style={{ display: "flex", "align-items": "center", gap: "0.75rem" }}>
              <a href="/admin?tab=appearance" style={{ color: "var(--color-link)", "font-weight": "600" }}>
                Customize &amp; Export Digest
              </a>
              <Show when={hasDemoOverlay()}>
                <button
                  type="button"
                  onClick={() => void resetDemoOverlay()}
                  style={{ background: "none", border: "0", color: "var(--color-subtle)", cursor: "pointer", "font-size": "inherit" }}
                >
                  Reset
                </button>
              </Show>
              <button
                type="button"
                onClick={() => void exitDemoAdmin()}
                style={{ background: "none", border: "0", color: "var(--color-subtle)", cursor: "pointer", "font-size": "inherit" }}
              >
                Exit demo
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* Authentic Vector 2022 Hybrid Top Bar */}
      <header class="hybrid-topbar" role="banner">
        <div class="hybrid-topbar-inner">
          <a class="hybrid-brand" href="/">
            <BrandMark preset={config().iconPreset} customSvg={config().customIconSvg} class="h-6 w-6" gradId="gw-classic-hdr" />
            <span>{config().siteName}</span>
            <span class="hybrid-brand-sub">Vector 2022</span>
          </a>

          <Show
            when={demoMode()}
            fallback={
              <nav class="hybrid-switcher" aria-label="Primary wiki switcher">
                <a
                  href="/"
                  class={`hybrid-switcher-link ${location.pathname === "/" || location.pathname.startsWith("/wiki/") ? "is-active" : ""}`}
                >
                  Wiki
                </a>
                <a
                  href="/explore"
                  class={`hybrid-switcher-link ${location.pathname.startsWith("/explore") ? "is-active" : ""}`}
                >
                  Explorer
                </a>
              </nav>
            }
          >
            <div class="hybrid-switcher gw-ui-switcher" role="group" aria-label="Switch web interface">
              <button
                type="button"
                aria-pressed="false"
                class="hybrid-switcher-link"
                onClick={() => setPreviewUi("modern")}
              >
                Modern
              </button>
              <button
                type="button"
                aria-pressed="true"
                class="hybrid-switcher-link is-active"
                onClick={() => setPreviewUi("classic")}
              >
                Classic
              </button>
            </div>
          </Show>

          <div class="hybrid-search-wrap">
            <form class="hybrid-search-form" onSubmit={handleSearchSubmit} role="search">
              <SearchIcon class="hybrid-search-icon" />
              <input
                ref={searchInputRef}
                class="hybrid-search-input"
                type="search"
                value={searchQuery()}
                onInput={(e) => handleSearchInput(e.currentTarget.value)}
                onFocus={() => {
                  if (searchHits().length > 0) setSearchOpen(true);
                }}
                onBlur={() => {
                  if (typeof window !== "undefined") window.setTimeout(() => setSearchOpen(false), 180);
                }}
                placeholder={config().searchPlaceholder || "Search Wiki…"}
                autocomplete="off"
                aria-label="Search wiki"
              />
              <kbd class="hybrid-kbd" aria-hidden="true">Ctrl K</kbd>
            </form>
            <Show when={searchOpen() && searchHits().length > 0}>
              <div class="hybrid-search-dropdown" role="listbox">
                <div class="hybrid-search-group-label">Articles ({searchHits().length})</div>
                <For each={searchHits().slice(0, 8)}>
                  {(hit) => (
                    <a
                      href={`/wiki/${encodeURIComponent(hit.slug)}`}
                      class="hybrid-search-hit"
                      onClick={() => setSearchOpen(false)}
                    >
                      <div class="hybrid-search-hit-head">
                        <span>{hit.title}</span>
                        <Show when={hit.is_disambiguation}>
                          <span class="hybrid-badge hybrid-badge-docs">Disambiguation</span>
                        </Show>
                        <Show when={hit.entity_kind && !hit.is_disambiguation}>
                          <span class="hybrid-badge hybrid-badge-neutral">{hit.entity_kind.replace(/_/g, " ")}</span>
                        </Show>
                      </div>
                      <Show when={hit.summary}>
                        <div class="hybrid-search-hit-snippet">{hit.summary}</div>
                      </Show>
                    </a>
                  )}
                </For>
                <Show when={searchHits().length >= 2 && searchQuery().trim()}>
                  <a
                    href={`/disambiguation/${encodeURIComponent(searchQuery().trim())}`}
                    class="hybrid-search-hit"
                    style={{ "border-top": "1px solid var(--border-color-muted)", color: "var(--color-link)", "font-weight": "600", "font-size": "0.8rem" }}
                    onClick={() => setSearchOpen(false)}
                  >
                    Disambiguate / see all matches for &ldquo;{searchQuery().trim()}&rdquo; &rarr;
                  </a>
                </Show>
              </div>
            </Show>
          </div>

          <div class="hybrid-actions">
            <a
              class="hybrid-btn hybrid-btn-primary"
              href="/wiki/New_Article?edit=1"
              onClick={(e) => {
                if (!user()) {
                  e.preventDefault();
                  openAuthModal(hasUsers() ? "login" : "register");
                }
              }}
            >
              + New
            </a>
            <button
              type="button"
              class="hybrid-icon-btn"
              onClick={toggleQuickTheme}
              title="Toggle light/dark theme"
              aria-label="Toggle light/dark theme"
            >
              <Show when={isDark()} fallback={<MoonIcon />}>
                <SunIcon />
              </Show>
            </button>
            <Show when={user()?.role === "admin"}>
              <a
                class="hybrid-icon-btn"
                href="/admin?tab=inbox"
                title="Admin notification inbox"
                aria-label="Admin notification inbox"
                style={{ position: "relative" }}
              >
                <BellIcon />
                <Show when={unreadCount() > 0}>
                  <span
                    style={{
                      position: "absolute",
                      top: "2px",
                      right: "2px",
                      "min-width": "14px",
                      height: "14px",
                      "border-radius": "999px",
                      background: "var(--color-warning)",
                      color: "#fff",
                      "font-size": "0.62rem",
                      "font-weight": "700",
                      display: "inline-flex",
                      "align-items": "center",
                      "justify-content": "center",
                      padding: "0 3px",
                    }}
                  >
                    {unreadCount()}
                  </span>
                </Show>
              </a>
            </Show>
            <Show when={isAdminOrDemo()}>
              <a class="hybrid-icon-btn" href="/admin" title="Admin Panel" aria-label="Admin Panel">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </a>
            </Show>
            <Show
              when={user()}
              fallback={
                <Show
                  when={isDemoAdmin()}
                  fallback={
                    <button type="button" class="hybrid-btn" onClick={() => openAuthModal(hasUsers() ? "login" : "register")}>
                      {demoMode() ? "Try Admin" : "Log in"}
                    </button>
                  }
                >
                  <button type="button" class="hybrid-btn" onClick={() => void exitDemoAdmin()}>
                    Exit demo
                  </button>
                </Show>
              }
            >
              {(u) => (
                <>
                  <span class="hybrid-badge hybrid-badge-neutral">{u().username}</span>
                  <button type="button" class="hybrid-btn" onClick={() => void logout()}>
                    Log out
                  </button>
                </>
              )}
            </Show>
          </div>
        </div>
      </header>

      {/* Authentic 3-Column Vector 2022 Card */}
      <div class="hybrid-container">
        <div class="hybrid-container-card">
          <div class="mw-page-container">
            <div class="mw-page-container-inner">
              {/* Left Sticky Column: Contents | Explore */}
              <aside class="vector-column-start" aria-label="Contents and navigation">
                <div class="vector-sidebar-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sidebarTab() === "toc" ? "true" : "false"}
                    class={`vector-sidebar-tab ${sidebarTab() === "toc" ? "is-active" : ""}`}
                    onClick={() => setSidebarTab("toc")}
                  >
                    Contents
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sidebarTab() === "tree" ? "true" : "false"}
                    class={`vector-sidebar-tab ${sidebarTab() === "tree" ? "is-active" : ""}`}
                    onClick={() => setSidebarTab("tree")}
                  >
                    Explore
                  </button>
                </div>

                <Show when={sidebarTab() === "toc"}>
                  <Show
                    when={toc().length > 0}
                    fallback={<p style={{ color: "var(--color-subtle)", "font-size": "0.8rem", margin: "0.4rem 0.25rem" }}>No headings on this page.</p>}
                  >
                    <ul class="vector-toc-list">
                      <li><a href="#top"><strong>(Top)</strong></a></li>
                      <For each={toc()}>
                        {(entry) => (
                          <li class={`vector-toc-level-${entry.level}`}>
                            <a href={`#${entry.id}`}>{entry.text}</a>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                </Show>

                <Show when={sidebarTab() === "tree"}>
                  <div class="mw-tree-ns">
                    <div class="mw-tree-ns-title">Navigation</div>
                    <ul class="mw-tree-list">
                      <li><a href="/" class={location.pathname === "/" ? "is-current" : ""}>Main Page</a></li>
                      <li><a href="/explore" class={location.pathname.startsWith("/explore") ? "is-current" : ""}>Article Explorer</a></li>
                      <li><a href="/disambiguation" class={location.pathname.startsWith("/disambiguation") ? "is-current" : ""}>Disambiguation</a></li>
                      <li><a href="/federation" class={location.pathname.startsWith("/federation") ? "is-current" : ""}>Connected Wikis</a></li>
                      <li><a href="/about" class={location.pathname.startsWith("/about") ? "is-current" : ""}>How it works</a></li>
                      <Show when={isAdminOrDemo()}>
                        <li><a href="/admin" class={location.pathname.startsWith("/admin") ? "is-current" : ""}>Admin Panel</a></li>
                      </Show>
                    </ul>
                  </div>

                  <Show when={leftExploreExtra()}>
                    {(renderFn) => <div class="mw-tree-ns">{renderFn()()}</div>}
                  </Show>

                  <Show when={effectiveTreePages().length > 0}>
                    <div class="mw-tree-ns">
                      <div class="mw-tree-ns-title">Featured Articles</div>
                      <ul class="mw-tree-list">
                        <For each={effectiveTreePages()}>
                          {(p) => (
                            <li>
                              <a
                                href={`/wiki/${encodeURIComponent(p.slug)}`}
                                class={currentSlug() === p.slug ? "is-current" : ""}
                                title={p.title}
                              >
                                {p.title}
                              </a>
                            </li>
                          )}
                        </For>
                      </ul>
                    </div>
                  </Show>
                </Show>
              </aside>

              {/* Center Column */}
              <main class="mw-content-container" id="content">
                {props.children}
              </main>

              {/* Right Sticky Appearance & Tools Rail */}
              <aside class="vector-column-end" aria-label="Appearance and tools">
                <section class="vector-rail-section">
                  <h2 class="vector-rail-heading">Appearance</h2>
                  <div class="vector-appearance-group">
                    <span class="vector-appearance-label">Text</span>
                    <div class="vector-appearance-options">
                      <label><input type="radio" name="mw-font-size" checked={fontSize() === "0"} onChange={() => applyFontSize("0")} /> Small</label>
                      <label><input type="radio" name="mw-font-size" checked={fontSize() === "1"} onChange={() => applyFontSize("1")} /> Standard</label>
                      <label><input type="radio" name="mw-font-size" checked={fontSize() === "2"} onChange={() => applyFontSize("2")} /> Large</label>
                    </div>
                  </div>
                  <div class="vector-appearance-group">
                    <span class="vector-appearance-label">Width</span>
                    <div class="vector-appearance-options">
                      <label><input type="radio" name="mw-width" checked={widthPref() === "1"} onChange={() => applyWidth("1")} /> Standard</label>
                      <label><input type="radio" name="mw-width" checked={widthPref() === "0"} onChange={() => applyWidth("0")} /> Wide</label>
                    </div>
                  </div>
                  <div class="vector-appearance-group">
                    <span class="vector-appearance-label">Color</span>
                    <div class="vector-appearance-options">
                      <label><input type="radio" name="mw-color" checked={colorPref() === "system"} onChange={() => applyColorMode("system")} /> Automatic</label>
                      <label><input type="radio" name="mw-color" checked={colorPref() === "light"} onChange={() => applyColorMode("light")} /> Light</label>
                      <label><input type="radio" name="mw-color" checked={colorPref() === "dark"} onChange={() => applyColorMode("dark")} /> Dark</label>
                    </div>
                  </div>
                  <div class="vector-appearance-group">
                    <label style={{ display: "inline-flex", "align-items": "center", gap: "0.4rem", "font-size": "0.8rem", cursor: "pointer" }}>
                      <input type="checkbox" checked={stickyTables()} onChange={(e) => applySticky(e.currentTarget.checked)} />
                      Sticky table headers
                    </label>
                  </div>
                </section>

                <section class="vector-rail-section">
                  <h2 class="vector-rail-heading">Tools</h2>
                  <ul class="vector-tools-list">
                    <li><a href="/">Main Page</a></li>
                    <li><a href="/explore">Article Explorer</a></li>
                    <li><a href="/disambiguation">Disambiguation</a></li>
                    <li><a href="/federation">Connected Wikis</a></li>
                    <li><a href="/about">How it works</a></li>
                    <li><a href="/.well-known/wiki-federation.json">Federation JSON</a></li>
                    <li><a href="/feeds/changes.rss">Changes RSS</a></li>
                    <Show when={isAdminOrDemo()}>
                      <li><a href="/admin">Admin Panel</a></li>
                    </Show>
                  </ul>
                </section>

                <Show when={rightRailExtra()}>
                  {(renderFn) => <section class="vector-rail-section">{renderFn()()}</section>}
                </Show>
              </aside>
            </div>
          </div>
        </div>
      </div>

      {/* Authentic Hybrid Footer */}
      <footer class="hybrid-footer" role="contentinfo">
        <div>
          <div>
            <strong>{config().siteName}</strong> &middot; Classic Vector 2022 web interface running on GraphWiki.
          </div>
          <div style={{ "margin-top": "0.25rem" }}>
            <a href="/about">How it works</a> &middot;{" "}
            <a href="/disambiguation">Disambiguation</a> &middot;{" "}
            <a href="/.well-known/wiki-federation.json">Federation v1.1 JSON</a> &middot;{" "}
            <a href="/feeds/uuid-map.atom">UUID Map Atom</a> &middot;{" "}
            <a href="/feeds/changes.rss">Changes RSS</a> &middot;{" "}
            <a href="/sitemap.xml">Sitemap</a>
          </div>
        </div>
        <Show when={effectiveRelatedWikis().length > 0}>
          <div>
            <p class="hybrid-footer-related-label">Related Wikis</p>
            <div class="hybrid-footer-links">
              <For each={effectiveRelatedWikis()}>
                {(w) => (
                  <a href={w.base_url} target="_blank" rel="noopener noreferrer">
                    {w.display_name}
                  </a>
                )}
              </For>
            </div>
          </div>
        </Show>
      </footer>
    </div>
  );
}

export function ClassicShell(props: {
  initialConfig?: Partial<WikiSiteConfig>;
  initialRelatedWikis?: Array<{ slug: string; display_name: string; base_url: string }>;
  initialTreePages?: Array<{ slug: string; title: string; category: string }>;
  useOuterProviders?: boolean;
  children?: JSX.Element;
}) {
  if (props.useOuterProviders) {
    return (
      <ClassicPageProvider>
        <ClassicShellInner initialRelatedWikis={props.initialRelatedWikis} initialTreePages={props.initialTreePages}>
          {props.children}
        </ClassicShellInner>
      </ClassicPageProvider>
    );
  }
  return (
    <SiteConfigProvider initialConfig={props.initialConfig}>
      <ReadingPrefsProvider>
        <AuthProvider>
          <ClassicPageProvider>
            <ClassicShellInner initialRelatedWikis={props.initialRelatedWikis} initialTreePages={props.initialTreePages}>
              {props.children}
            </ClassicShellInner>
          </ClassicPageProvider>
        </AuthProvider>
      </ReadingPrefsProvider>
    </SiteConfigProvider>
  );
}
