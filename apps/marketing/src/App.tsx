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
import { BackupProviderIcons } from "./components/BackupProviderIcons";
import { DatabaseProviderIcons } from "./components/DatabaseProviderIcons";
import { PricingCalculator } from "./components/PricingCalculator";
import { ThemeCompareSlider } from "./components/ThemeCompareSlider";

type MarketingTab = "overview" | "demos" | "extensions" | "databases" | "backups" | "pricing" | "pipeline" | "architecture" | "federation";

interface FeatureCardItem {
  eyebrow: string;
  title: string;
  body: string;
  icon: typeof LayersIcon;
  actionLabel?: string;
  actionTab?: MarketingTab;
  iconStrip?: "database" | "backup";
}

const FEATURES: FeatureCardItem[] = [
  {
    eyebrow: "Graph-based model",
    title: "Connect articles in complex ways.",
    body: "Customize how your articles are related in the database. Never repeat yourself — browse the same articles from different angles based on relationship types.",
    icon: LayersIcon,
  },
  {
    eyebrow: "Federation v1.1",
    title: "Durable cross-wiki links",
    body: "Link to 3rd-party GraphWiki sites without your links going stale when their articles get renamed or moved — powered by permissionless UUID maps, live feeds, and optional partner handshakes.",
    icon: GlobeIcon,
  },
  {
    eyebrow: "Multi-Database",
    title: "Cloudflare D1, Turso, or SQLite",
    body: "One async DbAdapter ships out of the box for Workers + D1, libSQL/Turso, and local Node 24 node:sqlite.",
    icon: TerminalIcon,
    actionLabel: "See supported databases →",
    actionTab: "databases",
    iconStrip: "database",
  },
  {
    eyebrow: "Backup with anything",
    title: "Back up to Git, EC2, or Cloud Drives",
    body: "Save your articles and full history to GitHub, GitLab, Bitbucket, Forgejo, Mercurial, Jujutsu, AWS EC2, Google Drive, Dropbox, or Box.com — plain-text backups you always own.",
    icon: ShieldCheckIcon,
    actionLabel: "See supported backup providers →",
    actionTab: "backups",
    iconStrip: "backup",
  },
];

const DATABASE_PROVIDERS = [
  {
    name: "Cloudflare D1",
    badge: "Cloudflare Workers",
    factory: "createD1Adapter(env.DB)",
    summary:
      "Native Workers D1 binding for zero-cold-start edge reads, automatic prepared statement binding, and atomic batch() writes.",
    config: "env.DB (D1Database binding)",
  },
  {
    name: "Turso / libSQL",
    badge: "Distributed SQLite",
    factory: "createLibSqlAdapter(client)",
    summary:
      "Works with @libsql/client across Netlify, Vercel, Node/Bun hosts, and embedded local replicas with write-batch transactions.",
    config: "TURSO_DATABASE_URL · TURSO_AUTH_TOKEN",
  },
  {
    name: "Node 24 node:sqlite",
    badge: "Local · Zero Deps",
    factory: "createNodeSqliteAdapter(db)",
    summary:
      "Built-in DatabaseSync driver with zero native compilation — ideal for local development, single-box VPS deployments, and fast in-memory tests.",
    config: "Built into Node >= 24",
  },
];

const DB_SCHEMA_CAPABILITIES = [
  {
    title: "Articles & revision history",
    detail: "Versioned pages, content formats, summaries, and full edit timelines stored consistently on every backend.",
  },
  {
    title: "FTS5 full-text search",
    detail: "Fast ranked article search powered by SQLite FTS5 without external search services or index drift.",
  },
  {
    title: "Custom graph nodes, edges & slices",
    detail: "User-defined entity kinds, relationship types, and multi-view hierarchy projections in one schema.",
  },
  {
    title: "Build-scoped provenance claims",
    detail: "Version- and build-scoped observations attached directly to entities with verification metadata.",
  },
  {
    title: "Federation v1.1 state",
    detail: "Subscriptions, subscribers, mutual Friend Wikis, UUID maps, delta cursors, and approval-gated handshakes.",
  },
  {
    title: "Atomic OAuth pending signups",
    detail: "Completes OIDC identity links together with local username and password creation in one transaction.",
  },
  {
    title: "Backup target metadata",
    detail: "Stores provider presets, schedules, and env-var names only — never raw credentials or tokens in the database.",
  },
];

const DB_ADAPTER_SNIPPET = `export interface DbAdapter {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<DbRunResult>;
  batch(stmts: DbStatement[]): Promise<void>;
  execSchema(sql: string): Promise<void>;
}`;

const GRAPH_STORE_SNIPPET = `export interface GraphStore {
  upsertNode(node: GraphNodeInput): Promise<GraphNodeView>;
  addEdge(edge: GraphEdgeInput): Promise<void>;
  getEgoGraph(nodeKey: string): Promise<EgoGraphResult | null>;
  getSliceTree(sliceSlug: string): Promise<SliceTreeResult | null>;
  findShortestPath?(fromNodeKey: string, toNodeKey: string, maxDepth?: number): Promise<string[]>;
}`;

const GRAPH_DB_TRADEOFFS = [
  {
    workload: "1-hop Connected Articles (getEgoGraph)",
    sqlDefault: "Fastest end-to-end (<1 ms local, ~1–5 ms Turso/D1 via composite B-tree indexes, 0 extra network hops).",
    nativeGraph: "Adds an extra network RTT + serialization hop on every article render.",
  },
  {
    workload: "Depth-≤4 Slice Trees (getSliceTree)",
    sqlDefault: "Fast, bounded, and trivially edge/HTTP-cacheable inside the same database.",
    nativeGraph: "Fast, but rarely beats cached relational reads at wiki scale.",
  },
  {
    workload: "Atomic Page + FTS5 + Graph + OAuth Writes",
    sqlDefault: "One ACID transaction — zero drift between articles, search index, and edges.",
    nativeGraph: "Dual-DB write tax: requires sync jobs or outbox patterns to avoid drift.",
  },
  {
    workload: "Edge Cold Starts & Hosting Cost",
    sqlDefault: "Serverless native (Cloudflare Workers + D1, Turso/libSQL, zero-dep local SQLite).",
    nativeGraph: "Always-on stateful RAM server (~$65–$500+/mo managed); no Workers isolate support.",
  },
  {
    workload: "Deep 5+ Hop Pathfinding / 1M+ Edge Analytics",
    sqlDefault: "Recursive CTEs suffice up to ~10k–50k nodes; run heavy analytics offline/batch.",
    nativeGraph: "Wins here — index-free adjacency (Neo4j, FalkorDB) or embedded Kuzu excel at deep traversals.",
  },
];

