import { createSignal, For, onSettled, Show } from "solid-js";
import {
  ArrowRightIcon,
  Badge,
  BrandMark,
  Button,
  Card,
  GlobeIcon,
  LayersIcon,
  MoonIcon,
  QuadBeamCard,
  ShieldCheckIcon,
  SunIcon,
  TerminalIcon,
} from "@dev-centr/graphwiki/ui-modern";

const FEATURES = [
  {
    eyebrow: "Graph Projections",
    title: "Store once, browse many slices",
    body: "Canonical entities project into Abstraction, Implementation, Cloud & Interop, and Reference Source trees without duplicating pages.",
    icon: LayersIcon,
  },
  {
    eyebrow: "Multi-Database",
    title: "Cloudflare D1, Turso, or SQLite",
    body: "One async DbAdapter ships out of the box for Workers + D1, libSQL/Turso, and local Node 24 node:sqlite.",
    icon: TerminalIcon,
  },
  {
    eyebrow: "Federation v1.1",
    title: "Rename-safe cross-wiki links",
    body: "Permissionless UUID-map subscriptions (ETag/304), HMAC WebSub webhooks, Atom/RSS feeds, and scoped partner handshakes.",
    icon: GlobeIcon,
  },
  {
    eyebrow: "Config Digests",
    title: "Version-signed, diff-checked imports",
    body: "Export instance branding signed with engine + schema versions and a SHA-256 hash. Imports preview every allowed change and block incompatible keys.",
    icon: ShieldCheckIcon,
  },
];

const INSTALL_SNIPPET = `{
  "dependencies": {
    "@dev-centr/graphwiki": "github:dev-centr/graphwiki"
  }
}`;

