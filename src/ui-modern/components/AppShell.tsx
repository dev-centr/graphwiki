import * as Dialog from "@kobalte/core/dialog";
import { useLocation, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, For, onSettled, Show } from "solid-js";
import type { WikiSiteConfig } from "../../core/site-config.ts";
import { AuthProvider, useAuth } from "../../ui-shared/auth-context.tsx";
import { ReadingPrefsProvider, useReadingPrefs } from "../../ui-shared/reading-prefs.tsx";
import { resolveSearchNavigation } from "../../ui-shared/wiki-helpers.ts";
import { SiteConfigProvider, useSiteConfig } from "../lib/site-config-context.tsx";
import { registerMsWikiWebMcp } from "../lib/webmcp.ts";
import { Badge } from "./ui/badge.tsx";
import { BrandMark } from "./ui/brand-mark.tsx";
import { Button } from "./ui/button.tsx";
import {
  BellIcon,
  CloseIcon,
  GlobeIcon,
  GraphIcon,
  MenuIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SlidersIcon,
  SunIcon,
  TerminalIcon,
} from "./ui/icons.tsx";

export { useAuth };

function AppShellInner(props: {
  initialRelatedWikis?: Array<{ slug: string; display_name: string; base_url: string; prefix: string }>;
  children?: JSX.Element;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { config, demoMode, isDemoAdmin, demoHandle, hasDemoOverlay, demoRetentionDays, refreshConfig, setPreviewUi, applyLocalConfigState } = useSiteConfig();
  const { user, hasUsers, unreadCount, openAuthModal, exitDemoAdmin, logout } = useAuth();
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

  const [prefsOpen, setPrefsOpen] = createSignal(false);
  const [relatedWikis, setRelatedWikis] = createSignal<Array<{ slug: string; display_name: string; base_url: string; prefix: string }> | null>(null);
  const effectiveRelatedWikis = () => relatedWikis() ?? props.initialRelatedWikis ?? [];

  const [searchOpen, setSearchOpen] = createSignal(false);
  const [searchQuery, setSearchQuery] = createSignal("");
  const [searchResults, setSearchResults] = createSignal<any[]>([]);
  const [searching, setSearching] = createSignal(false);

  const navLinks = [
    { href: "/", label: "Compendium", match: (p: string) => p === "/" || p.startsWith("/wiki/") },
    { href: "/explore", label: "Article Explorer", icon: GraphIcon, match: (p: string) => p.startsWith("/explore") },
    { href: "/federation", label: "Federation", icon: GlobeIcon, match: (p: string) => p.startsWith("/federation") },
    { href: "/about", label: "How it works", match: (p: string) => p.startsWith("/about") },
  ];

  const [visibleCount, setVisibleCount] = createSignal(navLinks.length);
  const [searchMode, setSearchMode] = createSignal<"full" | "compact" | "icon">("full");
  const [menuOpen, setMenuOpen] = createSignal(false);

  let headerRowRef: HTMLDivElement | undefined;
  let brandRef: HTMLAnchorElement | undefined;
  let rightOtherRef: HTMLDivElement | undefined;
  let measureRef: HTMLDivElement | undefined;

  const recomputeNav = () => {
    if (typeof window === "undefined") return;
    if (!headerRowRef || !brandRef || !rightOtherRef || !measureRef) return;
    const kids = Array.from(measureRef.children) as HTMLElement[];
    if (kids.length === 0) return;
    const widths = kids.map((el) => el.offsetWidth);
    const gap = 4;
    const totalAll = widths.reduce((sum, w, idx) => sum + w + (idx > 0 ? gap : 0), 0);
    const rowStyle = window.getComputedStyle(headerRowRef);
    const padX = (parseFloat(rowStyle.paddingLeft) || 0) + (parseFloat(rowStyle.paddingRight) || 0);
    const innerWidth = headerRowRef.clientWidth - padX;

    const SEARCH_FULL_W = 208;
    const SEARCH_COMPACT_W = 144;
    const SEARCH_ICON_W = 36;
    const SEARCH_GAP = 8;
    const HAMBURGER_W = 44;
    const baseFree = innerWidth - brandRef.offsetWidth - rightOtherRef.offsetWidth - 44;
    const avail = (searchW: number, hasMenu: boolean) => baseFree - (searchW + SEARCH_GAP) - (hasMenu ? HAMBURGER_W : 0);

    if (totalAll <= avail(SEARCH_FULL_W, false)) {
      setSearchMode("full");
      setVisibleCount(widths.length);
      setMenuOpen(false);
      return;
    }
    if (totalAll <= avail(SEARCH_COMPACT_W, false)) {
      setSearchMode("compact");
      setVisibleCount(widths.length);
      setMenuOpen(false);
      return;
    }
    if (totalAll <= avail(SEARCH_ICON_W, false)) {
      setSearchMode("icon");
      setVisibleCount(widths.length);
      setMenuOpen(false);
      return;
    }

    setSearchMode("icon");
    const budget = avail(SEARCH_ICON_W, true);
    let used = 0;
    let fit = 0;
    for (let i = 0; i < widths.length; i++) {
      const add = widths[i] + (i > 0 ? gap : 0);
      if (used + add <= budget) {
        used += add;
        fit = i + 1;
      } else {
        break;
      }
    }
    setVisibleCount(fit);
  };

  createEffect(
    () => location.pathname,
    () => {
      setMenuOpen(false);
      setPrefsOpen(false);
    }
  );

  const resetDemoOverlay = async () => {
    const res = await fetch("/api/v1/demo/overlay", { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      applyLocalConfigState({ config: data.config, overrides: {}, hasDemoOverlay: false });
    }
  };

  const loadRelatedWikis = async () => {
    try {
      const res = await fetch("/api/v1/federation/subscriptions?footer=1");
      if (res.ok) {
        const data = await res.json();
        setRelatedWikis(Array.isArray(data.subscriptions) ? data.subscriptions : []);
      }
    } catch {
      // ignore
    }
  };

  onSettled(() => {
    if (typeof document !== "undefined") {
      registerMsWikiWebMcp((to) => navigate(to));
      const onKey = (e: KeyboardEvent) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          setSearchOpen(true);
        } else if (e.key === "Escape") {
          setMenuOpen(false);
          setPrefsOpen(false);
        }
      };
      window.addEventListener("keydown", onKey);
      let disposed = false;
      recomputeNav();
      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => recomputeNav()) : null;
      if (ro) {
        if (headerRowRef) ro.observe(headerRowRef);
        if (rightOtherRef) ro.observe(rightOtherRef);
      }
      if (document.fonts && typeof document.fonts.ready?.then === "function") {
        void document.fonts.ready.then(() => {
          if (!disposed) recomputeNav();
        });
      }
      if (props.initialRelatedWikis === undefined) {
        void loadRelatedWikis();
      }
      return () => {
        disposed = true;
        window.removeEventListener("keydown", onKey);
        ro?.disconnect();
      };
    }
  });

  const toggleTheme = () => {
    toggleQuickDark();
    void refreshConfig();
  };

  const handleQuickSearchSubmit = async (e: Event) => {
    e.preventDefault();
    const q = searchQuery().trim();
    if (!q) return;
    let results = searchResults();
    if (results.length === 0) {
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`);
        if (res.ok) results = (await res.json()).results || [];
      } catch {
        // ignore
      }
    }
    setSearchOpen(false);
    navigate(resolveSearchNavigation(q, results));
  };

  const runSearch = async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q.trim())}`);
      if (res.ok) setSearchResults((await res.json()).results || []);
    } finally {
      setSearching(false);
    }
  };

  const hiddenLinks = () => navLinks.slice(visibleCount());
  const hasActiveHidden = () => hiddenLinks().some((item) => item.match(location.pathname));

  return (
    <div class="flex min-h-screen flex-col bg-[var(--surface-primary)] text-[var(--ink-primary)]">
        <Show when={isDemoAdmin()}>
          <div class="border-b border-[var(--accent-advisory)]/35 bg-[var(--accent-advisory-soft)] text-[var(--ink-primary)]">
            <div class="mswiki-container flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
              <div class="flex flex-wrap items-center gap-2">
                <Badge variant="undocumented">Demo Admin</Badge>
                <span>
                  Signed in as <strong>{demoHandle() || "sandbox"}</strong> — private Demo Admin workspace (retained {demoRetentionDays()} days).
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <a href="/admin?tab=appearance" class="font-medium text-[var(--accent-primary)] hover:underline no-underline">
                  Customize &amp; Export Digest
                </a>
                <Show when={hasDemoOverlay()}>
                  <button type="button" onClick={() => void resetDemoOverlay()} class="cursor-pointer text-[var(--ink-secondary)] hover:underline">
                    Reset
                  </button>
                </Show>
                <button type="button" onClick={() => void exitDemoAdmin()} class="cursor-pointer text-[var(--ink-secondary)] hover:underline">
                  Exit demo
                </button>
              </div>
            </div>
          </div>
        </Show>

        <header class="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/92 backdrop-blur-md">
          <div ref={headerRowRef} class="mswiki-container relative flex h-14 items-center justify-between gap-3">
            <div class="flex min-w-0 flex-1 items-center gap-4">
              <a ref={brandRef} href="/" class="flex items-center gap-2.5 shrink-0 no-underline text-[var(--ink-primary)]">
                <BrandMark preset={config().iconPreset} customSvg={config().customIconSvg} class="h-7 w-7" gradId="gw-hdr-bg" />
                <div class="flex flex-col leading-none">
                  <span class="font-semibold tracking-tight text-sm" style={{ "font-family": "var(--font-display)" }}>
                    {config().siteName}
                  </span>
                  <Show when={config().eyebrowText}>
                    <span class="text-[0.65rem] text-[var(--ink-muted)] font-mono uppercase">{config().eyebrowText}</span>
                  </Show>
                </div>
              </a>

              <nav class="flex min-w-0 flex-1 items-center gap-1 overflow-hidden" aria-label="Primary navigation">
                <For each={navLinks.slice(0, visibleCount())}>
                  {(item) => {
                    const active = () => item.match(location.pathname);
                    return (
                      <a
                        href={item.href}
                        class={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-1.5 text-sm font-medium no-underline transition-colors ${
                          active()
                            ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        <Show when={item.icon}>{(Icon) => { const C = Icon(); return <C class="h-3.5 w-3.5 shrink-0" />; }}</Show>
                        {item.label}
                      </a>
                    );
                  }}
                </For>
              </nav>
            </div>

            <div
              ref={measureRef}
              aria-hidden="true"
              class="pointer-events-none invisible absolute top-0 left-0 -z-10 flex h-0 items-center gap-1 overflow-hidden whitespace-nowrap"
            >
              <For each={navLinks}>
                {(item) => (
                  <span class="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-1.5 text-sm font-medium">
                    <Show when={item.icon}>{(Icon) => { const C = Icon(); return <C class="h-3.5 w-3.5 shrink-0" />; }}</Show>
                    {item.label}
                  </span>
                )}
              </For>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <Show when={searchMode() === "full"}>
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  class="inline-flex h-8 w-52 items-center justify-between rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 text-xs text-[var(--ink-muted)] hover:border-[var(--border-strong)] cursor-pointer transition-colors"
                  aria-label="Open quick search"
                >
                  <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <SearchIcon class="h-3.5 w-3.5" />
                    Search wiki…
                  </span>
                  <kbd class="rounded border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-1 py-0.5 text-[0.65rem]">Ctrl K</kbd>
                </button>
              </Show>

              <Show when={searchMode() === "compact"}>
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  class="inline-flex h-8 w-36 items-center justify-between rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 text-xs text-[var(--ink-muted)] hover:border-[var(--border-strong)] cursor-pointer transition-colors"
                  aria-label="Open quick search"
                >
                  <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <SearchIcon class="h-3.5 w-3.5" />
                    Search…
                  </span>
                  <kbd class="rounded border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-1 py-0.5 text-[0.65rem]">Ctrl K</kbd>
                </button>
              </Show>

              <Show when={searchMode() === "icon"}>
                <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)} aria-label="Search">
                  <SearchIcon />
                </Button>
              </Show>

              <div ref={rightOtherRef} class="flex shrink-0 items-center gap-2">
                <a
                  href="/wiki/New_Article?edit=1"
                  onClick={(e) => {
                    if (!user()) {
                      e.preventDefault();
                      openAuthModal(hasUsers() ? "login" : "register");
                    }
                  }}
                  class="no-underline hidden sm:inline-flex"
                >
                  <Button size="sm" class="h-8 gap-1 px-2.5 text-xs">
                    <PlusIcon class="h-3.5 w-3.5" /> New
                  </Button>
                </a>

                <Show when={demoMode()}>
                  <div
                    class="gw-ui-switcher hidden md:inline-flex items-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5 text-[0.7rem] font-medium"
                    role="group"
                    aria-label="Switch web interface"
                  >
                    <button
                      type="button"
                      aria-pressed="true"
                      onClick={() => setPreviewUi("modern")}
                      class="cursor-pointer rounded-[calc(var(--radius-control)-2px)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[var(--accent-primary)] shadow-soft-sm"
                    >
                      Modern
                    </button>
                    <button
                      type="button"
                      aria-pressed="false"
                      onClick={() => setPreviewUi("classic")}
                      class="cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-0.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    >
                      Classic
                    </button>
                  </div>
                </Show>

                <Show when={user()?.role === "admin" || isDemoAdmin()}>
                  <a
                    href="/admin"
                    class={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-xs font-medium no-underline transition-colors ${
                      location.pathname.startsWith("/admin") || location.pathname.startsWith("/pipeline")
                        ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <TerminalIcon class="h-3.5 w-3.5 shrink-0" />
                    <span class="hidden sm:inline">{isDemoAdmin() ? "Demo Admin" : "Admin"}</span>
                  </a>
                </Show>

                <Show when={user()?.role === "admin"}>
                  <a
                    href="/admin?tab=inbox"
                    class="relative inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                    title="Admin notification inbox"
                  >
                    <BellIcon />
                    <Show when={unreadCount() > 0}>
                      <span class="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-advisory)] px-1 text-[0.62rem] font-bold text-white">
                        {unreadCount()}
                      </span>
                    </Show>
                  </a>
                </Show>

                <div class="relative">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setMenuOpen(false);
                      setPrefsOpen((o) => !o);
                    }}
                    aria-label="Reading preferences"
                    aria-expanded={prefsOpen() ? "true" : "false"}
                    aria-controls="gw-reading-prefs-popover"
                    title="Reading preferences"
                  >
                    <SlidersIcon />
                  </Button>

                  <Show when={prefsOpen()}>
                    <div class="fixed inset-0 z-40" onClick={() => setPrefsOpen(false)} aria-hidden="true" />
                    <div
                      id="gw-reading-prefs-popover"
                      role="dialog"
                      aria-label="Reading preferences"
                      class="absolute right-0 top-[2.6rem] z-50 w-64 rounded-[var(--radius-card)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-dialog)] space-y-3.5 text-xs"
                    >
                      <div class="eyebrow">Reading Preferences</div>

                      <div class="space-y-1.5">
                        <div class="font-medium text-[var(--ink-secondary)]">Text size</div>
                        <div class="grid grid-cols-3 gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5">
                          <For each={[{ v: "0" as const, l: "Small" }, { v: "1" as const, l: "Standard" }, { v: "2" as const, l: "Large" }]}>
                            {(opt) => (
                              <button
                                type="button"
                                aria-pressed={fontSize() === opt.v ? "true" : "false"}
                                onClick={() => setFontSize(opt.v)}
                                class={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-1 text-[0.72rem] font-medium transition-colors ${
                                  fontSize() === opt.v
                                    ? "bg-[var(--surface-elevated)] text-[var(--accent-primary)] shadow-soft-sm"
                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                }`}
                              >
                                {opt.l}
                              </button>
                            )}
                          </For>
                        </div>
                      </div>

                      <div class="space-y-1.5">
                        <div class="font-medium text-[var(--ink-secondary)]">Page width</div>
                        <div class="grid grid-cols-2 gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5">
                          <For each={[{ v: "1" as const, l: "Standard" }, { v: "0" as const, l: "Wide" }]}>
                            {(opt) => (
                              <button
                                type="button"
                                aria-pressed={widthPref() === opt.v ? "true" : "false"}
                                onClick={() => setWidthPref(opt.v)}
                                class={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-1 text-[0.72rem] font-medium transition-colors ${
                                  widthPref() === opt.v
                                    ? "bg-[var(--surface-elevated)] text-[var(--accent-primary)] shadow-soft-sm"
                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                }`}
                              >
                                {opt.l}
                              </button>
                            )}
                          </For>
                        </div>
                      </div>

                      <div class="space-y-1.5">
                        <div class="font-medium text-[var(--ink-secondary)]">Color mode</div>
                        <div class="grid grid-cols-3 gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-0.5">
                          <For each={[{ v: "system" as const, l: "Auto" }, { v: "light" as const, l: "Light" }, { v: "dark" as const, l: "Dark" }]}>
                            {(opt) => (
                              <button
                                type="button"
                                aria-pressed={colorPref() === opt.v ? "true" : "false"}
                                onClick={() => {
                                  setColorPref(opt.v);
                                  void refreshConfig();
                                }}
                                class={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-1 text-[0.72rem] font-medium transition-colors ${
                                  colorPref() === opt.v
                                    ? "bg-[var(--surface-elevated)] text-[var(--accent-primary)] shadow-soft-sm"
                                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                                }`}
                              >
                                {opt.l}
                              </button>
                            )}
                          </For>
                        </div>
                      </div>

                      <label class="flex items-center gap-2 pt-1 border-t border-[var(--border-subtle)] text-[var(--ink-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={stickyTables()}
                          onChange={(e) => setStickyTables(e.currentTarget.checked)}
                        />
                        Sticky table headers
                      </label>
                    </div>
                  </Show>
                </div>

                <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle color theme" title="Toggle light/dark mode">
                  <Show when={isDark()} fallback={<MoonIcon />}>
                    <SunIcon />
                  </Show>
                </Button>

                <Show
                  when={user()}
                  fallback={
                    <Show
                      when={isDemoAdmin()}
                      fallback={
                        <Button variant="secondary" size="sm" onClick={() => openAuthModal(hasUsers() ? "login" : "register")}>
                          {demoMode() ? "Try Admin" : "Sign in"}
                        </Button>
                      }
                    >
                      <Button variant="ghost" size="sm" onClick={() => void exitDemoAdmin()}>
                        Exit demo
                      </Button>
                    </Show>
                  }
                >
                  {(u) => (
                    <div class="flex items-center gap-1.5">
                      <Badge variant={u().role === "admin" ? "verified" : "outline"} class="hidden sm:inline-flex">
                        {u().username}
                      </Badge>
                      <Button variant="ghost" size="sm" onClick={logout}>
                        Sign out
                      </Button>
                    </div>
                  )}
                </Show>
              </div>

              <Show when={hiddenLinks().length > 0}>
                <Button
                  variant="ghost"
                  size="icon"
                  class="relative"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-label={menuOpen() ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={menuOpen() ? "true" : "false"}
                  aria-controls="gw-overflow-nav"
                >
                  <Show when={menuOpen()} fallback={<MenuIcon />}>
                    <CloseIcon />
                  </Show>
                  <Show when={hasActiveHidden() && !menuOpen()}>
                    <span aria-hidden="true" class="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                  </Show>
                </Button>
              </Show>
            </div>

            <Show when={menuOpen() && hiddenLinks().length > 0}>
              <div class="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} aria-hidden="true" />
              <div
                id="gw-overflow-nav"
                role="menu"
                class="absolute right-4 sm:right-6 top-[3.75rem] z-50 w-60 rounded-[var(--radius-card)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-2 shadow-[var(--shadow-dialog)]"
              >
                <div class="eyebrow px-3 py-1.5">{visibleCount() > 0 ? "More" : "Navigation"}</div>
                <div class="flex flex-col gap-0.5">
                  <For each={hiddenLinks()}>
                    {(item) => (
                      <a
                        href={item.href}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        class={`flex items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium no-underline transition-colors ${
                          item.match(location.pathname)
                            ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        <Show when={item.icon}>{(Icon) => { const C = Icon(); return <C class="h-4 w-4 shrink-0" />; }}</Show>
                        {item.label}
                      </a>
                    )}
                  </For>
                </div>
                <Show when={demoMode()}>
                  <div class="mt-2 border-t border-[var(--border-subtle)] pt-2">
                    <div class="eyebrow px-3 py-1">Interface</div>
                    <div class="grid grid-cols-2 gap-1 px-2">
                      <button
                        type="button"
                        aria-pressed="true"
                        onClick={() => {
                          setPreviewUi("modern");
                          setMenuOpen(false);
                        }}
                        class="cursor-pointer rounded-[var(--radius-control)] bg-[var(--accent-primary-soft)] px-2 py-1.5 text-xs font-medium text-[var(--accent-primary)]"
                      >
                        Modern
                      </button>
                      <button
                        type="button"
                        aria-pressed="false"
                        onClick={() => {
                          setPreviewUi("classic");
                          setMenuOpen(false);
                        }}
                        class="cursor-pointer rounded-[var(--radius-control)] bg-[var(--surface-muted)] px-2 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        Classic
                      </button>
                    </div>
                  </div>
                </Show>
              </div>
            </Show>
          </div>
        </header>

        <main class="flex-1">{props.children}</main>

        <footer class="mt-16 border-t border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 py-10">
          <div class="mswiki-container flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div class="max-w-lg space-y-2">
              <div class="flex items-center gap-2">
                <BrandMark preset={config().iconPreset} customSvg={config().customIconSvg} class="h-5 w-5" gradId="gw-ftr-bg" />
                <span class="text-sm font-semibold">{config().siteName}</span>
                <Show when={config().eyebrowText}>
                  <Badge variant="outline">{config().eyebrowText}</Badge>
                </Show>
              </div>
              <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">{config().footerDisclaimer}</p>
              <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <a href="/about" class="text-[var(--ink-muted)] hover:text-[var(--accent-primary)]">How it works</a>
                <a href="/disambiguation" class="text-[var(--ink-muted)] hover:text-[var(--accent-primary)]">Disambiguation</a>
                <a href="/.well-known/wiki-federation.json" class="text-[var(--ink-muted)] hover:text-[var(--accent-primary)]">Federation v1.1 JSON</a>
                <a href="/feeds/uuid-map.atom" class="text-[var(--ink-muted)] hover:text-[var(--accent-primary)]">UUID Map Atom</a>
                <a href="/feeds/changes.rss" class="text-[var(--ink-muted)] hover:text-[var(--accent-primary)]">Changes RSS</a>
                <a href="/sitemap.xml" class="text-[var(--ink-muted)] hover:text-[var(--accent-primary)]">sitemap.xml</a>
              </div>
            </div>
            <Show when={effectiveRelatedWikis().length > 0}>
              <div class="space-y-1">
                <div class="eyebrow">Related Wikis</div>
                <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
                  <For each={effectiveRelatedWikis()}>
                    {(w) => (
                      <a href={w.base_url} target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent-primary)]">
                        {w.display_name}
                      </a>
                    )}
                  </For>
                </div>
                <Show when={demoMode()}>
                  <div class="mt-2 border-t border-[var(--border-subtle)] pt-2">
                    <div class="eyebrow px-3 py-1">Interface</div>
                    <div class="grid grid-cols-2 gap-1 px-2">
                      <button
                        type="button"
                        aria-pressed="true"
                        onClick={() => {
                          setPreviewUi("modern");
                          setMenuOpen(false);
                        }}
                        class="cursor-pointer rounded-[var(--radius-control)] bg-[var(--accent-primary-soft)] px-2 py-1.5 text-xs font-medium text-[var(--accent-primary)]"
                      >
                        Modern
                      </button>
                      <button
                        type="button"
                        aria-pressed="false"
                        onClick={() => {
                          setPreviewUi("classic");
                          setMenuOpen(false);
                        }}
                        class="cursor-pointer rounded-[var(--radius-control)] bg-[var(--surface-muted)] px-2 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        Classic
                      </button>
                    </div>
                  </div>
                </Show>
              </div>
            </Show>
          </div>
        </footer>

        {/* Quick Search Modal (no blue focus outline box) */}
        <Dialog.Root open={searchOpen()} onOpenChange={setSearchOpen}>
          <Dialog.Portal>
            <Dialog.Overlay class="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
            <div class="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
              <Dialog.Content class="w-full max-w-xl rounded-[var(--radius-panel)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-dialog)] focus:outline-none focus-visible:outline-none">
                <form onSubmit={(e) => void handleQuickSearchSubmit(e)} class="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <SearchIcon class="h-4 w-4 text-[var(--ink-muted)]" />
                  <input
                    type="search"
                    value={searchQuery()}
                    onInput={(e) => void runSearch(e.currentTarget.value)}
                    placeholder={config().searchPlaceholder}
                    class="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus-visible:outline-none"
                    autofocus
                  />
                  <Dialog.CloseButton class="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer" aria-label="Close search">
                    <CloseIcon />
                  </Dialog.CloseButton>
                </form>
                <div class="mt-3 max-h-80 overflow-y-auto space-y-1.5 mswiki-scroll-clean">
                  <Show when={searching()}><p class="p-2 text-xs text-[var(--ink-muted)]">Searching…</p></Show>
                  <Show when={!searching() && searchQuery() && searchResults().length === 0}>
                    <div class="p-2 text-xs text-[var(--ink-muted)] space-y-1.5">
                      <p class="m-0">No matching articles found.</p>
                      <a
                        href={`/disambiguation/${encodeURIComponent(searchQuery().trim())}`}
                        onClick={() => setSearchOpen(false)}
                        class="inline-block font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        Look up or create &ldquo;{searchQuery().trim()}&rdquo; &rarr;
                      </a>
                    </div>
                  </Show>
                  <For each={searchResults()}>
                    {(item) => (
                      <a
                        href={`/wiki/${encodeURIComponent(item.slug)}`}
                        onClick={() => setSearchOpen(false)}
                        class="block rounded-[var(--radius-control)] border border-transparent p-2.5 no-underline hover:border-[var(--border-subtle)] hover:bg-[var(--surface-muted)]"
                      >
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-sm font-medium text-[var(--ink-primary)]">{item.title}</span>
                          <div class="flex items-center gap-1.5">
                            <Show when={item.is_disambiguation}>
                              <Badge variant="default">Disambiguation</Badge>
                            </Show>
                            <Show when={item.entity_kind && !item.is_disambiguation}><Badge variant="outline">{item.entity_kind}</Badge></Show>
                          </div>
                        </div>
                        <p class="mt-0.5 line-clamp-2 text-xs text-[var(--ink-secondary)]">{item.summary}</p>
                      </a>
                    )}
                  </For>
                  <Show when={!searching() && searchQuery().trim() && searchResults().length >= 2}>
                    <div class="border-t border-[var(--border-subtle)] pt-2 px-1">
                      <a
                        href={`/disambiguation/${encodeURIComponent(searchQuery().trim())}`}
                        onClick={() => setSearchOpen(false)}
                        class="block rounded-[var(--radius-control)] px-2.5 py-2 text-xs font-medium text-[var(--accent-primary)] no-underline hover:bg-[var(--accent-primary-soft)]"
                      >
                        Disambiguate / view all matches for &ldquo;{searchQuery().trim()}&rdquo; &rarr;
                      </a>
                    </div>
                  </Show>
                </div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
  );
}

export function AppShell(props: {
  initialConfig?: Partial<WikiSiteConfig>;
  initialRelatedWikis?: Array<{ slug: string; display_name: string; base_url: string; prefix: string }>;
  useOuterProviders?: boolean;
  children?: JSX.Element;
}) {
  if (props.useOuterProviders) {
    return <AppShellInner initialRelatedWikis={props.initialRelatedWikis}>{props.children}</AppShellInner>;
  }
  return (
    <SiteConfigProvider initialConfig={props.initialConfig}>
      <ReadingPrefsProvider>
        <AuthProvider>
          <AppShellInner initialRelatedWikis={props.initialRelatedWikis}>{props.children}</AppShellInner>
        </AuthProvider>
      </ReadingPrefsProvider>
    </SiteConfigProvider>
  );
}
