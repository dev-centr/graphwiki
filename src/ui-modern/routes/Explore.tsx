import { Meta, Title } from "@solidjs/meta";
import { useSearchParams } from "@solidjs/router";
import { createSignal, For, onSettled, Show } from "solid-js";
import { HaloBadge, HaloSegmented } from "@hci-nerdz/cult-ui-solid";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card, Skeleton } from "../components/ui/card.tsx";
import { FocusIcon, GraphIcon, LayersIcon } from "../components/ui/icons.tsx";
import { useSiteConfig } from "../lib/site-config-context.tsx";
import type { EgoEdgeItem, EgoGraphResponse, GraphNodeView, SliceTreeNode, SliceTreeResponse } from "../lib/types.ts";

interface SliceMeta {
  slug: string;
  name: string;
  description?: string;
}

const RELATION_LABELS: Record<string, string> = {
  implements: "Implements",
  includes: "Includes",
  contains: "Includes",
  inhabits: "Inhabits",
  preys_on: "Preys on",
  symbiotic_with: "Symbiotic with",
  powered_by: "Powered by",
  configured_by: "Configured by",
  depends_on: "Depends on",
  conflicts_with: "Conflicts with",
  supersedes: "Replaces",
  documents: "Documented in",
  observed_in: "Observed in",
  references: "References",
  aliases: "Also known as",
};

