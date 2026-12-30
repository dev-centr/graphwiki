import { Meta, Script, Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { useAuth } from "../../ui-shared/auth-context.tsx";
import { friendlyEntityKind } from "../../ui-shared/wiki-helpers.ts";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card, Skeleton } from "../components/ui/card.tsx";
import { ArrowRightIcon, DisambiguationIcon, EditIcon, FocusIcon } from "../components/ui/icons.tsx";
import { Input } from "../components/ui/input.tsx";
import { useSiteConfig } from "../lib/site-config-context.tsx";
import type {
  DisambiguationEntry,
  DisambiguationPageSummary,
  DisambiguationResolution,
} from "../lib/types.ts";

export default function DisambiguationPage(props: { initialData?: any }) {
  const params = useParams();
  const { user, openAuthModal } = useAuth();
  const { config } = useSiteConfig();

  const currentTerm = () => (params.term ? decodeURIComponent(params.term) : "");
  const isIndexMode = () => !currentTerm().trim();

  const [loading, setLoading] = createSignal(false);
  const [indexData, setIndexData] = createSignal<DisambiguationPageSummary[] | null>(null);
  const [termData, setTermData] = createSignal<DisambiguationResolution | null>(null);
  const [loadedTermKey, setLoadedTermKey] = createSignal<string | null>(null);
  const [filterQuery, setFilterQuery] = createSignal("");

  const effectiveIndex = (): DisambiguationPageSummary[] | null =>
    indexData() ?? (isIndexMode() && Array.isArray(props.initialData?.pages) ? props.initialData.pages : null);

  const effectiveTermData = (): DisambiguationResolution | null => {
    const key = currentTerm().trim().toLowerCase();
    if (loadedTermKey() === key && termData()) return termData();
    if (!isIndexMode() && props.initialData && "entries" in props.initialData) {
      return props.initialData as DisambiguationResolution;
    }
    return null;
  };

  const loadIndex = async () => {
    if (!effectiveIndex()) setLoading(true);
    try {
      const res = await fetch("/api/v1/disambiguation");
      if (res.ok) {
        const data = await res.json();
        setIndexData(Array.isArray(data.pages) ? data.pages : []);
      } else {
        setIndexData([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadTerm = async (raw: string) => {
    const key = raw.trim().toLowerCase();
    const hasInitial = Boolean(effectiveTermData());
    if (!hasInitial) setLoading(true);
    setFilterQuery("");
    try {
      const res = await fetch(`/api/v1/disambiguation/${encodeURIComponent(raw)}`);
      if (res.ok) {
        const data = (await res.json()) as DisambiguationResolution;
        setTermData(data);
        setLoadedTermKey(key);
      } else {
        setTermData(null);
      }
    } finally {
      setLoading(false);
    }
  };

  onSettled(() => {
    if (typeof window === "undefined") return;
    if (isIndexMode()) {
      if (!effectiveIndex()) void loadIndex();
    } else {
      void loadTerm(currentTerm());
    }
  });

  createEffect(
    () => currentTerm(),
    (term) => {
      if (typeof window === "undefined") return;
      if (!term.trim()) {
        if (!effectiveIndex()) void loadIndex();
        return;
      }
      if (loadedTermKey() !== term.trim().toLowerCase()) {
        void loadTerm(term);
      }
    }
  );

  const filteredGroups = createMemo<Array<[string, DisambiguationEntry[]]>>(() => {
    const d = effectiveTermData();
    if (!d) return [];
    const q = filterQuery().trim().toLowerCase();
    const entries = !q
      ? d.entries
      : d.entries.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.summary.toLowerCase().includes(q) ||
            e.entity_kind.toLowerCase().includes(q) ||
            e.relation_label.toLowerCase().includes(q)
        );
    const grouped: Record<string, DisambiguationEntry[]> = {};
    for (const entry of entries) {
      const k = (entry.entity_kind || "article").trim().toLowerCase();
      grouped[k] = grouped[k] ?? [];
      grouped[k].push(entry);
    }
    return Object.entries(grouped);
  });

  return (
    <div class="mswiki-container py-8 sm:py-10 space-y-8">
      <Show
        when={!isIndexMode()}
        fallback={
          <>
            <Title>Disambiguation Pages — {config().siteName}</Title>
            <Meta
              name="description"
              content={`Browse disambiguation pages on ${config().siteName} to navigate ambiguous titles and shared names.`}
            />
            <Script type="application/ld+json">
              {JSON.stringify({
                "@context": "https://schema.org",
                "@graph": [
                  {
                    "@type": "CollectionPage",
                    name: `Disambiguation Pages — ${config().siteName}`,
                    description: `Index of disambiguation pages on ${config().siteName}.`,
                  },
                  {
                    "@type": "BreadcrumbList",
                    itemListElement: [
                      { "@type": "ListItem", position: 1, name: config().siteName, item: "/" },
                      { "@type": "ListItem", position: 2, name: "Disambiguation", item: "/disambiguation" },
                    ],
                  },
                ],
              })}
            </Script>

            <div class="space-y-2 border-b border-[var(--border-subtle)] pb-6">
              <div class="eyebrow inline-flex items-center gap-1.5">
                <DisambiguationIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Disambiguation
              </div>
              <h1 class="text-3xl font-bold tracking-tight">Disambiguation Pages</h1>
              <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                Disambiguation pages separate articles that share a common name, alias, or broad term. Pick an entry
                below to jump straight to the article you meant.
              </p>
            </div>

            <Show
              when={!loading() && effectiveIndex() !== null}
              fallback={
                <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <For each={[0, 1, 2]}>
                    {() => (
                      <Card class="p-5 space-y-3">
                        <Skeleton class="h-5 w-2/3" />
                        <Skeleton class="h-4 w-full" />
                        <Skeleton class="h-6 w-32 rounded-full" />
                      </Card>
                    )}
                  </For>
                </div>
              }
            >
              <Show
                when={(effectiveIndex() || []).length > 0}
                fallback={
                  <Card class="p-8 text-center space-y-3">
                    <div class="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] mx-auto">
                      <DisambiguationIcon class="h-6 w-6" />
                    </div>
                    <h2 class="text-lg font-semibold">No disambiguation pages yet</h2>
                    <p class="text-sm text-[var(--ink-secondary)]">
                      Mark any article as a disambiguation page in the editor, or add <code>{"{{disambiguation}}"}</code> to its body.
                    </p>
                  </Card>
                }
              >
                <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <For each={effectiveIndex() || []}>
                    {(item) => (
                      <Card class="p-5 flex flex-col justify-between gap-4 hover:border-[var(--accent-primary)] transition-colors">
                        <div class="space-y-2.5">
                          <div class="flex items-start justify-between gap-2">
                            <a
                              href={`/wiki/${encodeURIComponent(item.slug)}`}
                              class="text-base font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-primary)] no-underline hover:underline"
                            >
                              {item.term}
                            </a>
                            <Badge variant="outline">{item.entry_count} {item.entry_count === 1 ? "meaning" : "meanings"}</Badge>
                          </div>
                          <Show when={item.summary}>
                            <p class="text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-2">{item.summary}</p>
                          </Show>
                          <Show when={item.targets.length > 0}>
                            <div class="flex flex-wrap gap-1.5 pt-1">
                              <For each={item.targets}>
                                {(t) => (
                                  <a
                                    href={`/wiki/${encodeURIComponent(t.slug)}`}
                                    class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[0.7rem] font-medium text-[var(--ink-secondary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                                  >
                                    {t.title}
                                  </a>
                                )}
                              </For>
                            </div>
                          </Show>
                        </div>
                        <a
                          href={`/wiki/${encodeURIComponent(item.slug)}`}
                          class="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] no-underline hover:underline"
                        >
                          Open disambiguation page <ArrowRightIcon class="h-3.5 w-3.5" />
                        </a>
                      </Card>
                    )}
                  </For>
                </div>
              </Show>
            </Show>
          </>
        }
      >
        <Show
          when={effectiveTermData()}
          fallback={
            <div class="space-y-4">
              <Skeleton class="h-8 w-64" />
              <Skeleton class="h-5 w-96 max-w-full" />
              <div class="grid gap-3 sm:grid-cols-2">
                <Skeleton class="h-24 w-full" />
                <Skeleton class="h-24 w-full" />
              </div>
            </div>
          }
        >
          {(d) => (
            <>
              <Title>{d().term} (disambiguation) — {config().siteName}</Title>
              <Meta
                name="description"
                content={`Articles associated with "${d().term}" on ${config().siteName}.`}
              />
              <Script type="application/ld+json">
                {JSON.stringify({
                  "@context": "https://schema.org",
                  "@graph": [
                    {
                      "@type": "CollectionPage",
                      name: `${d().term} (disambiguation)`,
                      description: `Disambiguation page for ${d().term} on ${config().siteName}.`,
                    },
                    {
                      "@type": "BreadcrumbList",
                      itemListElement: [
                        { "@type": "ListItem", position: 1, name: config().siteName, item: "/" },
                        { "@type": "ListItem", position: 2, name: "Disambiguation", item: "/disambiguation" },
                        { "@type": "ListItem", position: 3, name: d().term, item: `/disambiguation/${encodeURIComponent(d().term)}` },
                      ],
                    },
                  ],
                })}
              </Script>

              <div class="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
                <div class="space-y-2 max-w-3xl">
                  <div class="flex flex-wrap items-center gap-2">
                    <Badge variant="default" class="inline-flex items-center gap-1">
                      <DisambiguationIcon class="h-3 w-3" /> Disambiguation
                    </Badge>
                    <Badge variant={d().isExplicit ? "verified" : "outline"}>
                      {d().isExplicit ? "Explicit page" : "Dynamic lookup"}
                    </Badge>
                    <Badge variant="outline">{d().entries.length} {d().entries.length === 1 ? "match" : "matches"}</Badge>
                  </div>
                  <h1 class="text-3xl font-bold tracking-tight">{d().term}</h1>
                  <p class="text-sm text-[var(--ink-secondary)]">
                    <strong>{d().term}</strong> may refer to:
                  </p>
                </div>
                <div class="flex flex-wrap gap-2">
                  <a href="/disambiguation" class="no-underline">
                    <Button variant="outline" size="sm">All disambiguation pages</Button>
                  </a>
                  <Show when={d().page}>
                    {(pg) => (
                      <a href={`/wiki/${encodeURIComponent(pg().slug)}?edit=1`} class="no-underline">
                        <Button variant="secondary" size="sm">
                          <EditIcon class="h-3.5 w-3.5" /> Edit page
                        </Button>
                      </a>
                    )}
                  </Show>
                </div>
              </div>

              <Show when={d().entries.length > 4}>
                <div class="max-w-md">
                  <Input
                    type="search"
                    value={filterQuery()}
                    onInput={(e) => setFilterQuery(e.currentTarget.value)}
                    placeholder={`Filter "${d().term}" meanings…`}
                    aria-label="Filter disambiguation meanings"
                  />
                </div>
              </Show>

              <Show
                when={d().entries.length > 0}
                fallback={
                  <Card class="p-8 text-center space-y-4">
                    <h2 class="text-xl font-semibold">No articles match &ldquo;{d().term}&rdquo; yet</h2>
                    <p class="text-sm text-[var(--ink-secondary)] max-w-lg mx-auto">
                      There isn&apos;t an explicit disambiguation page or matching article for this title yet.
                    </p>
                    <div class="flex flex-wrap justify-center gap-2">
                      <a
                        href={`/wiki/${encodeURIComponent(d().normalizedSlug || d().term.replace(/\s+/g, "_"))}?edit=1`}
                        class="no-underline"
                        onClick={(e) => {
                          if (!user()) {
                            e.preventDefault();
                            openAuthModal("login");
                          }
                        }}
                      >
                        <Button size="sm">
                          <EditIcon class="h-3.5 w-3.5" /> Create &ldquo;{d().term}&rdquo; article
                        </Button>
                      </a>
                      <a href="/explore" class="no-underline">
                        <Button variant="outline" size="sm">
                          <FocusIcon class="h-3.5 w-3.5" /> Open Article Explorer
                        </Button>
                      </a>
                    </div>
                  </Card>
                }
              >
                <div class="space-y-6">
                  <For each={filteredGroups()}>
                    {([kind, items]) => (
                      <section class="space-y-3">
                        <div class="flex items-center gap-2">
                          <h2 class="text-lg font-semibold text-[var(--ink-primary)]">{friendlyEntityKind(kind)}</h2>
                          <Badge variant="outline">{items.length}</Badge>
                        </div>
                        <div class="grid gap-3 sm:grid-cols-2">
                          <For each={items}>
                            {(entry) => (
                              <Card class="p-4 flex flex-col justify-between gap-3 hover:border-[var(--accent-primary)] transition-colors">
                                <div class="space-y-1.5">
                                  <div class="flex flex-wrap items-center justify-between gap-2">
                                    <a
                                      href={`/wiki/${encodeURIComponent(entry.slug)}`}
                                      class="text-base font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                                    >
                                      {entry.title}
                                    </a>
                                    <div class="flex items-center gap-1.5">
                                      <Badge variant="outline">{friendlyEntityKind(entry.entity_kind)}</Badge>
                                      <Show when={entry.source === "alias"}>
                                        <Badge variant="undocumented">alias</Badge>
                                      </Show>
                                    </div>
                                  </div>
                                  <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                                    {entry.relation_label || entry.summary}
                                  </p>
                                  <Show when={entry.categories.length > 0}>
                                    <div class="flex flex-wrap gap-1 pt-0.5">
                                      <For each={entry.categories}>
                                        {(cat) => (
                                          <span class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2 py-0.5 text-[0.66rem] text-[var(--ink-muted)]">
                                            {cat}
                                          </span>
                                        )}
                                      </For>
                                    </div>
                                  </Show>
                                </div>
                                <div class="flex flex-wrap items-center gap-4 text-xs pt-1 border-t border-[var(--border-subtle)]">
                                  <a
                                    href={`/wiki/${encodeURIComponent(entry.slug)}`}
                                    class="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] no-underline hover:underline"
                                  >
                                    Open article <ArrowRightIcon class="h-3.5 w-3.5" />
                                  </a>
                                  <Show when={entry.node_key}>
                                    {(nk) => (
                                      <a
                                        href={`/explore?focus=${encodeURIComponent(nk())}`}
                                        class="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--accent-primary)] no-underline hover:underline"
                                      >
                                        <FocusIcon class="h-3 w-3" /> Explore graph
                                      </a>
                                    )}
                                  </Show>
                                </div>
                              </Card>
                            )}
                          </For>
                        </div>
                      </section>
                    )}
                  </For>
                </div>
              </Show>

              <Show when={d().page?.rendered_html}>
                <Card class="p-5 space-y-2">
                  <div class="eyebrow">Notes from {d().page!.title}</div>
                  <div class="wiki-prose" innerHTML={d().page!.rendered_html} />
                </Card>
              </Show>

              <div class="gw-disambig-notice">
                <DisambiguationIcon class="h-5 w-5 shrink-0 text-[var(--accent-primary)] mt-0.5" />
                <div class="space-y-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  <p class="m-0">
                    <strong class="text-[var(--ink-primary)]">This disambiguation page lists articles associated with the title &ldquo;{d().term}&rdquo;.</strong>
                  </p>
                  <p class="m-0">
                    If an internal link led you here, you can update that link to point directly to the intended article so readers land in the right place on the first click.
                  </p>
                </div>
              </div>
            </>
          )}
        </Show>
      </Show>
    </div>
  );
}
