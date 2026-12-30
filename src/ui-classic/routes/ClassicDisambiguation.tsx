import { Meta, Script, Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { useAuth } from "../../ui-shared/auth-context.tsx";
import { friendlyEntityKind } from "../../ui-shared/wiki-helpers.ts";
import { Skeleton } from "../../ui-modern/components/ui/card.tsx";
import { DisambiguationIcon } from "../../ui-modern/components/ui/icons.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import type {
  DisambiguationEntry,
  DisambiguationPageSummary,
  DisambiguationResolution,
} from "../../ui-modern/lib/types.ts";
import { useClassicPage } from "../lib/classic-page-context.tsx";

export default function ClassicDisambiguationPage(props: { initialData?: any }) {
  const params = useParams();
  const { user, openAuthModal } = useAuth();
  const { config } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra, setLeftExploreExtra } = useClassicPage();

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
    if (!effectiveTermData()) setLoading(true);
    setFilterQuery("");
    try {
      const res = await fetch(`/api/v1/disambiguation/${encodeURIComponent(raw)}`);
      if (res.ok) {
        const data = (await res.json()) as DisambiguationResolution;
        setTermData(data);
        setLoadedTermKey(key);
        setToc(
          Object.keys(data.groupedByKind || {}).map((k) => ({
            id: `kind-${k.replace(/[^a-z0-9]+/gi, "-")}`,
            text: friendlyEntityKind(k),
            level: 2,
          }))
        );
      } else {
        setTermData(null);
      }
    } finally {
      setLoading(false);
    }
  };

  onSettled(() => {
    setCurrentSlug(undefined);
    setRightRailExtra(null);
    setLeftExploreExtra(null);
    if (typeof window === "undefined") return;
    if (isIndexMode()) {
      setToc([]);
      if (!effectiveIndex()) void loadIndex();
    } else {
      const existing = effectiveTermData();
      if (existing) {
        setToc(
          Object.keys(existing.groupedByKind || {}).map((k) => ({
            id: `kind-${k.replace(/[^a-z0-9]+/gi, "-")}`,
            text: friendlyEntityKind(k),
            level: 2,
          }))
        );
      }
      void loadTerm(currentTerm());
    }
  });

  createEffect(
    () => currentTerm(),
    (term) => {
      if (typeof window === "undefined") return;
      if (!term.trim()) {
        setToc([]);
        if (!effectiveIndex()) void loadIndex();
        return;
      }
      if (loadedTermKey() !== term.trim().toLowerCase()) {
        void loadTerm(term);
      }
    }
  );

  onCleanup(() => {
    setToc([]);
  });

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
    <article class="mw-body">
      <Show
        when={!isIndexMode()}
        fallback={
          <>
            <Title>Disambiguation Pages — {config().siteName}</Title>
            <Meta
              name="description"
              content={`Index of disambiguation pages on ${config().siteName}.`}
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

            <div class="vector-page-titlebar">
              <h1 class="firstHeading">Disambiguation Pages</h1>
              <div class="vector-page-titlebar-meta">
                <span class="hybrid-badge hybrid-badge-docs" style={{ display: "inline-flex", gap: "0.3rem" }}>
                  <DisambiguationIcon class="h-3.5 w-3.5" /> Index
                </span>
              </div>
            </div>

            <div class="mw-sitesub">From {config().siteName}</div>

            <div class="mw-parser-output">
              <p>
                Disambiguation pages separate articles that share a common name, alias, or broad term. Select an entry
                below to jump directly to the intended article.
              </p>

              <Show
                when={!loading() && effectiveIndex() !== null}
                fallback={<div class="space-y-2"><Skeleton class="h-6 w-full" /><Skeleton class="h-6 w-5/6" /></div>}
              >
                <Show
                  when={(effectiveIndex() || []).length > 0}
                  fallback={
                    <div class="ambox ambox-disambig">
                      <DisambiguationIcon class="h-5 w-5 shrink-0" />
                      <div>
                        <div class="ambox-title">No disambiguation pages yet</div>
                        <p style={{ margin: "0" }}>
                          Mark an article as a disambiguation page in the editor, or add <code>{"{{disambiguation}}"}</code> to its source.
                        </p>
                      </div>
                    </div>
                  }
                >
                  <table class="wikitable">
                    <thead>
                      <tr>
                        <th>Term</th>
                        <th>Summary</th>
                        <th>Meanings</th>
                        <th>Targets</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={effectiveIndex() || []}>
                        {(item) => (
                          <tr>
                            <td>
                              <a href={`/wiki/${encodeURIComponent(item.slug)}`}>
                                <strong>{item.term}</strong>
                              </a>
                            </td>
                            <td>{item.summary}</td>
                            <td>{item.entry_count}</td>
                            <td>
                              <For each={item.targets}>
                                {(t, idx) => (
                                  <>
                                    <Show when={idx() > 0}> &middot; </Show>
                                    <a href={`/wiki/${encodeURIComponent(t.slug)}`}>{t.title}</a>
                                  </>
                                )}
                              </For>
                            </td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </Show>
              </Show>
            </div>
          </>
        }
      >
        <Show
          when={effectiveTermData()}
          fallback={
            <div class="space-y-3 py-4">
              <Skeleton class="h-8 w-64" />
              <Skeleton class="h-4 w-full" />
              <Skeleton class="h-4 w-3/4" />
            </div>
          }
        >
          {(d) => (
            <>
              <Title>{d().term} (disambiguation) — {config().siteName}</Title>
              <Meta name="description" content={`Articles associated with "${d().term}" on ${config().siteName}.`} />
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

              <div class="vector-page-titlebar">
                <h1 class="firstHeading">{d().term}</h1>
                <div class="vector-page-titlebar-meta">
                  <span class="hybrid-badge hybrid-badge-docs" style={{ display: "inline-flex", gap: "0.3rem" }}>
                    <DisambiguationIcon class="h-3.5 w-3.5" /> Disambiguation
                  </span>
                  <span class={`hybrid-badge ${d().isExplicit ? "hybrid-badge-live" : "hybrid-badge-neutral"}`}>
                    {d().isExplicit ? "Explicit page" : "Dynamic lookup"}
                  </span>
                </div>
              </div>

              <div class="vector-page-toolbar" role="navigation" aria-label="Disambiguation actions">
                <ul class="vector-menu-tabs">
                  <li class="selected"><a href={`/disambiguation/${encodeURIComponent(d().term)}`}>Disambiguation</a></li>
                  <li><a href="/disambiguation">All pages</a></li>
                </ul>
                <ul class="vector-menu-tabs">
                  <Show when={d().page}>
                    {(pg) => (
                      <>
                        <li><a href={`/wiki/${encodeURIComponent(pg().slug)}`}>Open page</a></li>
                        <li><a href={`/wiki/${encodeURIComponent(pg().slug)}?edit=1`}>Edit source</a></li>
                      </>
                    )}
                  </Show>
                </ul>
              </div>

              <div class="mw-sitesub">From {config().siteName}</div>

              <div class="mw-parser-output">
                <p>
                  <strong>{d().term}</strong> may refer to:
                </p>

                <Show when={d().entries.length > 4}>
                  <div style={{ "margin-bottom": "0.85rem", "max-width": "22rem" }}>
                    <input
                      type="search"
                      class="mw-input"
                      style={{ width: "100%", "box-sizing": "border-box" }}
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
                    <div class="ambox ambox-notice">
                      <div class="ambox-title">No articles match &ldquo;{d().term}&rdquo; yet</div>
                      <p style={{ margin: "0 0 0.6rem" }}>
                        There isn&apos;t an explicit disambiguation page or matching article for this title yet.
                      </p>
                      <div style={{ display: "flex", gap: "0.5rem", "flex-wrap": "wrap" }}>
                        <a
                          href={`/wiki/${encodeURIComponent(d().normalizedSlug || d().term.replace(/\s+/g, "_"))}?edit=1`}
                          class="hybrid-btn hybrid-btn-primary"
                          onClick={(e) => {
                            if (!user()) {
                              e.preventDefault();
                              openAuthModal("login");
                            }
                          }}
                        >
                          Create &ldquo;{d().term}&rdquo; article
                        </a>
                        <a href="/explore" class="hybrid-btn">Browse Article Explorer</a>
                      </div>
                    </div>
                  }
                >
                  <For each={filteredGroups()}>
                    {([kind, items]) => (
                      <section id={`kind-${kind.replace(/[^a-z0-9]+/gi, "-")}`}>
                        <h2>{friendlyEntityKind(kind)} ({items.length})</h2>
                        <ul class="mw-disambig-list">
                          <For each={items}>
                            {(entry) => (
                              <li>
                                <a href={`/wiki/${encodeURIComponent(entry.slug)}`}>
                                  <strong>{entry.title}</strong>
                                </a>
                                <Show when={entry.source === "alias"}>
                                  {" "}
                                  <span class="hybrid-badge hybrid-badge-warn">alias</span>
                                </Show>
                                <Show when={entry.relation_label || entry.summary}>
                                  <span> — {entry.relation_label || entry.summary}</span>
                                </Show>
                                <Show when={entry.node_key}>
                                  {(nk) => (
                                    <span style={{ "margin-left": "0.5rem", "font-size": "0.82em" }}>
                                      (<a href={`/explore?focus=${encodeURIComponent(nk())}`}>graph</a>)
                                    </span>
                                  )}
                                </Show>
                              </li>
                            )}
                          </For>
                        </ul>
                      </section>
                    )}
                  </For>
                </Show>

                <Show when={d().page?.rendered_html}>
                  <div class="mw-card" style={{ "margin-top": "1rem" }}>
                    <div innerHTML={d().page!.rendered_html} />
                  </div>
                </Show>

                <div class="ambox ambox-disambig">
                  <DisambiguationIcon class="h-5 w-5 shrink-0" />
                  <div>
                    <strong>This disambiguation page lists articles associated with the title &ldquo;{d().term}&rdquo;.</strong>
                    <p style={{ margin: "0.2rem 0 0", "font-size": "0.88em", color: "var(--color-subtle)" }}>
                      If an internal link led you here, you may wish to change the link to point directly to the intended article.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </Show>
      </Show>
    </article>
  );
}
