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
  PipelineWorkbench,
  QuadBeamCard,
  ShieldCheckIcon,
  SunIcon,
  TerminalIcon,
} from "@dev-centr/graphwiki/ui-modern";

type MarketingTab = "overview" | "pipeline" | "architecture" | "federation";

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

const ARCH_CARDS = [
  {
    eyebrow: "Projection Rules",
    title: "Multi-slice hierarchy projections",
    body: "Tier-1 Entry-Point anchors keep global trees readable. Contextual edges (depends_on, conflicts_with, supersedes) stay quiet in slice trees and light up immediately inside the node-centric Ego-Graph Vantage panel.",
  },
  {
    eyebrow: "Verification & Scope",
    title: "Build- and version-scoped provenance",
    body: "Attach observations directly to entities with explicit version/build scope, author verification tier, and reproducible CLI snippets — replacing buried forum threads.",
  },
  {
    eyebrow: "Clean Reader UX",
    title: "Admin-controlled document formats",
    body: "Default to Markdown-only so readers and new contributors are never overwhelmed. Instance owners can opt into Wikitext, AsciiDoc, or Plain Text inside /admin and export that preference in signed Config Digests.",
  },
  {
    eyebrow: "Identity & Security",
    title: "Atomic OAuth / OIDC sign-ups",
    body: "Standard PKCE (S256) OIDC support ready for userdata.cloud, GitHub, and Google. New OAuth identities never create partial user rows — users atomically choose a username and local password inside one SQLite transaction.",
  },
];

const INSTALL_SNIPPET = `{
  "dependencies": {
    "@dev-centr/graphwiki": "github:dev-centr/graphwiki"
  }
}`;

const INTERWIKI_SNIPPET = `Rename-safe UUID link: [[antora@550e8400-e29b-41d4-a716-446655440000|Antora Main Page]]
Classic slug link:     [[antora:Main_Page|Antora Supplemental Wiki]]`;