const GRAPH_CROSSOVER_SIGNALS = [
  {
    signal: "Scale & density",
    staySql: "< 50k nodes / < 250k edges (50k–100k is a gray zone where indexes + caching often still win).",
    moveToGraph: "100k+ nodes, 1M+ edges, or dense hubs (avg degree > 20–50) where recursive CTE fan-out degrades.",
  },
  {
    signal: "Traversal depth",
    staySql: "1–2 hops (ego-graph, backlinks) and bounded ≤ 4 hops (cached slice trees).",
    moveToGraph: "Frequent 5+ hop traversals, variable-length paths (A -[*]-> B), or shortest-path / blast-radius chains.",
  },
  {
    signal: "Query shapes",
    staySql: "Article CRUD, FTS5 full-text search, and shallow Connected Articles panels.",
    moveToGraph: "Subgraph pattern matching (motifs across provenance & entities) and live PageRank, centrality, or community detection.",
  },
  {
    signal: "Freshness & latency",
    staySql: "Occasional analytics that can run nightly/batch into a SQL metrics table.",
    moveToGraph: "Interactive sub-50 ms p95 deep traversals under continuous live edits.",
  },
  {
    signal: "Ops break-even & first pick",
    staySql: "Edge/serverless single-DB simplicity (Workers + D1, zero cold starts, low $/mo).",
    moveToGraph: "Start with embedded Kuzu in-process (no RTT server); step up to FalkorDB, Neo4j, or SurrealDB for multi-server scale.",
  },
];

const DUAL_MODEL_STEPS = [
  {
    title: "1. Model 1 stays authoritative",
    detail: "All writes commit atomically to SQLite / Turso / D1 first (pages, FTS5, graph_nodes, graph_edges, auth, and backups). No rip-and-replace.",
  },
  {
    title: "2. Model 2 connects by stable keys",
    detail: "Attach Kuzu, FalkorDB, Neo4j, or SurrealDB as a secondary graph model linked via canonical node_key / page_uuid. Rebuild deterministically anytime.",
  },
  {
    title: "3. Split routing + hydration",
    detail: "95%+ of traffic stays zero-hop on Model 1. Deep multi-hop queries hit Model 2 and return node_keys hydrated with titles and permissions from Model 1.",
  },
];

const BACKUP_SNAPSHOT_LAYOUT = `graphwiki-snapshot/
├── manifest.json              # counts, versions, SHA-256 checksum
├── schema/
│   ├── schema.sql             # full SQLite DDL schema
│   └── model.json             # entity kinds, relationship types, custom views
├── articles/
│   ├── Blue_Whale.md          # YAML frontmatter + joined relationships + body
│   └── Great_Barrier_Reef.md
├── history/
│   └── Blue_Whale.revisions.json
├── graph/
│   ├── relationships.json     # portable key-based relationships (no integer IDs)
│   ├── nodes.json
│   ├── edges.json
│   └── slices.json            # custom relationship views
└── federation/
    └── connections.json       # partners, friends, subscriptions, subscribers`;

const VCS_PROVIDERS = [
  {
    name: "GitHub",
    engines: "Git · Jujutsu",
    setup: "Enter owner, repository, and branch — GraphWiki builds the HTTPS remote URL automatically.",
    env: "BACKUP_GITHUB_TOKEN",
  },
  {
    name: "GitLab",
    engines: "Git · Jujutsu",
    setup: "Supports GitLab.com and self-hosted GitLab hosts with namespace, project, and branch fields.",
    env: "BACKUP_GITLAB_TOKEN",
  },
  {
    name: "Bitbucket",
    engines: "Git · Mercurial · Jujutsu",
    setup: "Preset for Bitbucket Cloud workspaces with selectable VCS engine and branch/bookmark.",
    env: "BACKUP_BITBUCKET_TOKEN",
  },
  {
    name: "Forgejo / Gitea",
    engines: "Git · Jujutsu",
    setup: "Built-in self-hosted preset for Forgejo, Gitea, and Codeberg instances.",
    env: "BACKUP_FORGEJO_TOKEN",
  },
  {
    name: "Custom VCS Remote",
    engines: "Git · Mercurial · Jujutsu",
    setup: "Paste any Git, hg, or jj remote URL — ideal for private servers or bare repos.",
    env: "BACKUP_VCS_TOKEN",
  },
];

const CLOUD_DRIVE_PROVIDERS = [
  {
    name: "Google Drive",
    setup: "Target any folder ID (or root) and upload timestamped plain-text snapshot bundles via OAuth.",
    env: "BACKUP_GDRIVE_ACCESS_TOKEN",
  },
  {
    name: "Dropbox",
    setup: "Push plain-text archives straight to /Apps/GraphWiki/backups (even if you're not a fan of Dropbox).",
    env: "BACKUP_DROPBOX_ACCESS_TOKEN",
  },
  {
    name: "Box.com",
    setup: "Upload verified snapshot bundles directly into a Box.com folder ID via standard API token.",
    env: "BACKUP_BOX_ACCESS_TOKEN",
  },
];

