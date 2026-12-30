import { Meta, Title } from "@solidjs/meta";
import { useSearchParams } from "@solidjs/router";
import { createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { Skeleton } from "../../ui-modern/components/ui/card.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import type { EgoEdgeItem, EgoGraphResponse, GraphNodeView, SliceTreeNode, SliceTreeResponse } from "../../ui-modern/lib/types.ts";
import { useClassicPage } from "../lib/classic-page-context.tsx";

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

export default function ClassicExplorePage(props: { initialExplore?: any }) {
  const { config } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra } = useClassicPage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [slices, setSlices] = createSignal<SliceMeta[]>([]);
  const [sliceSlug, setSliceSlug] = createSignal<string>(props.initialExplore?.sliceSlug || "overview");
  const [sliceTree, setSliceTree] = createSignal<SliceTreeResponse | null>(null);
  const [allNodes, setAllNodes] = createSignal<GraphNodeView[]>([]);
  const [ego, setEgo] = createSignal<EgoGraphResponse | null>(null);
  const [loadingEgo, setLoadingEgo] = createSignal(false);

  const effectiveSlices = (): SliceMeta[] =>
    slices().length > 0 ? slices() : ((props.initialExplore?.slices ?? []) as SliceMeta[]);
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
    setCurrentSlug(undefined);
    setRightRailExtra(null);
    setToc([
      { id: "explorer-views", text: "Browse Views", level: 2 },
      { id: "starting-articles", text: "Starting Articles", level: 2 },
    ]);

    if (props.initialExplore?.sliceTree && props.initialExplore?.nodes) {
      const requestedFocus = typeof searchParams.focus === "string" ? searchParams.focus : "";
      if (requestedFocus && requestedFocus !== props.initialExplore?.focusKey) {
        void focusNode(requestedFocus);
      }
      if (!props.initialExplore?.slices?.length) {
        void (async () => {
          const sr = await fetch("/api/v1/graph/slices");
          if (sr.ok) setSlices((await sr.json()).slices || []);
        })();
      }
      return;
    }

    void (async () => {
      const sr = await fetch("/api/v1/graph/slices");
      let loadedSlices: SliceMeta[] = [];
      if (sr.ok) {
        loadedSlices = (await sr.json()).slices || [];
        setSlices(loadedSlices);
      }
      await loadSlice(loadedSlices[0]?.slug || "overview");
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

  onCleanup(() => {
    setToc([]);
  });

  const renderTree = (nodes: SliceTreeNode[], depth = 0) => (
    <ul style={{ "list-style": "none", margin: depth === 0 ? "0" : "0.25rem 0 0.25rem 0.9rem", padding: depth === 0 ? "0" : "0 0 0 0.65rem", "border-left": depth === 0 ? "0" : "1px solid var(--border-color-muted)" }}>
      <For each={nodes}>
        {(item) => {
          const isFocused = () => effectiveEgo()?.focus?.node_key === item.node.node_key;
          return (
            <li style={{ margin: "0.18rem 0" }}>
              <button
                type="button"
                onClick={() => void focusNode(item.node.node_key)}
                style={{
                  display: "flex",
                  width: "100%",
                  "align-items": "center",
                  "justify-content": "space-between",
                  gap: "0.5rem",
                  padding: "0.3rem 0.5rem",
                  border: "0",
                  "border-radius": "4px",
                  cursor: "pointer",
                  "text-align": "left",
                  "font-size": "0.82rem",
                  background: isFocused() ? "var(--background-color-progressive-subtle)" : "transparent",
                  color: isFocused() ? "var(--color-emphasized)" : "var(--color-link)",
                  "font-weight": isFocused() ? "700" : "400",
                }}
              >
                <span class="truncate">{item.node.display_name}</span>
                <Show when={item.edge_type_from_parent}>
                  <span style={{ "font-size": "0.7rem", color: "var(--color-subtle)", "flex-shrink": "0" }}>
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
    <article class="mw-body">
      <Title>Article Explorer — {config().siteName}</Title>
      <Meta name="description" content={`Browse ${config().siteName} articles by topic view and follow connections.`} />

      <div class="vector-page-titlebar">
        <h1 class="firstHeading">Article Explorer</h1>
        <div class="vector-page-titlebar-meta">
          <span class="hybrid-badge hybrid-badge-neutral">Browse Connections</span>
        </div>
      </div>

      <div id="explorer-views" style={{ display: "flex", gap: "0.45rem", "flex-wrap": "wrap", margin: "0.9rem 0" }}>
        <For each={effectiveSlices()}>
          {(item) => (
            <button
              type="button"
              class={`hybrid-btn ${sliceSlug() === item.slug ? "hybrid-btn-primary" : ""}`}
              onClick={() => void loadSlice(item.slug)}
            >
              {item.name}
            </button>
          )}
        </For>
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start w-full">
        <div class="mw-card lg:col-span-5 min-w-0 min-h-[22rem] w-full overflow-hidden">
          <Show
            when={effectiveSliceTree()}
            fallback={
              <div class="space-y-2">
                <Skeleton class="h-4 w-4/5" />
                <Skeleton class="h-6 w-full" />
                <Skeleton class="h-6 w-5/6 ml-4" />
                <Skeleton class="h-6 w-full" />
                <Skeleton class="h-6 w-4/5 ml-4" />
              </div>
            }
          >
            {(s) => (
              <div>
                <p style={{ margin: "0 0 0.65rem", "font-size": "0.82rem", color: "var(--color-subtle)" }}>
                  {s().slice.description}
                </p>
                {renderTree(s().roots)}
              </div>
            )}
          </Show>
        </div>

        <div class="mw-card lg:col-span-7 min-w-0 min-h-[22rem] w-full overflow-hidden">
          <Show
            when={effectiveEgo()}
            fallback={
              <div class="space-y-3">
                <Skeleton class="h-5 w-32 rounded-full" />
                <Skeleton class="h-7 w-2/3" />
                <Skeleton class="h-4 w-full" />
                <div class="grid gap-4 sm:grid-cols-2 pt-2">
                  <Skeleton class="h-24 w-full" />
                  <Skeleton class="h-24 w-full" />
                </div>
              </div>
            }
          >
            {(e) => (
              <div class="space-y-4">
                <div style={{ display: "flex", "justify-content": "space-between", "align-items": "flex-start", gap: "0.75rem", "flex-wrap": "wrap", "border-bottom": "1px solid var(--border-color-muted)", "padding-bottom": "0.75rem" }}>
                  <div>
                    <span class="hybrid-badge hybrid-badge-docs" style={{ "margin-bottom": "0.3rem" }}>
                      {e().focus.entity_kind.replace(/_/g, " ")}
                    </span>
                    <h2 style={{ margin: "0.2rem 0", "font-family": "var(--mw-heading-font)", "font-size": "1.4rem", "font-weight": "500", color: "var(--color-emphasized)" }}>
                      {e().focus.display_name}
                    </h2>
                    <p style={{ margin: "0", "font-size": "0.86rem", color: "var(--color-subtle)" }}>{e().focus.summary}</p>
                  </div>
                  <Show when={e().focus.page_slug}>
                    <a class="hybrid-btn hybrid-btn-primary" href={`/wiki/${encodeURIComponent(e().focus.page_slug!)}`} style={{ "text-decoration": "none" }}>
                      Open Article
                    </a>
                  </Show>
                </div>

                <Show when={!loadingEgo()} fallback={<Skeleton class="h-24 w-full" />}>
                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <div style={{ "font-size": "0.75rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)", "margin-bottom": "0.4rem" }}>
                        Links To ({e().outbound.length})
                      </div>
                      <Show
                        when={e().outbound.length > 0}
                        fallback={<p style={{ "font-size": "0.8rem", color: "var(--color-subtle)", margin: "0" }}>No outgoing links yet.</p>}
                      >
                        <ul class="vector-tools-list">
                          <For each={e().outbound}>
                            {(edge: EgoEdgeItem) => (
                              <li style={{ "margin-bottom": "0.45rem" }}>
                                <button
                                  type="button"
                                  onClick={() => void focusNode(edge.neighbor.node_key)}
                                  style={{ background: "none", border: "0", padding: "0", color: "var(--color-link)", cursor: "pointer", "text-align": "left", "font-size": "0.84rem" }}
                                >
                                  &rarr; {edge.neighbor.display_name}
                                </button>
                                <div style={{ "font-size": "0.72rem", color: "var(--color-subtle)" }}>
                                  {friendlyRelation(edge.edge_type)}
                                </div>
                              </li>
                            )}
                          </For>
                        </ul>
                      </Show>
                    </div>

                    <div>
                      <div style={{ "font-size": "0.75rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)", "margin-bottom": "0.4rem" }}>
                        Linked From ({e().inbound.length})
                      </div>
                      <Show
                        when={e().inbound.length > 0}
                        fallback={<p style={{ "font-size": "0.8rem", color: "var(--color-subtle)", margin: "0" }}>No incoming links yet.</p>}
                      >
                        <ul class="vector-tools-list">
                          <For each={e().inbound}>
                            {(edge: EgoEdgeItem) => (
                              <li style={{ "margin-bottom": "0.45rem" }}>
                                <button
                                  type="button"
                                  onClick={() => void focusNode(edge.neighbor.node_key)}
                                  style={{ background: "none", border: "0", padding: "0", color: "var(--color-link)", cursor: "pointer", "text-align": "left", "font-size": "0.84rem" }}
                                >
                                  &larr; {edge.neighbor.display_name}
                                </button>
                                <div style={{ "font-size": "0.72rem", color: "var(--color-subtle)" }}>
                                  {friendlyRelation(edge.edge_type)}
                                </div>
                              </li>
                            )}
                          </For>
                        </ul>
                      </Show>
                    </div>
                  </div>
                </Show>
              </div>
            )}
          </Show>
        </div>
      </div>

      <div id="starting-articles" class="mw-card" style={{ "margin-top": "1rem" }}>
        <div style={{ "font-size": "0.75rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)", "margin-bottom": "0.5rem" }}>
          Starting Articles
        </div>
        <div class="flex min-h-[2rem] flex-wrap gap-2">
          <Show
            when={effectiveNodes().length > 0}
            fallback={<For each={[0, 1, 2, 3, 4]}>{() => <Skeleton class="h-8 w-28" />}</For>}
          >
            <For each={effectiveNodes().filter((n) => n.entry_point_tier === 1)}>
              {(n) => (
                <button type="button" class="hybrid-btn" onClick={() => void focusNode(n.node_key)}>
                  {n.display_name}
                </button>
              )}
            </For>
          </Show>
        </div>
      </div>
    </article>
  );
}