export default function App(props: { demoUrl: string }) {
  const [dark, setDark] = createSignal(false);
  const [tab, setTab] = createSignal<MarketingTab>("overview");

  onSettled(() => {
    if (typeof document !== "undefined") {
      setDark(document.documentElement.classList.contains("dark"));
      const q = new URLSearchParams(window.location.search).get("tab");
      if (q === "overview" || q === "pipeline" || q === "architecture" || q === "federation") {
        setTab(q);
      }
    }
  });

  const selectTab = (next: MarketingTab) => {
    setTab(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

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

  const navItems: Array<{ id: MarketingTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "pipeline", label: "Seeding Pipeline" },
    { id: "architecture", label: "Architecture" },
    { id: "federation", label: "Federation v1.1" },
  ];

  return (
    <div class="flex min-h-screen flex-col bg-[var(--surface-primary)] text-[var(--ink-primary)]">
      <header class="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/92 backdrop-blur-md">
        <div class="mswiki-container flex h-14 items-center justify-between gap-3">
          <div class="flex items-center gap-5 min-w-0">
            <button
              type="button"
              onClick={() => selectTab("overview")}
              class="flex cursor-pointer items-center gap-2.5 shrink-0 text-[var(--ink-primary)]"
            >
              <BrandMark preset="graph-constellation" class="h-7 w-7" gradId="gw-mkt-hdr" />
              <span class="font-semibold tracking-tight text-sm" style={{ "font-family": "var(--font-display)" }}>
                GraphWiki
              </span>
            </button>

            <nav class="hidden md:flex items-center gap-1" aria-label="Product sections">
              <For each={navItems}>
                {(item) => {
                  const active = () => tab() === item.id;
                  return (
                    <button
                      type="button"
                      onClick={() => selectTab(item.id)}
                      class={`cursor-pointer rounded-[var(--radius-control)] px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                        active()
                          ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                }}
              </For>
            </nav>
          </div>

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
        <div class="md:hidden border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95">
          <div class="mswiki-container flex items-center gap-1 overflow-x-auto py-1.5">
            <For each={navItems}>
              {(item) => {
                const active = () => tab() === item.id;
                return (
                  <button
                    type="button"
                    onClick={() => selectTab(item.id)}
                    class={`cursor-pointer shrink-0 rounded-[var(--radius-control)] px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      active()
                        ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              }}
            </For>
          </div>
        </div>
      </header>

      <main class="flex-1">
        <Show when={tab() === "overview"}>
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
                  Clean reader-first UI, isolated owner tooling, multi-backend SQL storage, rename-safe federation, and
                  an interactive <strong>Demo Admin</strong> sandbox with version-signed config digests.
                </p>
                <div class="flex flex-wrap gap-3 pt-1">
                  <a href={props.demoUrl} target="_blank" rel="noopener noreferrer" class="no-underline">
                    <Button size="lg">
                      Open Graph Wiki Demo <ArrowRightIcon class="h-4 w-4" />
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

          <section class="mswiki-container py-14 space-y-6">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div class="space-y-1.5">
                <div class="eyebrow">Capabilities</div>
                <h2 class="text-2xl font-bold tracking-tight">Everything you need for a serious knowledge graph</h2>
              </div>
              <Button variant="outline" size="sm" onClick={() => selectTab("pipeline")}>
                Explore Seeding Pipeline →
              </Button>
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

          <section class="mswiki-container pb-16">
            <Card class="p-6 sm:p-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div class="max-w-2xl space-y-2">
                <div class="eyebrow">Two UI Skins · Optional Extensions</div>
                <h2 class="text-2xl font-bold tracking-tight">Modern Fluent UI today, Classic Vector compatibility built in</h2>
                <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Ship with the approachable SolidJS 2.0 <strong>Modern</strong> skin for everyday readers, or switch to
                  the <strong>Classic Vector (2022)</strong> token preset. Integrations such as Antora 3 plug in cleanly
                  as optional <code>GraphWikiExtension</code> modules.
                </p>
              </div>
              <div class="flex flex-wrap gap-2 shrink-0">
                <Button variant="outline" onClick={() => selectTab("architecture")}>Deep-Dive Architecture</Button>
                <a href={`${props.demoUrl}/admin?tab=appearance`} target="_blank" rel="noopener noreferrer" class="no-underline">
                  <Button variant="verified">Preview Skins &amp; Digest →</Button>
                </a>
              </div>
            </Card>
          </section>
        </Show>

        <Show when={tab() === "pipeline"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-6">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">Developer &amp; Owner Showcase</Badge>
              <a href={props.demoUrl} target="_blank" rel="noopener noreferrer" class="text-xs font-medium text-[var(--accent-primary)] hover:underline">
                See the clean reader view in Graph Wiki Demo ↗
              </a>
            </div>
            <PipelineWorkbench />
          </div>
        </Show>

        <Show when={tab() === "architecture"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-8">
            <div class="max-w-3xl space-y-2 border-b border-[var(--border-subtle)] pb-6">
              <div class="eyebrow inline-flex items-center gap-1.5">
                <LayersIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                System Architecture
              </div>
              <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Designed for clarity, portability, and safety</h1>
              <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                End-user wikis stay clean and reader-first. All owner controls, seeding workflows, format gates, and
                protocol specs live inside <code>/admin</code> and this developer portal.
              </p>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <For each={ARCH_CARDS}>
                {(c) => (
                  <Card class="p-6 space-y-2.5">
                    <div class="eyebrow">{c.eyebrow}</div>
                    <h2 class="text-lg font-semibold tracking-tight">{c.title}</h2>
                    <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">{c.body}</p>
                  </Card>
                )}
              </For>
            </div>

            <Card class="p-6 space-y-3">
              <div class="eyebrow">Storage Abstraction</div>
              <h2 class="text-xl font-bold tracking-tight">One schema across edge and local SQLite</h2>
              <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                <code>DbAdapter</code> ships unified support for <strong>Cloudflare D1</strong> (Workers edge),{" "}
                <strong>Turso / libSQL</strong> (distributed SQLite), and <strong>Node 24 node:sqlite</strong> (zero-dependency
                local development &amp; unit tests). Migrations cover pages, revisions, FTS5 search, graph slices,
                claim provenance, federation v1.1 tables, and atomic OAuth pending signups.
              </p>
            </Card>
          </div>
        </Show>

        <Show when={tab() === "federation"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-8">
            <div class="max-w-3xl space-y-2 border-b border-[var(--border-subtle)] pb-6">
              <div class="eyebrow inline-flex items-center gap-1.5">
                <GlobeIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
                Wiki Federation Protocol v1.1
              </div>
              <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Two-layer federation specification</h1>
              <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Separate permissionless cross-linking and feed consumption from approval-gated mutual trust scopes so
                independent wikis can interoperate with zero friction.
              </p>
            </div>

            <div class="grid gap-4 lg:grid-cols-2">
              <Card class="p-6 space-y-3 border-[var(--accent-verified)]/30">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-lg font-semibold">Layer 1 — Permissionless (Zero Approval)</h2>
                  <Badge variant="verified">One-Way</Badge>
                </div>
                <ul class="list-disc pl-5 space-y-1.5 text-sm text-[var(--ink-secondary)]">
                  <li>Discover <code>/.well-known/wiki-federation.json</code> automatically.</li>
                  <li>Sync public UUID maps with <code>ETag</code> / <code>304 Not Modified</code> caching.</li>
                  <li>Poll delta cursors (<code>/api/v1/federation/uuid-map/changes?since=N</code>).</li>
                  <li>Consume Atom 1.0 (<code>/feeds/uuid-map.atom</code>) and RSS 2.0 (<code>/feeds/changes.rss</code>).</li>
                  <li>Subscribe to HMAC-SHA256 signed WebSub webhooks for renames, deletions, and model bumps.</li>
                </ul>
              </Card>

              <Card class="p-6 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-lg font-semibold">Layer 2 — Scoped Mutual Trust</h2>
                  <Badge variant="default">Admin Approval</Badge>
                </div>
                <ul class="list-disc pl-5 space-y-1.5 text-sm text-[var(--ink-secondary)]">
                  <li>Explicit handshake approval inside the signed-in Admin Panel (no 1-click approve tokens).</li>
                  <li>Granular scopes: official partner listings, badge trust, private manifests, and write relays.</li>
                  <li>Zero-DNS Admin Notification Tiers: Tier 0 in-app inbox &amp; webhooks, Tier 1 email relay / SMTP-587, Tier 2 domain mail.</li>
                </ul>
              </Card>
            </div>

            <Card class="p-6 space-y-3">
              <div class="eyebrow">Interwiki Link Wire Format</div>
              <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                <code>{INTERWIKI_SNIPPET}</code>
              </pre>
              <p class="text-xs text-[var(--ink-secondary)]">
                UUID-anchored links stay resolved even after the upstream wiki moves or renames an article; legacy slug
                links automatically detect drift and redirect to the canonical slug.
              </p>
            </Card>
          </div>
        </Show>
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