export default function App(props: { demoUrl: string }) {
  const [dark, setDark] = createSignal(false);

  onSettled(() => {
    if (typeof document !== "undefined") {
      setDark(document.documentElement.classList.contains("dark"));
    }
  });

  const toggleTheme = () => {
    const next = !dark();
    setDark(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("graphwiki-theme", next ? "dark" : "light");
      } catch {
        // ignore
      }
    }
  };

  return (
    <div class="flex min-h-screen flex-col bg-[var(--surface-primary)] text-[var(--ink-primary)]">
      <header class="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/92 backdrop-blur-md">
        <div class="mswiki-container flex h-14 items-center justify-between gap-3">
          <a href="/" class="flex items-center gap-2.5 no-underline text-[var(--ink-primary)]">
            <BrandMark preset="graph-constellation" class="h-7 w-7" gradId="gw-mkt-hdr" />
            <span class="font-semibold tracking-tight text-sm" style={{ "font-family": "var(--font-display)" }}>
              GraphWiki
            </span>
          </a>

          <div class="flex items-center gap-2">
            <a href={props.demoUrl} target="_blank" rel="noopener noreferrer" class="no-underline hidden sm:inline-flex">
              <Button variant="ghost" size="sm">Live Demo</Button>
            </a>
            <a href="https://github.com/dev-centr/graphwiki" target="_blank" rel="noopener noreferrer" class="no-underline">
              <Button variant="outline" size="sm">GitHub ↗</Button>
            </a>
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle color theme">
              <Show when={dark()} fallback={<MoonIcon />}><SunIcon /></Show>
            </Button>
          </div>
        </div>
      </header>

      <main class="flex-1">
        {/* Hero */}
        <section class="mswiki-hero-wash border-b border-[var(--border-subtle)] py-14 sm:py-20">
          <div class="mswiki-container grid gap-10 lg:grid-cols-12 lg:items-center">
            <div class="lg:col-span-7 space-y-5">
              <div class="flex flex-wrap items-center gap-2">
                <Badge variant="default">Source-Available · Brand Guardian License 1.0</Badge>
                <Badge variant="outline">Brand-Neutral Engine</Badge>
              </div>
              <h1 class="text-4xl font-bold tracking-tight sm:text-5xl leading-[1.06]">
                A graph-powered wiki engine readers actually enjoy.
              </h1>
              <p class="max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
                Clean reader-first UI, isolated owner tooling, multi-backend SQL storage, rename-safe federation, and an
                interactive <strong>Demo Admin</strong> sandbox with version-signed config digests.
              </p>
              <div class="flex flex-wrap gap-3 pt-1">
                <a href={props.demoUrl} target="_blank" rel="noopener noreferrer" class="no-underline">
                  <Button size="lg">
                    Open Demo Wiki <ArrowRightIcon class="h-4 w-4" />
                  </Button>
                </a>
                <a href={`${props.demoUrl}/admin?tab=appearance`} target="_blank" rel="noopener noreferrer" class="no-underline">
                  <Button variant="secondary" size="lg">
                    Try Demo Admin Sandbox
                  </Button>
                </a>
              </div>
            </div>

            <div class="lg:col-span-5">
              <QuadBeamCard innerClass="space-y-3">
                <div class="eyebrow">Package Quick Start</div>
                <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                  <code>{INSTALL_SNIPPET}</code>
                </pre>
                <p class="text-xs text-[var(--ink-secondary)]">
                  Power custom wikis (like <strong>MSWiki</strong>) or attach optional extensions (like an{" "}
                  <strong>Antora 3 bridge</strong>) without tying core branding to any single ecosystem.
                </p>
              </QuadBeamCard>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section class="mswiki-container py-14 space-y-6">
          <div class="space-y-1.5">
            <div class="eyebrow">Architecture</div>
            <h2 class="text-2xl font-bold tracking-tight">Everything you need for a serious knowledge graph</h2>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <For each={FEATURES}>
              {(f) => {
                const Icon = f.icon;
                return (
                  <Card class="p-6 space-y-2.5">
                    <div class="eyebrow inline-flex items-center gap-1.5">
                      <Icon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      {f.eyebrow}
                    </div>
                    <h3 class="text-lg font-semibold tracking-tight">{f.title}</h3>
                    <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">{f.body}</p>
                  </Card>
                );
              }}
            </For>
          </div>
        </section>

        {/* Two Skins + Extensions */}
        <section class="mswiki-container pb-16">
          <Card class="p-6 sm:p-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div class="max-w-2xl space-y-2">
              <div class="eyebrow">Two UI Skins · Optional Extensions</div>
              <h2 class="text-2xl font-bold tracking-tight">Modern Fluent UI today, Classic Vector compatibility built in</h2>
              <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Ship with the approachable SolidJS 2.0 <strong>Modern</strong> skin for everyday readers, or switch to the
                <strong> Classic Vector (2022)</strong> token preset. Integrations such as Antora 3 plug in cleanly as
                optional <code>GraphWikiExtension</code> modules.
              </p>
            </div>
            <a href={`${props.demoUrl}/admin?tab=appearance`} target="_blank" rel="noopener noreferrer" class="no-underline shrink-0">
              <Button variant="verified">Preview Skins &amp; Digest Export →</Button>
            </a>
          </Card>
        </section>
      </main>

      <footer class="border-t border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 py-8">
        <div class="mswiki-container flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-[var(--ink-secondary)]">
          <div class="flex items-center gap-2">
            <BrandMark preset="graph-constellation" class="h-5 w-5" gradId="gw-mkt-ftr" />
            <span class="font-semibold text-[var(--ink-primary)]">GraphWiki</span>
            <span>· Brand Guardian License 1.0</span>
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1">
            <a href="https://antora-supplemental.org" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent-primary)]">Antora Supplemental</a>
            <a href="https://connectome-fs.github.io" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent-primary)]">ConnectomeFS</a>
            <a href="https://desktop-tooling.github.io" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent-primary)]">Desktop Tooling</a>
            <a href="https://hci-nerdz.github.io" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent-primary)]">HCI Nerdz</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