const friendlyRelation = (raw: string) => {
  if (RELATION_LABELS[raw]) return RELATION_LABELS[raw];
  const label = raw.replace(/_/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export default function ExplorePage(props: { initialExplore?: any }) {
  const { config } = useSiteConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const [slices, setSlices] = createSignal<SliceMeta[]>([]);
  const [sliceSlug, setSliceSlug] = createSignal<string>(props.initialExplore?.sliceSlug || "overview");
  const [sliceTree, setSliceTree] = createSignal<SliceTreeResponse | null>(null);
  const [allNodes, setAllNodes] = createSignal<GraphNodeView[]>([]);
  const [ego, setEgo] = createSignal<EgoGraphResponse | null>(null);
  const [loadingEgo, setLoadingEgo] = createSignal(false);

  const effectiveSlices = (): SliceMeta[] =>
    slices().length > 0 ? slices() : ((props.initialExplore?.slices ?? []) as SliceMeta[]);
  const activeSliceMeta = () => effectiveSlices().find((s) => s.slug === sliceSlug());
  const effectiveSliceTree = (): SliceTreeResponse | null =>
    sliceTree() ??
    (sliceSlug() === (props.initialExplore?.sliceSlug || "overview")
      ? (props.initialExplore?.sliceTree ?? null)
      : null);
  const effectiveNodes = (): GraphNodeView[] =>
    allNodes().length > 0 ? allNodes() : ((props.initialExplore?.nodes ?? []) as GraphNodeView[]);
  const effectiveEgo = (): EgoGraphResponse | null => ego() ?? props.initialExplore?.ego ?? null;

  const loadSlice = async (slug: string) => {
    setSliceSlug(slug);
    const res = await fetch(`/api/v1/graph/slice/${encodeURIComponent(slug)}`);
    if (res.ok) setSliceTree(await res.json());
  };

  const focusNode = async (nodeKey: string) => {
    setLoadingEgo(true);
    setSearchParams({ focus: nodeKey });
    try {
      const res = await fetch(`/api/v1/graph/ego/${encodeURIComponent(nodeKey)}`);
      if (res.ok) setEgo(await res.json());
    } finally {
      setLoadingEgo(false);
    }
  };

  onSettled(() => {
    if (props.initialExplore?.sliceTree && props.initialExplore?.nodes) {
      const requestedFocus = typeof searchParams.focus === "string" ? searchParams.focus : "";
      if (requestedFocus && requestedFocus !== props.initialExplore?.focusKey) {
        void focusNode(requestedFocus);
      }
      if (!props.initialExplore?.slices?.length) {
        void (async () => {
          const sr = await fetch("/api/v1/graph/slices");
          if (sr.ok) {
            const sd = await sr.json();
            setSlices(sd.slices || []);
          }
        })();
      }
      return;
    }
    void (async () => {
      const sr = await fetch("/api/v1/graph/slices");
      let loadedSlices: SliceMeta[] = [];
      if (sr.ok) {
        const sd = await sr.json();
        loadedSlices = sd.slices || [];
        setSlices(loadedSlices);
      }
      const firstSlug = loadedSlices[0]?.slug || "overview";
      await loadSlice(firstSlug);
      let nodes: GraphNodeView[] = [];
      const nr = await fetch("/api/v1/graph/nodes");
      if (nr.ok) {
        const nd = await nr.json();
        nodes = nd.nodes || [];
        setAllNodes(nodes);
      }
      const initialFocus =
        typeof searchParams.focus === "string"
          ? searchParams.focus
          : nodes.find((n) => n.entry_point_tier === 1)?.node_key || nodes[0]?.node_key || "";
      if (initialFocus) await focusNode(initialFocus);
    })();
  });

  const renderTree = (nodes: SliceTreeNode[], depth = 0) => (
    <ul class={depth === 0 ? "space-y-2" : "mt-1.5 ml-4 border-l border-[var(--border-subtle)] pl-3 space-y-1.5"}>
      <For each={nodes}>
        {(item) => {
          const isFocused = () => effectiveEgo()?.focus?.node_key === item.node.node_key;
          return (
            <li>
              <button
                type="button"
                onClick={() => void focusNode(item.node.node_key)}
                class={`flex w-full min-w-0 items-center justify-between gap-2 rounded-[var(--radius-control)] px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  isFocused()
                    ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-semibold"
                    : "hover:bg-[var(--surface-muted)] text-[var(--ink-primary)]"
                }`}
              >
                <span class="truncate min-w-0 flex-1">{item.node.display_name}</span>
                <Show when={item.edge_type_from_parent}>
                  <span class="shrink-0 text-[0.65rem] text-[var(--ink-muted)]">
                    {friendlyRelation(item.edge_type_from_parent!)}
                  </span>
                </Show>
              </button>
              <Show when={item.children.length > 0}>{renderTree(item.children, depth + 1)}</Show>
            </li>
          );
        }}
      </For>
    </ul>
  );

  return (
    <div class="mswiki-container py-8 space-y-6">
      <Title>Article Explorer — {config().siteName}</Title>
      <Meta
        name="description"
        content={`Browse ${config().siteName} articles by topic view and jump directly between connected entries.`}
      />

      <div class="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <div class="eyebrow inline-flex items-center gap-1.5">
          <GraphIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          Browse Connections
        </div>
        <h1 class="text-3xl font-bold tracking-tight">Article Explorer</h1>
        <p class="max-w-3xl text-sm text-[var(--ink-secondary)]">
          Pick a view below and select any article to see everything it connects to.
        </p>
        <div class="mswiki-scroll-clean pt-2 w-full max-w-full overflow-x-auto md:overflow-visible px-1.5 py-1.5">
          <Show
            when={effectiveSlices().length > 0}
            fallback={<Skeleton class="h-10 w-full rounded-[var(--radius-pill)]" />}
          >
            <HaloSegmented
              class="w-full min-w-[34rem] md:min-w-0"
              ariaLabel="Browsing view"
              value={sliceSlug()}
              onValueChange={(v) => void loadSlice(v)}
              items={effectiveSlices().map((s) => ({ value: s.slug, label: s.name }))}
            />
          </Show>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start w-full">
        {/* View List */}
        <Card class="min-w-0 min-h-[24rem] w-full overflow-hidden lg:col-span-5 p-5 space-y-4">
          <div class="eyebrow inline-flex items-center gap-1.5">
            <LayersIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            {activeSliceMeta()?.name || effectiveSliceTree()?.slice?.name || "Browse View"}
          </div>
          <Show
            when={effectiveSliceTree()}
            fallback={
              <div class="space-y-2.5">
                <Skeleton class="h-3.5 w-4/5" />
                <Skeleton class="h-7 w-full" />
                <Skeleton class="h-7 w-11/12 ml-4" />
                <Skeleton class="h-7 w-4/5 ml-4" />
                <Skeleton class="h-7 w-full" />
                <Skeleton class="h-7 w-11/12 ml-4" />
              </div>
            }
          >
            {(s) => (
              <div class="space-y-3">
                <p class="text-xs text-[var(--ink-secondary)]">{s().slice.description}</p>
                {renderTree(s().roots)}
              </div>
            )}
          </Show>
        </Card>

        {/* Selected Article Connections */}
        <Card class="min-w-0 min-h-[24rem] w-full overflow-hidden lg:col-span-7 p-5 space-y-5">
          <Show
            when={effectiveEgo()}
            fallback={
              <div class="space-y-4">
                <div class="space-y-2 border-b border-[var(--border-subtle)] pb-4">
                  <div class="flex gap-2">
                    <Skeleton class="h-[22px] w-32 rounded-full" />
                    <Skeleton class="h-[22px] w-24 rounded-full" />
                  </div>
                  <Skeleton class="h-8 w-2/3" />
                  <Skeleton class="h-4 w-full" />
                </div>
                <div class="grid gap-4 sm:grid-cols-2">
                  <div class="space-y-2.5">
                    <div class="eyebrow">Links To</div>
                    <Skeleton class="h-[4.25rem] w-full" />
                    <Skeleton class="h-[4.25rem] w-full" />
                  </div>
                  <div class="space-y-2.5">
                    <div class="eyebrow">Linked From</div>
                    <Skeleton class="h-[4.25rem] w-full" />
                    <Skeleton class="h-[4.25rem] w-full" />
                  </div>
                </div>
              </div>
            }
          >
            {(e) => (
              <>
                <div class="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                  <div class="space-y-1.5 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <HaloBadge>
                        <FocusIcon class="h-3 w-3 mr-1" /> Selected Article
                      </HaloBadge>
                      <Badge variant="default">{e().focus.entity_kind.replace(/_/g, " ")}</Badge>
                    </div>
                    <h2 class="text-2xl font-bold tracking-tight">{e().focus.display_name}</h2>
                    <p class="text-sm text-[var(--ink-secondary)]">{e().focus.summary}</p>
                  </div>
                  <Show when={e().focus.page_slug}>
                    <a href={`/wiki/${encodeURIComponent(e().focus.page_slug!)}`} class="no-underline shrink-0">
                      <Button size="sm">Open Article</Button>
                    </a>
                  </Show>
                </div>

                <div class="grid gap-4 sm:grid-cols-2">
                  <div class="space-y-2.5">
                    <div class="eyebrow">Links To ({loadingEgo() ? "…" : e().outbound.length})</div>
                    <Show
                      when={!loadingEgo()}
                      fallback={
                        <>
                          <Skeleton class="h-[4.25rem] w-full" />
                          <Skeleton class="h-[4.25rem] w-full" />
                        </>
                      }
                    >
                      <For
                        each={e().outbound}
                        fallback={<p class="text-xs text-[var(--ink-muted)]">No outgoing links from this article yet.</p>}
                      >
                        {(edge: EgoEdgeItem) => (
                          <button
                            type="button"
                            onClick={() => void focusNode(edge.neighbor.node_key)}
                            class="w-full text-left rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3 hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                          >
                            <div class="text-[0.7rem] font-medium text-[var(--accent-primary)]">
                              → {friendlyRelation(edge.edge_type)}
                            </div>
                            <div class="mt-1 text-sm font-medium text-[var(--ink-primary)]">{edge.neighbor.display_name}</div>
                            <Show when={edge.label}>
                              <div class="text-[0.72rem] text-[var(--ink-muted)]">{edge.label}</div>
                            </Show>
                          </button>
                        )}
                      </For>
                    </Show>
                  </div>

                  <div class="space-y-2.5">
                    <div class="eyebrow">Linked From ({loadingEgo() ? "…" : e().inbound.length})</div>
                    <Show
                      when={!loadingEgo()}
                      fallback={
                        <>
                          <Skeleton class="h-[4.25rem] w-full" />
                          <Skeleton class="h-[4.25rem] w-full" />
                        </>
                      }
                    >
                      <For
                        each={e().inbound}
                        fallback={<p class="text-xs text-[var(--ink-muted)]">No other articles link here yet.</p>}
                      >
                        {(edge: EgoEdgeItem) => (
                          <button
                            type="button"
                            onClick={() => void focusNode(edge.neighbor.node_key)}
                            class="w-full text-left rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3 hover:border-[var(--accent-verified)] transition-colors cursor-pointer"
                          >
                            <div class="text-[0.7rem] font-medium text-[var(--accent-verified)]">
                              ← {friendlyRelation(edge.edge_type)}
                            </div>
                            <div class="mt-1 text-sm font-medium text-[var(--ink-primary)]">{edge.neighbor.display_name}</div>
                            <Show when={edge.label}>
                              <div class="text-[0.72rem] text-[var(--ink-muted)]">{edge.label}</div>
                            </Show>
                          </button>
                        )}
                      </For>
                    </Show>
                  </div>
                </div>
              </>
            )}
          </Show>
        </Card>
      </div>

      {/* Starting Articles */}
      <Card class="p-5 space-y-3">
        <div class="eyebrow">Starting Articles</div>
        <div class="flex min-h-[2rem] flex-wrap gap-2">
          <Show
            when={effectiveNodes().length > 0}
            fallback={<For each={[0, 1, 2, 3, 4, 5]}>{() => <Skeleton class="h-[26px] w-32 rounded-full" />}</For>}
          >
            <For each={effectiveNodes().filter((n) => n.entry_point_tier === 1)}>
              {(n) => (
                <button
                  type="button"
                  onClick={() => void focusNode(n.node_key)}
                  class="rounded-[var(--radius-pill)] border border-[var(--accent-primary)]/40 bg-[var(--accent-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--accent-primary)] cursor-pointer hover:opacity-85"
                >
                  {n.display_name}
                </button>
              )}
            </For>
          </Show>
        </div>
      </Card>
    </div>
  );
}