const ARCH_CARDS = [
  {
    eyebrow: "Engine vs. Interfaces",
    title: "Two complete web interfaces, one engine",
    body: "GraphWiki's core engine owns only the data model, SQL storage, parsers, graph projections, federation, and auth. Both Modern Fluent and Classic Vector 2022 (reimplementing antora-wiki's MediaWiki interface) are full, separate web interfaces — never just a CSS reskin.",
  },
  {
    eyebrow: "Projection Rules",
    title: "Multi-slice hierarchy projections",
    body: "Entry-point anchors keep global trees readable. Cross-cutting links (depends on, conflicts with, replaces) stay quiet in top-level trees and light up immediately inside each article's Connected Articles panel.",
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

const EXTENSION_INTERFACE_SNIPPET = `export interface GraphWikiExtension {
  name: string;
  version: string;
  transformMarkup?: (raw: string) => string;
  handleRequest?: (ctx: { request: Request; url: URL; path: string; method: string }) => Promise<Response | null>;
  adminTabs?: Array<{ id: string; label: string; href: string }>;
}`;

const EXTENSION_CATALOG = [
  {
    name: "Deterministic Seeding & Helium Batch",
    status: "Available",
    variant: "verified" as const,
    kind: "Workflow Extension",
    summary: "Harvest real artifacts, policy trees, and sitemaps before running Gemini Helium Batch JSONL drafts at 50% off.",
    actionLabel: "Open Pipeline Showcase",
    actionTab: "pipeline" as MarketingTab,
  },
  {
    name: "OIDC / userdata.cloud Identity",
    status: "Built-in Core",
    variant: "default" as const,
    kind: "Auth Provider",
    summary: "PKCE (S256) OAuth/OIDC for userdata.cloud, GitHub, and Google with atomic local username + password completion.",
    actionLabel: "Read Auth Architecture",
    actionTab: "architecture" as MarketingTab,
  },
  {
    name: "Custom Markup & Renderer Hooks",
    status: "Extension API",
    variant: "outline" as const,
    kind: "transformMarkup",
    summary: "Pre-process domain syntax, AsciiDoc macros, or custom callouts before safe HTML rendering without forking core.",
    actionLabel: null,
    actionTab: null,
  },
  {
    name: "Custom Routes & Admin Tabs",
    status: "Extension API",
    variant: "outline" as const,
    kind: "handleRequest + adminTabs",
    summary: "Mount extra API routes, webhooks, and owner console panels right alongside GraphWiki's built-in admin surface.",
    actionLabel: null,
    actionTab: null,
  },
];

export default function App(props: { demoUrl: string }) {
  const [dark, setDark] = createSignal(false);
  const [tab, setTab] = createSignal<MarketingTab>("overview");
  const antoraUrl =
    (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_ANTORA_DEMO_URL) ||
    "https://github.com/antora-supplemental/antora-wiki";

  onSettled(() => {
    if (typeof document !== "undefined") {
      setDark(document.documentElement.classList.contains("dark"));
      const q = new URLSearchParams(window.location.search).get("tab");
      if (q === "overview" || q === "demos" || q === "extensions" || q === "databases" || q === "backups" || q === "pricing" || q === "pipeline" || q === "architecture" || q === "federation") {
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
    { id: "demos", label: "Demos" },
    { id: "extensions", label: "Extensions" },
    { id: "databases", label: "Databases" },
    { id: "backups", label: "Backups" },
    { id: "pricing", label: "Pricing" },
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

            <nav class="hidden xl:flex items-center gap-0.5" aria-label="Product sections">
              <For each={navItems}>
                {(item) => {
                  const active = () => tab() === item.id;
                  return (
                    <button
                      type="button"
                      onClick={() => selectTab(item.id)}
                      class={`cursor-pointer rounded-[var(--radius-control)] px-2 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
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
            <Button variant="ghost" size="sm" class="hidden sm:inline-flex" onClick={() => selectTab("demos")}>
              Live Demo
            </Button>
            <a href="https://github.com/dev-centr/graphwiki" target="_blank" rel="noopener noreferrer" class="no-underline">
              <Button variant="outline" size="sm">GitHub ↗</Button>
            </a>
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle color theme">
              <Show when={dark()} fallback={<MoonIcon />}><SunIcon /></Show>
            </Button>
          </div>
        </div>
        <div class="xl:hidden border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95">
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
                  One decoupled engine — data model, parsers, graph projections, federation, and auth — powering{" "}
                  <strong>two complete web interfaces</strong> (Modern Fluent and Classic Vector 2022) plus an
                  interactive <strong>Demo Admin</strong> sandbox you can try right in the browser.
                </p>
                <div class="flex flex-wrap gap-3 pt-1">
                  <Button size="lg" onClick={() => selectTab("demos")}>
                    Live Demos <ArrowRightIcon class="h-4 w-4" />
                  </Button>
                  <a href={`${props.demoUrl}/admin?tab=appearance`} target="_blank" rel="noopener noreferrer" class="no-underline">
                    <Button variant="secondary" size="lg">
                      Try Demo Admin Sandbox
                    </Button>
                  </a>
                </div>
              </div>

              <div class="lg:col-span-5">
                <Card class="p-6 space-y-3">
                  <div class="eyebrow">Package Quick Start</div>
                  <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                    <code>{INSTALL_SNIPPET}</code>
                  </pre>
                  <p class="text-xs text-[var(--ink-secondary)]">
                    Power custom wikis (like <strong>MSWiki</strong>) or attach optional extensions (like the{" "}
                    <strong>Antora 3 bridge</strong>) without tying core branding to any single ecosystem.
                  </p>
                </Card>
              </div>
            </div>
          </section>

          {/* Capabilities */}
          <section class="mswiki-container py-12 space-y-6">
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
                    <Card class="p-6 flex flex-col justify-between gap-4">
                      <div class="space-y-2.5">
                        <div class="eyebrow inline-flex items-center gap-1.5">
                          <Icon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                          {f.eyebrow}
                        </div>
                        <h3 class="text-lg font-semibold tracking-tight">{f.title}</h3>
                        <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">{f.body}</p>
                      </div>
                      <Show when={f.actionLabel && f.actionTab}>
                        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <Show when={f.iconStrip === "database"}>
                            <DatabaseProviderIcons />
                          </Show>
                          <Show when={f.iconStrip === "backup"}>
                            <BackupProviderIcons />
                          </Show>
                          <Button variant="outline" size="sm" class="shrink-0" onClick={() => selectTab(f.actionTab!)}>
                            {f.actionLabel}
                          </Button>
                        </div>
                      </Show>
                    </Card>
                  );
                }}
              </For>
            </div>
          </section>

          {/* Flagship Animated 4-Color Wiki Federation Protocol Card */}
          <section class="mswiki-container py-6">
            <QuadBeamCard innerClass="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between p-6 sm:p-8">
              <div class="space-y-2 max-w-2xl">
                <div class="eyebrow inline-flex items-center gap-1.5">
                  <GlobeIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
                  Wiki Federation Protocol
                </div>
                <h2 class="text-2xl font-bold tracking-tight">Wikilink across independent wikis</h2>
                <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Permissionless UUID-map subscriptions, ETag/304 delta sync, Atom/RSS &amp; HMAC WebSub webhooks, and
                  approval-gated mutual partnerships — keeping links intact even when remote articles are renamed.
                </p>
              </div>
              <div class="flex flex-wrap gap-2 shrink-0">
                <Button variant="verified" onClick={() => selectTab("federation")}>
                  What is Federation?
                </Button>
                <a href={`${props.demoUrl}/federation`} target="_blank" rel="noopener noreferrer" class="no-underline">
                  <Button variant="outline">View Connections</Button>
                </a>
              </div>
            </QuadBeamCard>
          </section>

          {/* Two Complete Web Interfaces Decision Section (with real screenshots — placed directly under Federation) */}
          <section class="mswiki-container py-12 space-y-6">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div class="space-y-1.5 max-w-2xl">
                <div class="eyebrow">Two Complete Web Interfaces</div>
                <h2 class="text-2xl font-bold tracking-tight">One engine, two distinct web interfaces</h2>
                <p class="text-sm text-[var(--ink-secondary)]">
                  The core engine handles only data, parsers, search, graph views, federation, and auth. Choose between
                  two completely separate web interfaces — not a CSS reskin — powered by that exact same engine.
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => selectTab("demos")}>
                Compare demos &amp; Antora integration →
              </Button>
            </div>

            <div class="grid gap-6 md:grid-cols-2">
              <Card class="overflow-hidden flex flex-col">
                <ThemeCompareSlider
                  lightSrc="/previews/theme-modern.png"
                  darkSrc="/previews/theme-modern-dark.png"
                  alt="Modern Fluent Ocean Wiki web interface"
                />
                <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-lg font-semibold tracking-tight">Modern Fluent</h3>
                      <Badge variant="outline">ui-modern</Badge>
                    </div>
                    <p class="text-sm text-[var(--ink-secondary)]">
                      A clean, card-based web interface with neutral Fluent grays, focused reader flow, solo Article of
                      the Day reveal, and an approachable Article Explorer.
                    </p>
                  </div>
                  <div>
                    <a href={`${props.demoUrl}/?ui=modern`} target="_blank" rel="noopener noreferrer" class="no-underline">
                      <Button variant="outline" size="sm">Launch Modern Interface ↗</Button>
                    </a>
                  </div>
                </div>
              </Card>

              <Card class="overflow-hidden flex flex-col">
                <ThemeCompareSlider
                  lightSrc="/previews/theme-classic.png"
                  darkSrc="/previews/theme-classic-dark.png"
                  alt="Classic Vector 2022 Ocean Wiki web interface"
                />
                <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-lg font-semibold tracking-tight">Classic Vector (2022)</h3>
                      <Badge variant="outline">ui-classic</Badge>
                    </div>
                    <p class="text-sm text-[var(--ink-secondary)]">
                      A full reimplementation of <code>antora-wiki</code>&apos;s MediaWiki Vector 2022 interface —
                      3-column layout, left Contents/Explore sidebar, serif headings, Wikipedia-style tabs, Infoboxes,
                      and sticky right Appearance &amp; Tools rail.
                    </p>
                  </div>
                  <div>
                    <a href={`${props.demoUrl}/?ui=classic`} target="_blank" rel="noopener noreferrer" class="no-underline">
                      <Button variant="outline" size="sm">Launch Classic Interface ↗</Button>
                    </a>
                  </div>
                </div>
              </Card>
            </div>
          </section>

          {/* Separate Extensions Section */}
          <section class="mswiki-container pb-16">
            <Card class="p-6 sm:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div class="max-w-2xl space-y-2">
                <div class="eyebrow inline-flex items-center gap-1.5">
                  <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Extensions
                </div>
                <h2 class="text-2xl font-bold tracking-tight">Extend the engine without bloating core</h2>
                <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Unlike web interfaces (which render the entire wiki UI), <strong>extensions</strong> add routes,
                  markup transforms, admin tabs, and external doc-site bridges through the{" "}
                  <code>GraphWikiExtension</code> API — including our flagship <strong>Antora 3 Docs</strong>{" "}
                  integration.
                </p>
              </div>
              <div class="flex flex-wrap gap-2 shrink-0">
                <Button onClick={() => selectTab("extensions")}>
                  Browse Extensions Catalog <ArrowRightIcon class="h-4 w-4" />
                </Button>
              </div>
            </Card>
          </section>
        </Show>

        {/* DEMOS DECISION GRID */}
        <Show when={tab() === "demos"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-8">
            <div class="max-w-3xl space-y-2 border-b border-[var(--border-subtle)] pb-6">
              <div class="eyebrow">Live Demos</div>
              <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Choose a web interface or flagship integration</h1>
              <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Explore either complete web interface powered by the same GraphWiki engine, or inspect the flagship
                two-in-one <strong>Antora 3 Docs + GraphWiki</strong> integration that is co-instanced up front for
                documentation teams.
              </p>
            </div>

            <div class="grid gap-6 lg:grid-cols-3">
              {/* Modern Fluent Demo */}
              <Card class="overflow-hidden flex flex-col">
                <ThemeCompareSlider
                  lightSrc="/previews/theme-modern.png"
                  darkSrc="/previews/theme-modern-dark.png"
                  alt="Modern Fluent Ocean Wiki live demo"
                />
                <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <h2 class="text-lg font-semibold">Modern Fluent</h2>
                      <Badge variant="outline">Interface</Badge>
                    </div>
                    <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Best for community knowledge bases and everyday readers who want clean cards, soft neutral grays, and calm typography.
                    </p>
                  </div>
                  <a href={`${props.demoUrl}/?ui=modern`} target="_blank" rel="noopener noreferrer" class="no-underline">
                    <Button class="w-full" size="sm">Open Modern Demo ↗</Button>
                  </a>
                </div>
              </Card>

              {/* Classic Vector Demo */}
              <Card class="overflow-hidden flex flex-col">
                <ThemeCompareSlider
                  lightSrc="/previews/theme-classic.png"
                  darkSrc="/previews/theme-classic-dark.png"
                  alt="Classic Vector 2022 Ocean Wiki live demo"
                />
                <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <h2 class="text-lg font-semibold">Classic Vector (2022)</h2>
                      <Badge variant="outline">Interface</Badge>
                    </div>
                    <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Full reimplementation of <code>antora-wiki</code>&apos;s MediaWiki Vector 2022 interface — 3-column layout, left Contents/Explore rail, Infoboxes, and Appearance tools.
                    </p>
                  </div>
                  <a href={`${props.demoUrl}/?ui=classic`} target="_blank" rel="noopener noreferrer" class="no-underline">
                    <Button variant="secondary" class="w-full" size="sm">Open Classic Demo ↗</Button>
                  </a>
                </div>
              </Card>

              {/* Antora 3 + GraphWiki Flagship Integration (before/after reveal slider) */}
              <Card class="overflow-hidden flex flex-col border-[var(--accent-primary)]/40">
                <ThemeCompareSlider
                  lightSrc={dark() ? "/previews/antora-docs-dark.svg" : "/previews/antora-docs.svg"}
                  darkSrc={dark() ? "/previews/theme-classic-dark.png" : "/previews/theme-classic.png"}
                  alt="Antora 3 Docs and GraphWiki integration"
                  lightAlt="Antora 3 documentation site preview"
                  darkAlt="GraphWiki Classic interface preview"
                  ariaLabel="Compare Antora 3 Docs and GraphWiki live demo preview"
                />
                <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <h2 class="text-lg font-semibold">Antora + GraphWiki</h2>
                      <Badge variant="verified">Flagship</Badge>
                    </div>
                    <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      Pairs an Antora 3 AsciiDoc site with a live GraphWiki instance. Because Antora must be co-instanced
                      up front rather than toggled on later, it is showcased right alongside the theme demos.
                    </p>
                  </div>
                  <div class="flex flex-col gap-2">
                    <a href={antoraUrl} target="_blank" rel="noopener noreferrer" class="no-underline">
                      <Button variant="verified" class="w-full" size="sm">Open Antora Integration ↗</Button>
                    </a>
                    <Button variant="ghost" class="w-full" size="sm" onClick={() => selectTab("extensions")}>
                      View in Extensions Catalog
                    </Button>
                  </div>
                </div>
              </Card>
            </div>

            <Card class="p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div class="space-y-1">
                <h2 class="text-base font-semibold">Want to customize branding &amp; test Config Digests?</h2>
                <p class="text-xs text-[var(--ink-secondary)]">
                  Launch a private Demo Admin workspace (retained for 30 days) to swap icons, colors, web interface, or allowed document formats and export a signed digest.
                </p>
              </div>
              <a href={`${props.demoUrl}/admin?tab=appearance`} target="_blank" rel="noopener noreferrer" class="no-underline shrink-0">
                <Button variant="outline" size="sm">Try Demo Admin Sandbox ↗</Button>
              </a>
            </Card>
          </div>
        </Show>

        {/* EXTENSIONS CATALOG */}
        <Show when={tab() === "extensions"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-8">
            <div class="max-w-3xl space-y-2 border-b border-[var(--border-subtle)] pb-6">
              <div class="eyebrow inline-flex items-center gap-1.5">
                <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Extensions Catalog
              </div>
              <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Optional integrations &amp; extension hooks</h1>
              <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Web interfaces render the wiki UI on top of the shared core engine. Extensions add routes, markup
                transforms, owner console tabs, and external documentation bridges via the{" "}
                <code>GraphWikiExtension</code> contract.
              </p>
            </div>

            {/* Flagship Antora 3 Bridge Highlight */}
            <QuadBeamCard innerClass="grid gap-6 lg:grid-cols-12 lg:items-center p-6 sm:p-8">
              <div class="lg:col-span-7 space-y-3">
                <div class="flex flex-wrap items-center gap-2">
                  <Badge variant="verified">Flagship · Host-Level Extension</Badge>
                  <Badge variant="outline">antora-supplemental/antora-wiki</Badge>
                </div>
                <h2 class="text-2xl font-bold tracking-tight">Antora 3 Docs Bridge</h2>
                <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Unifies versioned Git-backed AsciiDoc documentation with live GraphWiki editing, build-scoped
                  observations, and shared UUID federation maps. Unlike runtime-only plugins, Antora integration
                  requires instancing an Antora docs site alongside GraphWiki — which is why it is pre-wired on the
                  Demos page as a flagship reference setup.
                </p>
                <div class="flex flex-wrap gap-2 pt-1">
                  <Button variant="verified" size="sm" onClick={() => selectTab("demos")}>
                    See Flagship Demo
                  </Button>
                  <a href={antoraUrl} target="_blank" rel="noopener noreferrer" class="no-underline">
                    <Button variant="outline" size="sm">GitHub ↗</Button>
                  </a>
                </div>
              </div>
              <div class="lg:col-span-5">
                <ThemeCompareSlider
                  lightSrc={dark() ? "/previews/antora-docs-dark.svg" : "/previews/antora-docs.svg"}
                  darkSrc={dark() ? "/previews/theme-classic-dark.png" : "/previews/theme-classic.png"}
                  alt="Antora 3 Docs Bridge"
                  lightAlt="Antora 3 documentation site preview"
                  darkAlt="GraphWiki Classic interface preview"
                  ariaLabel="Compare Antora 3 Docs and GraphWiki preview"
                  showBorderBottom={false}
                  class="rounded-none border-0 shadow-[0_10px_28px_rgba(0,0,0,0.14)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
                />
              </div>
            </QuadBeamCard>

            <div class="grid gap-4 sm:grid-cols-2">
              <For each={EXTENSION_CATALOG}>
                {(ext) => (
                  <Card class="p-6 flex flex-col justify-between gap-4">
                    <div class="space-y-2">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant={ext.variant}>{ext.status}</Badge>
                        <code class="text-[0.7rem] text-[var(--ink-muted)]">{ext.kind}</code>
                      </div>
                      <h3 class="text-lg font-semibold tracking-tight">{ext.name}</h3>
                      <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">{ext.summary}</p>
                    </div>
                    <Show when={ext.actionLabel && ext.actionTab}>
                      <div>
                        <Button variant="outline" size="sm" onClick={() => selectTab(ext.actionTab!)}>
                          {ext.actionLabel} →
                        </Button>
                      </div>
                    </Show>
                  </Card>
                )}
              </For>
            </div>

            <Card class="p-6 space-y-3">
              <div class="eyebrow">Extension Contract</div>
              <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                <code>{EXTENSION_INTERFACE_SNIPPET}</code>
              </pre>
            </Card>
          </div>
        </Show>

        {/* DATABASES DETAILS PAGE */}
        <Show when={tab() === "databases"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-8">
            <div class="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
              <div class="max-w-3xl space-y-2">
                <div class="eyebrow inline-flex items-center gap-1.5">
                  <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Storage &amp; Databases
                </div>
                <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">
                  One async adapter across edge and local SQLite
                </h1>
                <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  GraphWiki speaks a single, zero-lock-in async <code>DbAdapter</code> contract. Deploy to Cloudflare
                  Workers + D1, distributed Turso / libSQL, or Node 24&apos;s built-in <code>node:sqlite</code> without
                  changing a single repository query or migration.
                </p>
              </div>
              <Button variant="outline" size="sm" class="shrink-0" onClick={() => selectTab("architecture")}>
                View System Architecture →
              </Button>
            </div>

            {/* Supported Engine Cards */}
            <section class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-1">
                  <h2 class="text-xl font-bold tracking-tight">Built-in database adapters</h2>
                  <p class="text-sm text-[var(--ink-secondary)]">
                    All three adapters ship inside <code>@dev-centr/graphwiki/db-adapter</code> and run the exact same SQLite schema.
                  </p>
                </div>
                <DatabaseProviderIcons />
              </div>
              <div class="grid gap-4 sm:grid-cols-3">
                <For each={DATABASE_PROVIDERS}>
                  {(db) => (
                    <Card class="p-5 flex flex-col justify-between gap-4">
                      <div class="space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                          <h3 class="text-base font-semibold">{db.name}</h3>
                          <Badge variant="outline">{db.badge}</Badge>
                        </div>
                        <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">{db.summary}</p>
                      </div>
                      <div class="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                        <code class="block text-[0.7rem] text-[var(--accent-primary)] truncate">{db.factory}</code>
                        <code class="block text-[0.68rem] text-[var(--ink-muted)] truncate">{db.config}</code>
                      </div>
                    </Card>
                  )}
                </For>
              </div>
            </section>

            {/* Unified Schema Capabilities */}
            <section class="space-y-4">
              <div class="space-y-1">
                <h2 class="text-xl font-bold tracking-tight">What one unified SQLite schema powers</h2>
                <p class="text-sm text-[var(--ink-secondary)]">
                  Every table and FTS5 index migrates identically whether you run locally, on a VPS, or at the global edge.
                </p>
              </div>
              <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <For each={DB_SCHEMA_CAPABILITIES}>
                  {(cap) => (
                    <Card class="p-4 space-y-1">
                      <h3 class="text-sm font-semibold">{cap.title}</h3>
                      <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">{cap.detail}</p>
                    </Card>
                  )}
                </For>
              </div>
            </section>

            {/* Why SQLite / Turso Beats a Dedicated Graph DB */}
            <section class="space-y-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="max-w-3xl space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <Badge variant="verified">Recommended Default · Faster End-to-End</Badge>
                    <Badge variant="outline">Performance Reality Check</Badge>
                  </div>
                  <h2 class="text-xl font-bold tracking-tight pt-1">
                    Why SQLite / Turso beats a dedicated graph DB for wikis
                  </h2>
                  <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Bolting on a separate graph database server for a wiki is usually a <strong>deoptimization</strong>.
                    GraphWiki&apos;s hot paths are 1-hop <em>Connected Articles</em> panels and depth-≤4 slice trees —
                    served straight from composite B-tree indexes (<code>idx_graph_edges_from</code>,{" "}
                    <code>idx_graph_edges_to</code>) inside the exact same ACID database as articles and FTS5 search.
                    Zero extra network hop, zero dual-DB write drift, and true edge deployment.
                  </p>
                </div>
              </div>

              <Card class="overflow-hidden">
                <div class="overflow-x-auto">
                  <table class="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr class="border-b border-[var(--border-subtle)] bg-[var(--surface-muted)]">
                        <th class="px-4 py-3 font-semibold text-[var(--ink-primary)] whitespace-nowrap">Workload</th>
                        <th class="px-4 py-3 font-semibold text-[var(--accent-verified)]">SQLite / Turso / D1 (Default)</th>
                        <th class="px-4 py-3 font-semibold text-[var(--ink-primary)]">Dedicated Graph DB (Neo4j / FalkorDB / SurrealDB)</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-[var(--border-subtle)]">
                      <For each={GRAPH_DB_TRADEOFFS}>
                        {(row) => (
                          <tr>
                            <td class="px-4 py-3 font-medium text-[var(--ink-primary)] align-top whitespace-nowrap">{row.workload}</td>
                            <td class="px-4 py-3 text-[var(--ink-secondary)] align-top leading-relaxed">{row.sqlDefault}</td>
                            <td class="px-4 py-3 text-[var(--ink-secondary)] align-top leading-relaxed">{row.nativeGraph}</td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* When a Real Graph DB Becomes a Value Proposition */}
              <div class="space-y-3 pt-2">
                <div class="max-w-3xl space-y-1">
                  <div class="eyebrow">Crossover Thresholds</div>
                  <h3 class="text-lg font-bold tracking-tight">When does a real graph DB become a value proposition?</h3>
                  <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Do not migrate early on instinct — benchmark your actual query shapes. Moving to a native graph
                    engine only starts paying off once you cross the thresholds below. On a Node/VPS host,{" "}
                    <strong>embedded Kuzu</strong> is the lowest-friction first step because it runs in-process without
                    adding a separate network server.
                  </p>
                </div>
                <Card class="overflow-hidden">
                  <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr class="border-b border-[var(--border-subtle)] bg-[var(--surface-muted)]">
                          <th class="px-4 py-3 font-semibold text-[var(--ink-primary)] whitespace-nowrap">Signal</th>
                          <th class="px-4 py-3 font-semibold text-[var(--accent-verified)]">Stay on SQLite / Turso / D1</th>
                          <th class="px-4 py-3 font-semibold text-[var(--accent-primary)]">Real Graph Becomes a Value Prop</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-[var(--border-subtle)]">
                        <For each={GRAPH_CROSSOVER_SIGNALS}>
                          {(row) => (
                            <tr>
                              <td class="px-4 py-3 font-medium text-[var(--ink-primary)] align-top whitespace-nowrap">{row.signal}</td>
                              <td class="px-4 py-3 text-[var(--ink-secondary)] align-top leading-relaxed">{row.staySql}</td>
                              <td class="px-4 py-3 text-[var(--ink-secondary)] align-top leading-relaxed">{row.moveToGraph}</td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>

              {/* Theme-aware inline SVG comparing Single-DB Edge Path vs Connected Dual-Model Path */}
              <Card class="p-5 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="eyebrow">Architecture Comparison</div>
                  <span class="text-[0.7rem] text-[var(--ink-muted)]">Single-model relational default vs. connected second-model projection</span>
                </div>
                <div class="overflow-x-auto">
                  <svg
                    viewBox="0 0 820 245"
                    role="img"
                    aria-label="Diagram comparing Path A single-model relational default using DbAdapter on SQLite, Turso, or D1 with Path B connected dual-model architecture linking Model 1 relational truth to Model 2 optional GraphStore via node_key and page_uuid"
                    class="w-full min-w-[600px] h-auto block"
                  >
                    <defs>
                      <marker id="gw-db-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-primary)" />
                      </marker>
                      <marker id="gw-db-arrow-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-verified)" />
                      </marker>
                    </defs>

                    {/* Path A: Default Single-DB */}
                    <rect x="8" y="10" width="804" height="84" rx="10" fill="var(--surface-muted)" stroke="var(--accent-verified)" stroke-width="1.5" stroke-opacity="0.55" />
                    <text x="24" y="30" font-size="11" font-weight="700" fill="var(--accent-verified)">PATH A — SINGLE-MODEL RELATIONAL DEFAULT (RECOMMENDED FOR ~99% OF WIKIS)</text>

                    <rect x="24" y="42" width="145" height="40" rx="7" fill="var(--surface-elevated)" stroke="var(--border-strong)" stroke-width="1.2" />
                    <text x="96.5" y="60" font-size="11" font-weight="600" text-anchor="middle" fill="var(--ink-primary)">Reader / API</text>
                    <text x="96.5" y="74" font-size="9.5" text-anchor="middle" fill="var(--ink-secondary)">0 extra hops</text>

                    <line x1="169" y1="62" x2="215" y2="62" stroke="var(--accent-verified)" stroke-width="1.6" marker-end="url(#gw-db-arrow-ok)" />

                    <rect x="219" y="42" width="160" height="40" rx="7" fill="var(--surface-elevated)" stroke="var(--border-strong)" stroke-width="1.2" />
                    <text x="299" y="60" font-size="11" font-weight="600" text-anchor="middle" fill="var(--ink-primary)">GraphWiki Core</text>
                    <text x="299" y="74" font-size="9.5" text-anchor="middle" fill="var(--ink-secondary)">Single ACID txn</text>

                    <line x1="379" y1="62" x2="425" y2="62" stroke="var(--accent-verified)" stroke-width="1.6" marker-end="url(#gw-db-arrow-ok)" />

                    <rect x="429" y="38" width="365" height="48" rx="7" fill="var(--surface-elevated)" stroke="var(--accent-verified)" stroke-width="1.4" />
                    <text x="611.5" y="57" font-size="11" font-weight="700" text-anchor="middle" fill="var(--ink-primary)">DbAdapter (SQLite / Turso / Cloudflare D1)</text>
                    <text x="611.5" y="73" font-size="9.5" text-anchor="middle" fill="var(--ink-secondary)">pages · pages_fts · graph_nodes · graph_edges · auth · demo_sessions</text>

                    {/* Path B: Connected Dual-Model Opt-in */}
                    <rect x="8" y="110" width="804" height="125" rx="10" fill="var(--surface-muted)" stroke="var(--border-strong)" stroke-width="1.2" stroke-dasharray="5 3" />
                    <text x="24" y="130" font-size="11" font-weight="700" fill="var(--ink-primary)">PATH B — CONNECTED DUAL-MODEL (OPT-IN FOR 100K+ NODES, 5+ HOP PATHFINDING &amp; ANALYTICS)</text>

                    <rect x="24" y="160" width="145" height="40" rx="7" fill="var(--surface-elevated)" stroke="var(--border-strong)" stroke-width="1.2" />
                    <text x="96.5" y="178" font-size="11" font-weight="600" text-anchor="middle" fill="var(--ink-primary)">Reader / API</text>
                    <text x="96.5" y="192" font-size="9.5" text-anchor="middle" fill="var(--ink-secondary)">Articles &amp; analytics</text>

                    <line x1="169" y1="180" x2="215" y2="180" stroke="var(--accent-primary)" stroke-width="1.6" marker-end="url(#gw-db-arrow)" />

                    <rect x="219" y="160" width="160" height="40" rx="7" fill="var(--surface-elevated)" stroke="var(--border-strong)" stroke-width="1.2" />
                    <text x="299" y="178" font-size="11" font-weight="600" text-anchor="middle" fill="var(--ink-primary)">GraphWiki Core</text>
                    <text x="299" y="192" font-size="9.5" text-anchor="middle" fill="var(--ink-secondary)">Routes by query shape</text>

                    <line x1="379" y1="169" x2="425" y2="157" stroke="var(--accent-primary)" stroke-width="1.5" marker-end="url(#gw-db-arrow)" />
                    <line x1="379" y1="191" x2="425" y2="207" stroke="var(--accent-primary)" stroke-width="1.5" marker-end="url(#gw-db-arrow)" />

                    <rect x="429" y="140" width="365" height="32" rx="6" fill="var(--surface-elevated)" stroke="var(--border-strong)" stroke-width="1.2" />
                    <text x="611.5" y="160" font-size="10.2" font-weight="600" text-anchor="middle" fill="var(--ink-primary)">Model 1 — Relational Truth (DbAdapter): Articles, FTS5, Auth, Backups</text>

                    <line x1="611.5" y1="172" x2="611.5" y2="191" stroke="var(--accent-primary)" stroke-width="1.3" stroke-dasharray="3 2" marker-end="url(#gw-db-arrow)" />
                    <text x="620" y="185" font-size="8.6" font-weight="600" fill="var(--accent-primary)">node_key / page_uuid · rebuildable sync</text>

                    <rect x="429" y="194" width="365" height="32" rx="6" fill="var(--surface-elevated)" stroke="var(--accent-primary)" stroke-width="1.2" />
                    <text x="611.5" y="214" font-size="10.2" font-weight="600" text-anchor="middle" fill="var(--accent-primary)">Model 2 — Connected Graph Projection: Kuzu · FalkorDB · Neo4j · SurrealDB</text>
                  </svg>
                </div>
              </Card>
            </section>

            {/* Custom DbAdapter Contract */}
            <Card class="p-6 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="space-y-1">
                  <div class="eyebrow">Custom Async Adapter</div>
                  <h2 class="text-lg font-bold tracking-tight">Bring your own SQLite driver in five methods</h2>
                </div>
                <Badge variant="outline">better-sqlite3 · bun:sqlite</Badge>
              </div>
              <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                <code>{DB_ADAPTER_SNIPPET}</code>
              </pre>
              <p class="text-xs text-[var(--ink-secondary)]">
                Implement <code>query</code>, <code>first</code>, <code>execute</code>, <code>batch</code>, and{" "}
                <code>execSchema</code> to plug in any other SQLite-compatible runtime or test harness.
              </p>
            </Card>

            {/* Strategy Option: Connected Second Model */}
            <Card class="p-6 space-y-4 border-[var(--accent-primary)]/35">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="space-y-1">
                  <div class="eyebrow">Strategy Option · Connected Dual-Model</div>
                  <h2 class="text-lg font-bold tracking-tight">Add a graph to your relational DB as a connected second model</h2>
                </div>
                <Badge variant="outline">Kuzu · FalkorDB · Neo4j · SurrealDB</Badge>
              </div>
              <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                You never have to rip and replace your relational database to adopt a native graph engine. Keep SQLite /
                Turso / D1 as <strong>Model 1</strong> (the canonical source of truth), and attach{" "}
                <strong>Model 2</strong> as a rebuildable <code>GraphStore</code> projection linked by stable keys —
                adding, swapping, or disabling it anytime you cross the 100k+ node / 5+ hop threshold:
              </p>
              <div class="grid gap-3 sm:grid-cols-3">
                <For each={DUAL_MODEL_STEPS}>
                  {(step) => (
                    <div class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3.5 space-y-1">
                      <h3 class="text-xs font-semibold text-[var(--ink-primary)]">{step.title}</h3>
                      <p class="text-[0.72rem] leading-relaxed text-[var(--ink-secondary)]">{step.detail}</p>
                    </div>
                  )}
                </For>
              </div>
              <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                <code>{GRAPH_STORE_SNIPPET}</code>
              </pre>
              <p class="text-xs leading-relaxed text-[var(--ink-muted)]">
                Because the SQL adjacency tables (and <code>graph/relationships.json</code> inside plain-text backups)
                remain authoritative, any secondary graph backend can be rebuilt or swapped cleanly without risking
                article data. Note: <code>DbAdapter</code> is exported today; migrating core modules from sync{" "}
                <code>node:sqlite</code> to async <code>DbAdapter</code> and wiring optional <code>GraphStore</code>{" "}
                drivers are the next runtime steps.
              </p>
            </Card>
          </div>
        </Show>

        {/* BACKUPS DETAILS PAGE */}
        <Show when={tab() === "backups"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-8">
            <div class="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
              <div class="max-w-3xl space-y-2">
                <div class="eyebrow inline-flex items-center gap-1.5">
                  <ShieldCheckIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
                  Backups &amp; Portability
                </div>
                <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">
                  Plain-text backups to Git, EC2, and cloud drives
                </h1>
                <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Every article, revision history, graph relationship view, and federation connection exports as readable
                  plain text with a SHA-256 manifest. Pick a 1-click provider preset inside <code>/admin</code> and
                  reference credentials strictly by environment variable name — zero secrets stored in the database.
                </p>
              </div>
              <a href={`${props.demoUrl}/admin?tab=backups`} target="_blank" rel="noopener noreferrer" class="no-underline shrink-0">
                <Button variant="verified" size="sm">
                  Open Backup Configurator in Demo Admin ↗
                </Button>
              </a>
            </div>

            {/* Section 1: VCS Providers */}
            <section class="space-y-4">
              <div class="space-y-1">
                <h2 class="text-xl font-bold tracking-tight">Version Control Providers (Git, Mercurial &amp; Jujutsu)</h2>
                <p class="text-sm text-[var(--ink-secondary)]">
                  Built-in presets remove boilerplate — fill in owner, repository, and branch and GraphWiki constructs the remote URL and push plan automatically.
                </p>
              </div>
              <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <For each={VCS_PROVIDERS}>
                  {(p) => (
                    <Card class="p-5 flex flex-col justify-between gap-3">
                      <div class="space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                          <h3 class="text-base font-semibold">{p.name}</h3>
                          <Badge variant="outline">{p.engines}</Badge>
                        </div>
                        <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">{p.setup}</p>
                      </div>
                      <code class="text-[0.68rem] text-[var(--ink-muted)] truncate">{p.env}</code>
                    </Card>
                  )}
                </For>
              </div>
            </section>

            {/* Section 2: AWS EC2 */}
            <section class="space-y-4">
              <Card class="p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-[var(--accent-primary)]/35">
                <div class="max-w-2xl space-y-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <Badge variant="default">Server &amp; Compute</Badge>
                    <Badge variant="outline">SSH / rsync</Badge>
                  </div>
                  <h2 class="text-xl font-bold tracking-tight">AWS EC2 Backup Target</h2>
                  <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    Push verified plain-text snapshot bundles straight to an <strong>AWS EC2</strong> host or EBS-backed
                    backup volume using SSH + <code>rsync</code>. Configure host/IP, SSH user, port, remote path, and
                    schedule (hourly, daily, weekly, or manual) while keeping the private key path in{" "}
                    <code>BACKUP_EC2_SSH_KEY_PATH</code>.
                  </p>
                </div>
                <a href={`${props.demoUrl}/admin?tab=backups`} target="_blank" rel="noopener noreferrer" class="no-underline shrink-0">
                  <Button variant="secondary" size="sm">Preview EC2 Preset ↗</Button>
                </a>
              </Card>
            </section>

            {/* Section 3: Cloud Storage Drives */}
            <section class="space-y-4">
              <div class="space-y-1">
                <h2 class="text-xl font-bold tracking-tight">Cloud Storage Drives</h2>
                <p class="text-sm text-[var(--ink-secondary)]">
                  Automated direct HTTP uploads of plain-text snapshot archives using standard OAuth or developer API tokens.
                </p>
              </div>
              <div class="grid gap-4 sm:grid-cols-3">
                <For each={CLOUD_DRIVE_PROVIDERS}>
                  {(d) => (
                    <Card class="p-5 flex flex-col justify-between gap-3">
                      <div class="space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                          <h3 class="text-base font-semibold">{d.name}</h3>
                          <Badge variant="outline">Cloud Drive</Badge>
                        </div>
                        <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">{d.setup}</p>
                      </div>
                      <code class="text-[0.68rem] text-[var(--ink-muted)] truncate">{d.env}</code>
                    </Card>
                  )}
                </For>
              </div>
            </section>

            {/* Snapshot Format Layout */}
            <Card class="p-6 space-y-3">
              <div class="eyebrow">Portable Snapshot Format</div>
              <h2 class="text-lg font-bold tracking-tight">Everything saved in plain text</h2>
              <pre class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed">
                <code>{BACKUP_SNAPSHOT_LAYOUT}</code>
              </pre>
            </Card>
          </div>
        </Show>

        {/* PRICING & ENTERPRISE LICENSING */}
        <Show when={tab() === "pricing"}>
          <PricingCalculator />
        </Show>

        {/* SEEDING PIPELINE */}
        <Show when={tab() === "pipeline"}>
          <div class="mswiki-container py-10 sm:py-14 space-y-6">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">Developer &amp; Owner Showcase</Badge>
              <a href={props.demoUrl} target="_blank" rel="noopener noreferrer" class="text-xs font-medium text-[var(--accent-primary)] hover:underline">
                See the clean reader view in Ocean Wiki (Live Demo) ↗
              </a>
            </div>
            <PipelineWorkbench />
          </div>
        </Show>

        {/* ARCHITECTURE */}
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
                claim provenance, federation v1.1 tables, and atomic OAuth pending signups. Indexed adjacency tables
                beat a separate graph server for typical wiki queries (0 extra network hops, single ACID writes); once
                a wiki crosses ~100k+ nodes, 1M+ edges, or frequent 5+ hop queries, you can use the{" "}
                <strong>connected second-model</strong> strategy — keeping SQLite / Turso / D1 as canonical Model 1 and
                attaching a rebuildable <code>GraphStore</code> (Kuzu, FalkorDB, Neo4j, or SurrealDB) linked by stable{" "}
                <code>node_key</code> / <code>page_uuid</code> keys.
              </p>
              <div class="pt-1">
                <Button variant="outline" size="sm" onClick={() => selectTab("databases")}>
                  See database trade-offs &amp; dual-model guide →
                </Button>
              </div>
            </Card>
          </div>
        </Show>

        {/* FEDERATION V1.1 */}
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
          <div class="flex flex-wrap items-center gap-2">
            <BrandMark preset="graph-constellation" class="h-5 w-5" gradId="gw-mkt-ftr" />
            <span class="font-semibold text-[var(--ink-primary)]">GraphWiki</span>
            <span>· A <a href="https://devcentr.org/graphwiki" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent-primary)] underline-offset-2 hover:underline">DevCentr</a> product</span>
            <span>·</span>
            <a href="mailto:support@graphwiki.dev" class="hover:text-[var(--accent-primary)]">support@graphwiki.dev</a>
            <span>·</span>
            <a href="mailto:enterprise@graphwiki.dev" class="hover:text-[var(--accent-primary)]">enterprise@graphwiki.dev</a>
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
