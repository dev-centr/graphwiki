import { Meta, Script, Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { formatAuthorCredit, parseAuthorCredit, parseKeywords } from "../../core/metadata.ts";
import type { DocumentFormat } from "../../core/site-config.ts";
import { useAuth } from "../../ui-shared/auth-context.tsx";
import { friendlyEntityKind, friendlyRelation, insertEditorMarkup } from "../../ui-shared/wiki-helpers.ts";
import { Skeleton } from "../../ui-modern/components/ui/card.tsx";
import { DisambiguationIcon } from "../../ui-modern/components/ui/icons.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import type { DisambiguatedByRef, DisambiguationEntry, EgoEdgeItem, EgoGraphResponse, SliceTreeResponse } from "../../ui-modern/lib/types.ts";
import { useClassicPage } from "../lib/classic-page-context.tsx";

const FORMAT_LABELS: Record<DocumentFormat, string> = {
  markdown: "Markdown",
  centrmark: "CentrMark (.cmk)",
  wikitext: "Wikitext",
  asciidoc: "AsciiDoc",
  plaintext: "Plain Text",
};

export default function ClassicArticlePage(props: { initialData?: any }) {
  const params = useParams();
  const { user, openAuthModal } = useAuth();
  const { config } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra, setLeftExploreExtra } = useClassicPage();

  const currentSlug = () => params.slug || "Blue_Whale";
  const [mode, setMode] = createSignal<"read" | "edit" | "history">("read");
  const [loading, setLoading] = createSignal(false);
  const [data, setData] = createSignal<any>(null);
  const [history, setHistory] = createSignal<any[]>([]);
  const [historySlug, setHistorySlug] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [slices, setSlices] = createSignal<Array<{ slug: string; name: string }>>([]);
  const [activeSlice, setActiveSlice] = createSignal("overview");
  const [sliceTree, setSliceTree] = createSignal<SliceTreeResponse | null>(null);
  const [disambigFilter, setDisambigFilter] = createSignal("");

  const effectiveSlices = (): Array<{ slug: string; name: string }> =>
    slices().length > 0 ? slices() : ((props.initialData?.slices ?? []) as Array<{ slug: string; name: string }>);
  const effectiveData = () =>
    (data()?.page?.slug === currentSlug() ? data() : null) ??
    (props.initialData?.page?.slug === currentSlug() ? props.initialData : null);
  const effectiveHistory = () =>
    historySlug() === currentSlug() && history().length > 0 ? history() : (effectiveData()?.revisions ?? []);
  const effectiveSliceTree = (): SliceTreeResponse | null =>
    sliceTree() ??
    (activeSlice() === (effectiveData()?.initialSliceSlug || "overview")
      ? (effectiveData()?.initialSlice ?? null)
      : null);

  const [editBody, setEditBody] = createSignal("");
  const [editFormat, setEditFormat] = createSignal<DocumentFormat>("markdown");
  const [editIsDisambiguation, setEditIsDisambiguation] = createSignal(false);
  const [editIsHidden, setEditIsHidden] = createSignal(false);
  const [editSummary, setEditSummary] = createSignal("");
  const [saveMsg, setSaveMsg] = createSignal<string | null>(null);

  const [metaDesc, setMetaDesc] = createSignal("");
  const [metaAudience, setMetaAudience] = createSignal("");
  const [metaUsage, setMetaUsage] = createSignal("");
  const [metaStatus, setMetaStatus] = createSignal("");
  const [metaDiataxis, setMetaDiataxis] = createSignal("");
  const [metaDocType, setMetaDocType] = createSignal("");
  const [metaKeywords, setMetaKeywords] = createSignal("");
  const [metaCanonicalDocs, setMetaCanonicalDocs] = createSignal("");

  const [claimText, setClaimText] = createSignal("");
  const [claimScope, setClaimScope] = createSignal("v1.0");
  const [claimStatus, setClaimStatus] = createSignal("observed");
  const [claimSnippet, setClaimSnippet] = createSignal("");
  const [claimMsg, setClaimMsg] = createSignal<string | null>(null);

  let textareaRef: HTMLTextAreaElement | undefined;

  const enabledFormats = (): DocumentFormat[] =>
    config().enabledFormats?.length ? config().enabledFormats : ["markdown"];

  const ego = (): EgoGraphResponse | null => effectiveData()?.ego ?? null;
  const aliases = (): string[] => (ego()?.focus?.metadata?.aliases as string[]) ?? [];
  const isDisambig = () => Boolean(effectiveData()?.page?.is_disambiguation);
  const disambigEntries = (): DisambiguationEntry[] => effectiveData()?.disambiguation?.entries ?? [];
  const disambigTerm = (): string =>
    effectiveData()?.disambiguation?.term || (effectiveData()?.page?.title || "").replace(/\s*\(disambiguation\)$/i, "");
  const disambiguatedBy = (): DisambiguatedByRef[] => effectiveData()?.disambiguatedBy ?? [];
  const filteredDisambigGroups = createMemo<Array<[string, DisambiguationEntry[]]>>(() => {
    const q = disambigFilter().trim().toLowerCase();
    const entries = !q
      ? disambigEntries()
      : disambigEntries().filter(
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
  const missingTitle = () => (params.slug || "New_Article").replace(/_/g, " ");

  const loadSlice = async (slug: string) => {
    setActiveSlice(slug);
    const res = await fetch(`/api/v1/graph/slice/${encodeURIComponent(slug)}`);
    if (res.ok) setSliceTree(await res.json());
  };

  const renderSliceSidebar = () => (
    <div>
      <div class="mw-tree-ns-title">Browse by View</div>
      <div style={{ padding: "0.2rem 0.25rem 0.45rem" }}>
        <select
          class="mw-select"
          style={{ width: "100%", height: "1.85rem", "font-size": "0.78rem" }}
          value={activeSlice()}
          onChange={(e) => void loadSlice(e.currentTarget.value)}
          aria-label="Select browsing view"
        >
          <For each={effectiveSlices()}>
            {(s) => <option value={s.slug}>{s.name}</option>}
          </For>
        </select>
      </div>
      <Show
        when={effectiveSliceTree()}
        fallback={<p style={{ color: "var(--color-subtle)", "font-size": "0.76rem", padding: "0 0.35rem", margin: "0" }}>Loading view…</p>}
      >
        <ul class="mw-tree-list">
          <For each={effectiveSliceTree()?.roots ?? []}>
            {(root) => (
              <li>
                <a
                  href={root.node.page_slug ? `/wiki/${encodeURIComponent(root.node.page_slug)}` : "#"}
                  class={root.node.page_slug === currentSlug() ? "is-current" : ""}
                  style={{ "font-weight": "600" }}
                >
                  {root.node.display_name}
                </a>
                <Show when={root.children.length > 0}>
                  <ul class="mw-tree-list" style={{ "padding-left": "0.65rem", "border-left": "1px solid var(--border-color-muted)", "margin-left": "0.45rem" }}>
                    <For each={root.children}>
                      {(child) => (
                        <li>
                          <a
                            href={child.node.page_slug ? `/wiki/${encodeURIComponent(child.node.page_slug)}` : "#"}
                            class={child.node.page_slug === currentSlug() ? "is-current" : ""}
                          >
                            {child.node.display_name}
                          </a>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );

  const applyClassicChrome = (d: any, slug: string) => {
    setCurrentSlug(slug);
    setEditBody(d.page.raw_content || "");
    setEditIsDisambiguation(Boolean(d.page.is_disambiguation));
    setEditIsHidden(Boolean(d.page.is_hidden));
    const m = d.metadata || d.page?.metadata || {};
    setMetaDesc(m.description || "");
    setMetaAudience(m.audience || "");
    setMetaUsage(m.usageContext || "");
    setMetaStatus(m.status || "");
    setMetaDiataxis(m.diataxis || "");
    setMetaDocType(m.docType || "");
    setMetaKeywords(Array.isArray(m.keywords) ? m.keywords.join(", ") : "");
    setMetaCanonicalDocs(m.canonicalDocsUrl || "");
    const fmts = enabledFormats();
    const pageFmt = (d.page.content_model || fmts[0]) as DocumentFormat;
    setEditFormat(fmts.includes(pageFmt) ? pageFmt : fmts[0]);
    setToc(
      (d.page.toc || []).map((h: any) => ({
        id: h.id,
        text: h.text,
        level: Number(h.level || 2),
      }))
    );
    setLeftExploreExtra(renderSliceSidebar);
    setRightRailExtra(() => (
      <div>
        <h2 class="vector-rail-heading">Connected Articles</h2>
        <Show
          when={d.ego && Object.keys(d.ego.groupedByType || {}).length > 0}
          fallback={<p style={{ color: "var(--color-subtle)", "font-size": "0.78rem", margin: "0" }}>No linked articles yet.</p>}
        >
          <For each={Object.entries(d.ego.groupedByType || {})}>
            {([edgeType, items]) => (
              <div style={{ "margin-bottom": "0.65rem" }}>
                <div style={{ "font-size": "0.72rem", "font-weight": "700", color: "var(--color-subtle)", "margin-bottom": "0.2rem" }}>
                  {friendlyRelation(edgeType)}
                </div>
                <ul class="vector-tools-list">
                  <For each={items as EgoEdgeItem[]}>
                    {(edge) => (
                      <li>
                        <a
                          href={
                            edge.neighbor.page_slug
                              ? `/wiki/${encodeURIComponent(edge.neighbor.page_slug)}`
                              : `/explore?focus=${encodeURIComponent(edge.neighbor.node_key)}`
                          }
                        >
                          {edge.direction === "inbound" ? "← " : "→ "}
                          {edge.neighbor.display_name}
                        </a>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
            )}
          </For>
        </Show>
      </div>
    ));
  };

  const loadArticle = async (slug: string) => {
    const needsSkeleton = effectiveData()?.page?.slug !== slug;
    if (needsSkeleton) setLoading(true);
    setError(null);
    setSaveMsg(null);
    setDisambigFilter("");
    setCurrentSlug(slug);
    const wantsEdit =
      typeof window !== "undefined" && new URLSearchParams(window.location.search).get("edit") === "1";
    setMode(wantsEdit ? "edit" : "read");

    try {
      const res = await fetch(`/api/v1/pages/${encodeURIComponent(slug)}`);
      if (!res.ok) {
        if (res.status === 404 && wantsEdit && user()) {
          const title = slug.replace(/_/g, " ");
          setData({
            page: { slug, title, raw_content: "## Overview\n\n", rendered_html: "", categories: [], toc: [], is_disambiguation: false },
            ego: null,
            claims: [],
            disambiguation: null,
            disambiguatedBy: [],
          });
          setEditBody("## Overview\n\n");
          setEditIsDisambiguation(/_\(disambiguation\)$/i.test(slug));
          setError(null);
          setMode("edit");
        } else {
          setError(res.status === 404 ? `This page ("${slug.replace(/_/g, " ")}") does not exist yet.` : "Failed to load article.");
          setData(null);
          setToc([]);
          setRightRailExtra(null);
          setLeftExploreExtra(null);
        }
      } else {
        const d = await res.json();
        setData(d);
        applyClassicChrome(d, slug);
      }

      const hRes = await fetch(`/api/v1/pages/${encodeURIComponent(slug)}/history`);
      if (hRes.ok) {
        const hd = await hRes.json();
        setHistory(hd.revisions || []);
        setHistorySlug(slug);
      }
    } finally {
      setLoading(false);
    }
  };

  createEffect(
    () => params.slug || "Blue_Whale",
    (slug) => {
      if (typeof window === "undefined") return;
      const existing = effectiveData();
      if (existing?.page?.slug === slug) {
        setError(null);
        setSaveMsg(null);
        const wantsEdit = new URLSearchParams(window.location.search).get("edit") === "1";
        setMode(wantsEdit ? "edit" : "read");
        applyClassicChrome(existing, slug);
        return;
      }
      void loadArticle(slug);
    }
  );

  createEffect(
    () => activeSlice(),
    (slug) => {
      if (typeof window === "undefined") return;
      if (!effectiveSlices().length) {
        void (async () => {
          const sr = await fetch("/api/v1/graph/slices");
          if (sr.ok) {
            const loaded = ((await sr.json()).slices || []) as Array<{ slug: string; name: string }>;
            setSlices(loaded);
          }
        })();
      }
      if (slug === (effectiveData()?.initialSliceSlug || "overview") && effectiveSliceTree()) return;
      void loadSlice(slug);
    }
  );

  onCleanup(() => {
    setToc([]);
    setRightRailExtra(null);
    setLeftExploreExtra(null);
    setCurrentSlug(undefined);
  });

  const insertMarkup = (before: string, after: string, fallback: string) => {
    insertEditorMarkup(textareaRef, editBody(), setEditBody, before, after, fallback);
  };

  const saveEdit = async (e: Event) => {
    e.preventDefault();
    if (!user()) {
      openAuthModal("login");
      return;
    }
    const slug = params.slug || "Blue_Whale";
    const fmts = enabledFormats();
    const chosenFormat = fmts.length > 1 && fmts.includes(editFormat()) ? editFormat() : fmts[0];
    const res = await fetch(`/api/v1/pages/${encodeURIComponent(slug)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: effectiveData()?.page?.title || slug.replace(/_/g, " "),
        content: editBody(),
        contentModel: chosenFormat,
        isDisambiguation: editIsDisambiguation(),
        isHidden: editIsHidden(),
        summary: editSummary() || "Classic Vector edit",
        metadata: {
          description: metaDesc(),
          audience: metaAudience(),
          usageContext: metaUsage(),
          status: metaStatus(),
          diataxis: metaDiataxis(),
          docType: metaDocType(),
          keywords: parseKeywords(metaKeywords()),
          canonicalDocsUrl: metaCanonicalDocs(),
        },
      }),
    });
    const out = await res.json();
    if (!res.ok) {
      setSaveMsg(out.error || "Failed to save.");
      return;
    }
    setSaveMsg("Saved revision!");
    setEditSummary("");
    await loadArticle(slug);
  };

  const submitClaim = async (e: Event) => {
    e.preventDefault();
    if (!user()) {
      openAuthModal("login");
      return;
    }
    const d = effectiveData();
    const res = await fetch("/api/v1/provenance/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pageId: d?.page?.id,
        nodeId: d?.ego?.focus?.id,
        claimSummary: claimText(),
        scopeKey: claimScope(),
        scopeLabel: claimScope(),
        verificationStatus: claimStatus(),
        reproducibleSnippet: claimSnippet(),
      }),
    });
    if (res.ok) {
      setClaimText("");
      setClaimSnippet("");
      setClaimMsg("Version note recorded.");
      await loadArticle(params.slug || "Blue_Whale");
    } else {
      const err = await res.json();
      setClaimMsg(err.error || "Failed to record note.");
    }
  };

  const statusClass = (s: string) => {
    if (s === "verified") return "hybrid-badge-live";
    if (s === "observed" || s === "undocumented") return "hybrid-badge-warn";
    if (s === "disputed" || s === "deprecated") return "hybrid-badge-danger";
    return "hybrid-badge-neutral";
  };

  return (
    <article class="mw-body">
      <Show when={effectiveData()?.page}>
        {(p) => {
          const meta = () => effectiveData()?.metadata || p().metadata || {};
          const origCredit = () => formatAuthorCredit(parseAuthorCredit(p().orig_author_json) || meta().origAuthor);
          const lastCredit = () =>
            formatAuthorCredit(
              effectiveData()?.latestAuthor ||
                (effectiveHistory()[0]
                  ? {
                      name: effectiveHistory()[0].author_name,
                      harness: effectiveHistory()[0].agent_harness || undefined,
                      model: effectiveHistory()[0].agent_model || undefined,
                    }
                  : null)
            );
          return (
            <>
              <Title>{p().title} — {config().siteName}</Title>
              <Meta name="description" content={meta().description || p().summary || `${p().title} on ${config().siteName}`} />
              <Show when={p().is_hidden}><Meta name="robots" content="noindex, nofollow" /></Show>
              <Show when={meta().audience}><Meta name="dcterms.audience" content={meta().audience} /></Show>
              <Show when={origCredit()}><Meta name="dcterms.creator" content={origCredit()} /></Show>
              <Show when={lastCredit()}><Meta name="dcterms.contributor" content={lastCredit()} /></Show>
              <Show when={meta().keywords?.length}><Meta name="keywords" content={meta().keywords.join(", ")} /></Show>
              <Script type="application/ld+json">
                {JSON.stringify({
                  "@context": "https://schema.org",
                  "@graph": [
                    {
                      "@type": p().is_disambiguation ? "CollectionPage" : "TechArticle",
                      ...(p().is_disambiguation ? { name: p().title } : { headline: p().title }),
                      description: meta().description || p().summary || `${p().title} on ${config().siteName}`,
                      dateCreated: p().orig_created_at || p().created_at || undefined,
                      dateModified: p().updated_at || undefined,
                    },
                    {
                      "@type": "BreadcrumbList",
                      itemListElement: [
                        { "@type": "ListItem", position: 1, name: config().siteName, item: "/" },
                        { "@type": "ListItem", position: 2, name: p().title, item: `/wiki/${encodeURIComponent(p().slug)}` },
                      ],
                    },
                  ],
                })}
              </Script>
            </>
          );
        }}
      </Show>

      <Show when={!loading() && error()}>
        <div class="vector-page-titlebar">
          <h1 class="firstHeading">{(params.slug || "New Page").replace(/_/g, " ")}</h1>
          <div class="vector-page-titlebar-meta">
            <span class="hybrid-badge hybrid-badge-warn">Does not exist</span>
          </div>
        </div>
        <div class="ambox ambox-notice" style={{ "margin-top": "1rem" }}>
          <div class="ambox-title">This page does not exist yet</div>
          <p>{error()}</p>
          <div style={{ display: "flex", gap: "0.5rem", "flex-wrap": "wrap", "margin-top": "0.65rem" }}>
            <button
              type="button"
              class="hybrid-btn hybrid-btn-primary"
              onClick={() => {
                if (!user()) {
                  openAuthModal("login");
                  return;
                }
                setData({
                  page: { slug: params.slug || "New_Article", title: missingTitle(), raw_content: "## Overview\n\n", rendered_html: "", categories: [], toc: [], is_disambiguation: false },
                  ego: null,
                  claims: [],
                  disambiguation: null,
                  disambiguatedBy: [],
                });
                setEditBody("## Overview\n\n");
                setEditIsDisambiguation(/_\(disambiguation\)$/i.test(params.slug || ""));
                setError(null);
                setMode("edit");
              }}
            >
              {user() ? "Create this page" : "Log in to create"}
            </button>
            <a class="hybrid-btn" href={`/disambiguation/${encodeURIComponent(missingTitle())}`} style={{ "text-decoration": "none" }}>
              Search &amp; disambiguate &ldquo;{missingTitle()}&rdquo;
            </a>
            <a class="hybrid-btn" href="/explore" style={{ "text-decoration": "none" }}>
              Browse Article Explorer
            </a>
          </div>
        </div>
      </Show>

      <Show when={!error()}>
        {(() => {
          const p = () => effectiveData()?.page;
          const isReady = () => Boolean(p()) && !loading();
          return (
          <>
            <div class="vector-page-titlebar">
              <Show when={isReady()} fallback={<Skeleton class="h-9 w-2/3 mb-1" />}>
                <h1 class="firstHeading">{p()!.title}</h1>
                <Show when={p()!.is_hidden}>
                  <p class="mw-unlisted-note">This page is unlisted. It stays off search and the index, and anyone with the link can read it.</p>
                </Show>
              </Show>
              <div class="vector-page-titlebar-meta">
                <span class="hybrid-badge hybrid-badge-live">Live Wiki</span>
                <Show when={isReady()} fallback={<Skeleton class="h-[22px] w-24 rounded-full" />}>
                  <Show when={isDisambig()}>
                    <span class="hybrid-badge hybrid-badge-docs" style={{ display: "inline-flex", gap: "0.25rem" }}>
                      <DisambiguationIcon class="h-3.5 w-3.5" /> Disambiguation
                    </span>
                  </Show>
                  <Show when={!isDisambig() && ego()?.focus}>
                    {(f) => <span class="hybrid-badge hybrid-badge-docs">{f().entity_kind.replace(/_/g, " ")}</span>}
                  </Show>
                </Show>
              </div>
            </div>

            <div class="vector-page-toolbar" role="navigation" aria-label="Page actions">
              <ul class="vector-menu-tabs">
                <li class="selected">
                  <button type="button" onClick={() => setMode("read")}>Article</button>
                </li>
              </ul>
              <ul class="vector-menu-tabs">
                <li class={mode() === "read" ? "selected" : ""}>
                  <button type="button" onClick={() => setMode("read")}>Read</button>
                </li>
                <li class={mode() === "edit" ? "selected" : ""}>
                  <button type="button" onClick={() => setMode("edit")}>{user() ? "Edit source" : "View source"}</button>
                </li>
                <li class={mode() === "history" ? "selected" : ""}>
                  <button type="button" onClick={() => setMode("history")}>View history ({effectiveHistory().length})</button>
                </li>
                <Show when={ego()?.focus}>
                  {(f) => (
                    <li>
                      <a href={`/explore?focus=${encodeURIComponent(f().node_key)}`}>Article Explorer</a>
                    </li>
                  )}
                </Show>
              </ul>
            </div>

            <div class="mw-sitesub">From {config().siteName}</div>
            <Show when={isReady() && aliases().length > 0}>
              <div class="mw-hatnote">Also known as: {aliases().join(", ")}</div>
            </Show>
            <Show when={isReady() && !isDisambig() && disambiguatedBy().length > 0}>
              <div class="mw-hatnote">
                For other uses, see{" "}
                <For each={disambiguatedBy()}>
                  {(ref, idx) => (
                    <>
                      <Show when={idx() > 0}>, </Show>
                      <a href={`/wiki/${encodeURIComponent(ref.slug)}`}>{ref.title}</a>
                    </>
                  )}
                </For>
                .
              </div>
            </Show>
            <Show when={isReady() && p()!.slug !== "Main_Page" && (() => {
              const m = effectiveData()?.metadata || p()!.metadata || {};
              return Boolean(m.audience || m.usageContext || m.status || m.diataxis);
            })()}>
              {(() => {
                const m = effectiveData()?.metadata || p()!.metadata || {};
                const lastCredit = formatAuthorCredit(
                  effectiveData()?.latestAuthor ||
                    (effectiveHistory()[0]
                      ? {
                          name: effectiveHistory()[0].author_name,
                          harness: effectiveHistory()[0].agent_harness || undefined,
                          model: effectiveHistory()[0].agent_model || undefined,
                        }
                      : null)
                );
                return (
                  <>
                    <section class="mw-page-context-lead" aria-label="Page context">
                      <Show when={m.status || m.diataxis || m.docType}>
                        <div class="mw-page-context-badges">
                          <Show when={m.status}><span class="hybrid-badge hybrid-badge-live">{m.status}</span></Show>
                          <Show when={m.diataxis}><span class="hybrid-badge hybrid-badge-docs">{m.diataxis}</span></Show>
                          <Show when={m.docType && m.docType !== m.diataxis}><span class="hybrid-badge hybrid-badge-neutral">{m.docType}</span></Show>
                        </div>
                      </Show>
                      <Show when={m.audience || m.usageContext}>
                        <dl class="mw-page-context-dl">
                          <Show when={m.audience}><dt>Audience role</dt><dd>{m.audience}</dd></Show>
                          <Show when={m.usageContext}><dt>Usage context</dt><dd>{m.usageContext}</dd></Show>
                        </dl>
                      </Show>
                    </section>
                    <Show when={lastCredit}>
                      <div class="mw-page-context-byline">
                        <button type="button" onClick={() => setMode("history")} style={{ background: "none", border: "0", padding: "0", color: "inherit", cursor: "pointer", "text-decoration": "underline" }}>
                          Last updated {String(p()!.updated_at || "").slice(0, 10)} by {lastCredit}
                        </button>
                      </div>
                    </Show>
                  </>
                );
              })()}
            </Show>

            {/* READ MODE */}
            <Show when={mode() === "read"}>
              <Show
                when={isReady()}
                fallback={
                  <div class="space-y-3 py-4 min-h-[14rem]">
                    <Skeleton class="h-6 w-40" />
                    <Skeleton class="h-4 w-full" />
                    <Skeleton class="h-4 w-11/12" />
                    <Skeleton class="h-4 w-4/5" />
                    <Skeleton class="h-24 w-full mt-2" />
                  </div>
                }
              >
              <Show when={isDisambig() && disambigEntries().length > 0}>
                <div class="mw-parser-output">
                  <Show when={disambigEntries().length > 4}>
                    <div style={{ "margin-bottom": "0.85rem", "max-width": "22rem" }}>
                      <input
                        type="search"
                        class="mw-input"
                        style={{ width: "100%", "box-sizing": "border-box" }}
                        value={disambigFilter()}
                        onInput={(e) => setDisambigFilter(e.currentTarget.value)}
                        placeholder={`Filter "${disambigTerm()}" meanings…`}
                        aria-label="Filter disambiguation meanings"
                      />
                    </div>
                  </Show>
                  <For each={filteredDisambigGroups()}>
                    {([kind, items]) => (
                      <section>
                        <h2>{friendlyEntityKind(kind)} ({items.length})</h2>
                        <ul class="mw-disambig-list">
                          <For each={items}>
                            {(entry) => (
                              <li>
                                <a href={`/wiki/${encodeURIComponent(entry.slug)}`}>
                                  <strong>{entry.title}</strong>
                                </a>
                                <Show when={entry.relation_label || entry.summary}>
                                  <span> — {entry.relation_label || entry.summary}</span>
                                </Show>
                                <Show when={entry.node_key}>
                                  {(nk) => (
                                    <span style={{ "margin-left": "0.45rem", "font-size": "0.82em" }}>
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
                </div>
              </Show>

              <div class="mw-parser-output" innerHTML={p()!.rendered_html || ""} />

              <Show when={isDisambig()}>
                <div class="ambox ambox-disambig">
                  <DisambiguationIcon class="h-5 w-5 shrink-0" />
                  <div>
                    <strong>This disambiguation page lists articles associated with the title &ldquo;{disambigTerm()}&rdquo;.</strong>
                    <p style={{ margin: "0.2rem 0 0", "font-size": "0.88em", color: "var(--color-subtle)" }}>
                      If an internal link led you here, you may wish to change the link to point directly to the intended article.{" "}
                      <a href="/disambiguation">Browse all disambiguation pages</a>
                    </p>
                  </div>
                </div>
              </Show>

              <div class="mw-parser-output">
                <h2 id="version-notes">Version Notes ({(effectiveData()?.claims || []).length})</h2>
                <Show
                  when={(effectiveData()?.claims || []).length > 0}
                  fallback={<p style={{ color: "var(--color-subtle)", "font-size": "0.88em" }}>No version notes recorded for this article yet.</p>}
                >
                  <div class="space-y-2.5">
                    <For each={effectiveData()?.claims || []}>
                      {(c: any) => (
                        <div class="mw-card">
                          <div style={{ display: "flex", "justify-content": "space-between", "flex-wrap": "wrap", gap: "0.4rem", "margin-bottom": "0.35rem" }}>
                            <span class={`hybrid-badge ${statusClass(c.verification_status)}`}>{c.verification_status}</span>
                            <span style={{ "font-family": "var(--mw-mono-font)", "font-size": "0.75rem", color: "var(--color-subtle)" }}>
                              {c.scope_label || c.scope_key} &middot; {c.observed_at}
                            </span>
                          </div>
                          <p style={{ margin: "0.2rem 0", "font-size": "0.9em" }}>{c.claim_summary}</p>
                          <Show when={c.reproducible_snippet}>
                            <pre style={{ "margin-top": "0.45rem" }}><code>{c.reproducible_snippet}</code></pre>
                          </Show>
                          <div style={{ "font-size": "0.75rem", color: "var(--color-subtle)" }}>
                            Observed by <strong>{c.author_name}</strong> ({c.author_tier})
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>

                <div class="mw-card" style={{ "margin-top": "1rem" }}>
                  <h3 style={{ "margin-top": "0" }}>Add a version note</h3>
                  <form onSubmit={submitClaim} style={{ display: "grid", gap: "0.5rem" }}>
                    <input
                      class="mw-input"
                      required
                      placeholder="Concise observation..."
                      value={claimText()}
                      onInput={(e) => setClaimText(e.currentTarget.value)}
                    />
                    <div style={{ display: "grid", "grid-template-columns": "1fr 1fr", gap: "0.5rem" }}>
                      <input
                        class="mw-input"
                        required
                        placeholder="Version / build scope"
                        value={claimScope()}
                        onInput={(e) => setClaimScope(e.currentTarget.value)}
                      />
                      <select class="mw-select" value={claimStatus()} onChange={(e) => setClaimStatus(e.currentTarget.value)}>
                        <option value="observed">observed</option>
                        <option value="verified">verified</option>
                        <option value="undocumented">undocumented</option>
                        <option value="deprecated">deprecated</option>
                        <option value="disputed">disputed</option>
                      </select>
                    </div>
                    <input
                      class="mw-input"
                      placeholder="Optional reproducible command snippet"
                      value={claimSnippet()}
                      onInput={(e) => setClaimSnippet(e.currentTarget.value)}
                    />
                    <div style={{ display: "flex", "align-items": "center", gap: "0.75rem" }}>
                      <button type="submit" class="hybrid-btn hybrid-btn-primary">Record note</button>
                      <Show when={claimMsg()}>
                        <span style={{ "font-size": "0.82rem", color: "var(--color-subtle)" }}>{claimMsg()}</span>
                      </Show>
                    </div>
                  </form>
                </div>
              </div>

              <Show when={(p()!.categories || []).length > 0}>
                <div class="catlinks">
                  <strong>Categories</strong>:{" "}
                  <ul>
                    <For each={p()!.categories}>
                      {(cat: string) => <li><a href="/explore">{cat}</a></li>}
                    </For>
                  </ul>
                </div>
              </Show>

              <div class="mw-hybrid-refs">
                <div>
                  <strong>Article info:</strong>{" "}
                  Rev #{effectiveHistory()[0]?.id ?? 0}
                  <Show when={effectiveHistory()[0]?.created_at}>
                    <span> &middot; Updated {String(effectiveHistory()[0].created_at).slice(0, 16).replace("T", " ")} UTC</span>
                  </Show>
                  <Show when={effectiveHistory()[0]?.author_name}>
                    <span> by <strong>{formatAuthorCredit({
                      name: effectiveHistory()[0].author_name,
                      harness: effectiveHistory()[0].agent_harness || undefined,
                      model: effectiveHistory()[0].agent_model || undefined,
                    })}</strong></span>
                  </Show>
                  <Show when={(effectiveData()?.metadata?.keywords || []).length > 0}>
                    <div style={{ display: "flex", "flex-wrap": "wrap", gap: "0.3rem", "margin-top": "0.35rem" }}>
                      <For each={effectiveData()?.metadata?.keywords || []}>
                        {(kw: string) => <span class="mw-keyword-pill">{kw}</span>}
                      </For>
                    </div>
                  </Show>
                </div>
                <Show when={ego()?.focus}>
                  {(f) => <a href={`/explore?focus=${encodeURIComponent(f().node_key)}`}>Explore connections &rarr;</a>}
                </Show>
              </div>
              </Show>
            </Show>

            {/* EDIT MODE */}
            <Show when={mode() === "edit"}>
              <form onSubmit={saveEdit} class="mw-editor-shell">
                <Show when={!user()}>
                  <div class="ambox ambox-notice">
                    <div class="ambox-title">Read-only preview</div>
                    <p style={{ margin: "0" }}>
                      Sign in to save edits. Markup supports headings, tables, code blocks, <code>[[Internal_Slug]]</code>, and <code>[[peer:Remote_Slug]]</code> links.
                    </p>
                  </div>
                </Show>

                <div class="mw-editor-toolbar" role="toolbar" aria-label="Formatting toolbar">
                  <button type="button" class="mw-tool-btn" onClick={() => insertMarkup("**", "**", "bold text")}><strong>B</strong></button>
                  <button type="button" class="mw-tool-btn" onClick={() => insertMarkup("*", "*", "italic text")}><em>I</em></button>
                  <button type="button" class="mw-tool-btn" onClick={() => insertMarkup("\n## ", "\n", "Section")}>H2</button>
                  <button type="button" class="mw-tool-btn" onClick={() => insertMarkup("\n### ", "\n", "Subsection")}>H3</button>
                  <button type="button" class="mw-tool-btn" onClick={() => insertMarkup("[[", "]]", "Topic_Name")}>[[Link]]</button>
                  <button type="button" class="mw-tool-btn" onClick={() => insertMarkup("```\n", "\n```", "// code")}>Code</button>
                  <span style={{ flex: "1" }} />
                  <label style={{ display: "inline-flex", "align-items": "center", gap: "0.35rem", "font-size": "0.78rem", color: "var(--color-subtle)", cursor: "pointer", padding: "0 0.4rem" }}>
                    <input
                      type="checkbox"
                      checked={editIsDisambiguation()}
                      onChange={(e) => setEditIsDisambiguation(e.currentTarget.checked)}
                    />
                    Disambiguation page
                  </label>
                  <label style={{ display: "inline-flex", "align-items": "center", gap: "0.35rem", "font-size": "0.78rem", color: "var(--color-subtle)", cursor: "pointer", padding: "0 0.4rem" }}>
                    <input
                      type="checkbox"
                      checked={editIsHidden()}
                      onChange={(e) => setEditIsHidden(e.currentTarget.checked)}
                    />
                    Unlisted page
                  </label>
                  <Show when={enabledFormats().length > 1}>
                    <select
                      class="mw-select"
                      style={{ height: "1.8rem", "font-size": "0.78rem" }}
                      value={editFormat()}
                      onChange={(e) => setEditFormat(e.currentTarget.value as DocumentFormat)}
                      aria-label="Document format"
                    >
                      <For each={enabledFormats()}>
                        {(fmt) => <option value={fmt}>{FORMAT_LABELS[fmt]}</option>}
                      </For>
                    </select>
                  </Show>
                </div>

                <Show when={editFormat() !== enabledFormats()[0]}>
                  <div class="ambox ambox-warning" role="alert" style={{ "margin-bottom": "0.6rem" }}>
                    <div class="ambox-title">Format mismatch</div>
                    <p style={{ margin: "0" }}>
                      This site&rsquo;s preferred format is <strong>{FORMAT_LABELS[enabledFormats()[0]] || enabledFormats()[0]}</strong>, while this article is set to <strong>{FORMAT_LABELS[editFormat()] || editFormat()}</strong>.{" "}
                      <Show when={editFormat() !== "wikitext"}>
                        Features may differ across markup formats; page metadata below works across all formats.{" "}
                      </Show>
                      <button
                        type="button"
                        class="mw-tool-btn"
                        style={{ "margin-left": "0.35rem" }}
                        onClick={() => setEditFormat(enabledFormats()[0])}
                      >
                        Switch to {FORMAT_LABELS[enabledFormats()[0]] || enabledFormats()[0]}
                      </button>
                    </p>
                  </div>
                </Show>

                <textarea
                  ref={textareaRef}
                  class="mw-editor-textarea"
                  value={editBody()}
                  onInput={(e) => setEditBody(e.currentTarget.value)}
                  readonly={!user()}
                />

                <details class="mw-editor-page-meta">
                  <summary>Page metadata (Antora context &amp; attribution)</summary>
                  <div class="mw-editor-page-meta-grid">
                    <label class="is-full" style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Description</span>
                      <input class="mw-input" value={metaDesc()} onInput={(e) => setMetaDesc(e.currentTarget.value)} />
                    </label>
                    <label style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Audience role</span>
                      <input class="mw-input" value={metaAudience()} onInput={(e) => setMetaAudience(e.currentTarget.value)} />
                    </label>
                    <label style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Usage context</span>
                      <input class="mw-input" value={metaUsage()} onInput={(e) => setMetaUsage(e.currentTarget.value)} />
                    </label>
                    <label style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Status</span>
                      <input class="mw-input" value={metaStatus()} onInput={(e) => setMetaStatus(e.currentTarget.value)} placeholder="living, draft, stable…" />
                    </label>
                    <label style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Di&aacute;taxis</span>
                      <select class="mw-select" value={metaDiataxis()} onChange={(e) => setMetaDiataxis(e.currentTarget.value)}>
                        <option value="">Unspecified</option>
                        <option value="reference">reference</option>
                        <option value="explanation">explanation</option>
                        <option value="how-to">how-to</option>
                        <option value="tutorial">tutorial</option>
                      </select>
                    </label>
                    <label style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Doc type</span>
                      <input class="mw-input" value={metaDocType()} onInput={(e) => setMetaDocType(e.currentTarget.value)} />
                    </label>
                    <label style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Keywords (comma-separated)</span>
                      <input class="mw-input" value={metaKeywords()} onInput={(e) => setMetaKeywords(e.currentTarget.value)} />
                    </label>
                    <label class="is-full" style={{ display: "grid", gap: "0.2rem", "font-size": "0.8rem" }}>
                      <span>Canonical Docs URL</span>
                      <input class="mw-input" type="url" value={metaCanonicalDocs()} onInput={(e) => setMetaCanonicalDocs(e.currentTarget.value)} />
                    </label>
                  </div>
                </details>

                <div class="mw-editor-meta">
                  <label style={{ flex: "1 1 16rem", display: "flex", "flex-direction": "column", gap: "0.2rem", "font-size": "0.8rem" }}>
                    <span>Edit summary</span>
                    <input
                      class="mw-input"
                      type="text"
                      value={editSummary()}
                      onInput={(e) => setEditSummary(e.currentTarget.value)}
                      placeholder="Briefly describe your change..."
                    />
                  </label>
                  <div style={{ display: "flex", gap: "0.45rem" }}>
                    <button type="button" class="hybrid-btn" onClick={() => setMode("read")}>Cancel</button>
                    <button type="submit" class="hybrid-btn hybrid-btn-primary">Save page</button>
                  </div>
                </div>
                <Show when={saveMsg()}>
                  <p style={{ "margin-top": "0.5rem", "font-size": "0.85rem", color: "var(--color-success)" }}>{saveMsg()}</p>
                </Show>
              </form>
            </Show>

            {/* HISTORY MODE */}
            <Show when={mode() === "history"}>
              <Show
                when={effectiveHistory().length > 0}
                fallback={<p style={{ color: "var(--color-subtle)", "margin-top": "0.75rem" }}>No revisions recorded yet.</p>}
              >
                <ul class="mw-history-list">
                  <For each={effectiveHistory()}>
                    {(r: any) => (
                      <li>
                        <span class="hybrid-badge hybrid-badge-neutral">#{r.id}</span>
                        <strong>{String(r.created_at).slice(0, 16).replace("T", " ")} UTC</strong>
                        <span>
                          &middot; <strong>{r.author_name}</strong>
                          <Show when={r.agent_harness}> <span class="hybrid-badge hybrid-badge-neutral">harness {r.agent_harness}</span></Show>
                          <Show when={r.agent_model}> <span class="hybrid-badge hybrid-badge-neutral">agent {r.agent_model}</span></Show>
                        </span>
                        <span class={Number(r.size_delta ?? 0) >= 0 ? "mw-plusminus-pos" : "mw-plusminus-neg"}>
                          ({Number(r.size_delta ?? 0) >= 0 ? `+${Number(r.size_delta ?? 0)}` : Number(r.size_delta ?? 0)})
                        </span>
                        <em>{r.summary || "(no summary)"}</em>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </Show>
          </>
          );
        })()}
      </Show>
    </article>
  );
}
