import { Meta, Script, Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { CodeBlock, DirectionAwareTabs, HaloBadge } from "@hci-nerdz/cult-ui-solid";
import { useAuth } from "../components/AppShell";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, Skeleton } from "../components/ui/card";
import { Input, Select, Textarea } from "../components/ui/input";
import { ArrowRightIcon, DisambiguationIcon, EditIcon, FocusIcon, LayersIcon, ShieldCheckIcon } from "../components/ui/icons";
import { badgeVariantForTier, type DisambiguatedByRef, type DisambiguationEntry, type EgoEdgeItem, type EgoGraphResponse, type SliceTreeResponse } from "../lib/types";
import { useSiteConfig } from "../lib/site-config-context.tsx";
import { formatAuthorCredit, parseAuthorCredit, parseKeywords } from "../../core/metadata.ts";
import type { DocumentFormat } from "../../core/site-config.ts";
import { friendlyEntityKind, friendlyRelation, insertEditorMarkup } from "../../ui-shared/wiki-helpers.ts";

const FORMAT_LABELS: Record<DocumentFormat, string> = {
  markdown: "Markdown",
  centrmark: "CentrMark (.cmk)",
  wikitext: "Wikitext",
  asciidoc: "AsciiDoc",
  plaintext: "Plain Text",
};

export default function ArticlePage(props: { initialData?: any }) {
  const params = useParams();
  const { user, openAuthModal } = useAuth();
  const { config } = useSiteConfig();

  const currentSlug = () => params.slug || "Blue_Whale";
  const [loading, setLoading] = createSignal(false);
  const [data, setData] = createSignal<any>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [slices, setSlices] = createSignal<Array<{ slug: string; name: string }>>([]);
  const [activeSlice, setActiveSlice] = createSignal("overview");
  const [sliceTree, setSliceTree] = createSignal<SliceTreeResponse | null>(null);
  const [history, setHistory] = createSignal<any[]>([]);
  const [historySlug, setHistorySlug] = createSignal<string | null>(null);
  const [activeTab, setActiveTab] = createSignal(0);

  const effectiveSlices = (): Array<{ slug: string; name: string }> =>
    slices().length > 0 ? slices() : ((props.initialData?.slices ?? []) as Array<{ slug: string; name: string }>);
  const effectiveData = () =>
    (data()?.page?.slug === currentSlug() ? data() : null) ??
    (props.initialData?.page?.slug === currentSlug() ? props.initialData : null);
  const effectiveHistory = () =>
    historySlug() === currentSlug() && history().length > 0 ? history() : (effectiveData()?.revisions ?? []);
  const effectiveSliceTree = () =>
    sliceTree() ??
    (activeSlice() === (effectiveData()?.initialSliceSlug || "overview")
      ? (effectiveData()?.initialSlice ?? null)
      : null);
  const enabledFormats = (): DocumentFormat[] =>
    config().enabledFormats?.length ? config().enabledFormats : ["markdown"];

  // Edit form
  const [editBody, setEditBody] = createSignal("");
  const [editFormat, setEditFormat] = createSignal<DocumentFormat>("markdown");
  const [editIsDisambiguation, setEditIsDisambiguation] = createSignal(false);
  const [editIsHidden, setEditIsHidden] = createSignal(false);
  const [editSummary, setEditSummary] = createSignal("");
  const [saveMsg, setSaveMsg] = createSignal<string | null>(null);
  const [disambigFilter, setDisambigFilter] = createSignal("");
  const [metaDesc, setMetaDesc] = createSignal("");
  const [metaAudience, setMetaAudience] = createSignal("");
  const [metaUsage, setMetaUsage] = createSignal("");
  const [metaStatus, setMetaStatus] = createSignal("");
  const [metaDiataxis, setMetaDiataxis] = createSignal("");
  const [metaDocType, setMetaDocType] = createSignal("");
  const [metaKeywords, setMetaKeywords] = createSignal("");
  const [metaCanonicalDocs, setMetaCanonicalDocs] = createSignal("");

  let textareaRef: HTMLTextAreaElement | undefined;

  // Add claim form
  const [claimText, setClaimText] = createSignal("");
  const [claimScope, setClaimScope] = createSignal("v1.0");
  const [claimStatus, setClaimStatus] = createSignal("observed");
  const [claimSnippet, setClaimSnippet] = createSignal("");
  const [claimMsg, setClaimMsg] = createSignal<string | null>(null);

  const syncFormFromData = (d: any) => {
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
  };

  const loadArticle = async (slug: string) => {
    const needsSkeleton = effectiveData()?.page?.slug !== slug;
    if (needsSkeleton) setLoading(true);
    setError(null);
    setSaveMsg(null);
    setDisambigFilter("");
    const wantsEdit =
      typeof window !== "undefined" && new URLSearchParams(window.location.search).get("edit") === "1";
    setActiveTab(wantsEdit ? 1 : 0);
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
          setActiveTab(1);
        } else {
          setError(res.status === 404 ? `Article "${slug.replace(/_/g, " ")}" does not exist yet.` : "Failed to load article.");
          setData(null);
        }
      } else {
        const d = await res.json();
        setData(d);
        syncFormFromData(d);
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

  const loadSlice = async (slug: string) => {
    setActiveSlice(slug);
    const res = await fetch(`/api/v1/graph/slice/${encodeURIComponent(slug)}`);
    if (res.ok) setSliceTree(await res.json());
  };

  createEffect(
    () => params.slug || "Blue_Whale",
    (slug) => {
      if (typeof window === "undefined") return;
      const existing = effectiveData();
      if (existing?.page?.slug === slug) {
        setError(null);
        const wantsEdit = new URLSearchParams(window.location.search).get("edit") === "1";
        setActiveTab(wantsEdit ? 1 : 0);
        setSaveMsg(null);
        setDisambigFilter("");
        syncFormFromData(existing);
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
        summary: editSummary() || "Web edit",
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
      setClaimMsg("Claim recorded with build scope.");
      await loadArticle(params.slug || "Blue_Whale");
    } else {
      const err = await res.json();
      setClaimMsg(err.error || "Failed to record claim.");
    }
  };

  const ego = (): EgoGraphResponse | null => effectiveData()?.ego ?? null;
  const aliases = (): string[] => (ego()?.focus?.metadata?.aliases as string[]) ?? [];
  const isDisambig = () => Boolean(effectiveData()?.page?.is_disambiguation);
  const disambigEntries = (): DisambiguationEntry[] => effectiveData()?.disambiguation?.entries ?? [];
  const disambigTerm = (): string => effectiveData()?.disambiguation?.term || (effectiveData()?.page?.title || "").replace(/\s*\(disambiguation\)$/i, "");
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
  const missingTitle = () => (params.slug || "New_Page").replace(/_/g, " ");

  return (
    <div class="mswiki-container py-8">
      <Show when={effectiveData()?.page}>
        {(p) => {
          const meta = () => effectiveData()?.metadata || p().metadata || {};
          const origCreditObj = () => parseAuthorCredit(p().orig_author_json) || meta().origAuthor;
          const origCredit = () => formatAuthorCredit(origCreditObj());
          const lastCreditObj = () =>
            effectiveData()?.latestAuthor ||
            (effectiveHistory()[0]
              ? {
                  name: effectiveHistory()[0].author_name,
                  harness: effectiveHistory()[0].agent_harness || undefined,
                  model: effectiveHistory()[0].agent_model || undefined,
                }
              : null);
          const lastCredit = () => formatAuthorCredit(lastCreditObj());
          const desc = () => meta().description || p().summary || `${p().title} on ${config().siteName}`;
          return (
            <>
              <Title>{p().title} — {config().siteName}</Title>
              <Meta name="description" content={desc()} />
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
                      description: desc(),
                      dateCreated: p().orig_created_at || p().created_at || undefined,
                      dateModified: p().updated_at || undefined,
                      ...(origCreditObj()?.name ? { author: { "@type": "Person", name: origCreditObj()!.name } } : {}),
                      ...(lastCreditObj()?.name ? { contributor: { "@type": "Person", name: lastCreditObj()!.name } } : {}),
                      ...(meta().keywords?.length ? { keywords: meta().keywords.join(", ") } : {}),
                      ...(meta().audience ? { audience: { "@type": "Audience", audienceType: meta().audience } } : {}),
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
        <Card class="p-8 text-center space-y-4">
          <h1 class="text-2xl font-bold">{error()}</h1>
          <p class="text-sm text-[var(--ink-secondary)]">Want to author this entry or search for similarly named topics?</p>
          <div class="flex flex-wrap justify-center gap-2">
            <Show when={user()} fallback={<Button onClick={() => openAuthModal("login")}>Sign in to create</Button>}>
              <Button
                onClick={() => {
                  setData({
                    page: { slug: params.slug || "New_Page", title: missingTitle(), raw_content: `## Overview\n\n`, rendered_html: "", categories: [], toc: [], is_disambiguation: false },
                    ego: null,
                    claims: [],
                    disambiguation: null,
                    disambiguatedBy: [],
                  });
                  setEditBody("## Overview\n\n");
                  setEditIsDisambiguation(/_\(disambiguation\)$/i.test(params.slug || ""));
                  setError(null);
                  setActiveTab(1);
                }}
              >
                <EditIcon /> Create page
              </Button>
            </Show>
            <a href={`/disambiguation/${encodeURIComponent(missingTitle())}`} class="no-underline">
              <Button variant="outline">
                <DisambiguationIcon class="h-4 w-4" /> Search &amp; disambiguate &ldquo;{missingTitle()}&rdquo;
              </Button>
            </a>
            <a href="/explore" class="no-underline">
              <Button variant="ghost">Browse Article Explorer</Button>
            </a>
          </div>
        </Card>
      </Show>

      <Show when={!error()}>
        {(() => {
          const p = () => effectiveData()?.page;
          const isReady = () => Boolean(p()) && !loading();
          return (
          <div class="grid gap-7 lg:grid-cols-12 items-start">
            {/* LEFT RAIL: View Switcher + Tree + TOC (always mounted) */}
            <aside class="lg:col-span-3 space-y-5 lg:sticky lg:top-20">
              <Card class="p-4 space-y-3">
                <div class="eyebrow inline-flex items-center gap-1.5">
                  <LayersIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Browse by View
                </div>
                <Select value={activeSlice()} onChange={(e) => void loadSlice(e.currentTarget.value)} aria-label="Select browsing view">
                  <For each={effectiveSlices()}>
                    {(s) => <option value={s.slug}>{s.name}</option>}
                  </For>
                </Select>
                <div class="min-h-[14rem] max-h-64 overflow-y-auto pr-1 text-xs space-y-1.5 mswiki-scroll-clean">
                  <Show
                    when={effectiveSliceTree()}
                    fallback={
                      <div class="space-y-2 py-1">
                        <Skeleton class="h-4 w-4/5" />
                        <Skeleton class="h-3.5 w-3/4 ml-3" />
                        <Skeleton class="h-3.5 w-2/3 ml-3" />
                        <Skeleton class="h-4 w-3/5 mt-2" />
                        <Skeleton class="h-3.5 w-3/4 ml-3" />
                      </div>
                    }
                  >
                    <For each={effectiveSliceTree()?.roots ?? []}>
                    {(root) => (
                      <div class="space-y-1">
                        <a
                          href={root.node.page_slug ? `/wiki/${encodeURIComponent(root.node.page_slug)}` : "#"}
                          class={`block rounded px-2 py-1 font-semibold no-underline ${
                            root.node.page_slug === p()?.slug
                              ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                              : "text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]"
                          }`}
                        >
                          {root.node.display_name}
                        </a>
                        <div class="ml-3 border-l border-[var(--border-subtle)] pl-2 space-y-0.5">
                          <For each={root.children}>
                            {(child) => (
                              <a
                                href={child.node.page_slug ? `/wiki/${encodeURIComponent(child.node.page_slug)}` : "#"}
                                class={`block rounded px-2 py-0.5 no-underline ${
                                  child.node.page_slug === p()?.slug
                                    ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-medium"
                                    : "text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                                }`}
                              >
                                {child.node.display_name}
                              </a>
                            )}
                          </For>
                        </div>
                      </div>
                    )}
                  </For>
                  </Show>
                </div>
              </Card>

              <Show when={(p()?.toc || []).length > 0}>
                <Card class="p-4 space-y-2">
                  <div class="eyebrow">On This Page</div>
                  <ul class="space-y-1 text-xs">
                    <For each={p()?.toc}>
                      {(h: any) => (
                        <li class={h.level > 2 ? "pl-3" : ""}>
                          <a href={`#${h.id}`} class="text-[var(--ink-secondary)] hover:text-[var(--accent-primary)] no-underline">
                            {h.text}
                          </a>
                        </li>
                      )}
                    </For>
                  </ul>
                </Card>
              </Show>
            </aside>

            {/* CENTER: Article, Edit, History & Build-Scoped Provenance */}
            <article class="lg:col-span-6 space-y-6 min-w-0">
              <div class="space-y-2.5 border-b border-[var(--border-subtle)] pb-5">
                <div class="flex min-h-[22px] flex-wrap items-center gap-2">
                  <Show when={isReady()} fallback={<Skeleton class="h-[22px] w-24 rounded-full" />}>
                    <Show when={isDisambig()}>
                      <Badge variant="default" class="inline-flex items-center gap-1">
                        <DisambiguationIcon class="h-3 w-3" /> Disambiguation
                      </Badge>
                    </Show>
                    <Show when={p()?.is_hidden}>
                      <Badge variant="outline">Unlisted</Badge>
                    </Show>
                    <Show when={!isDisambig() && ego()?.focus}>
                      {(f) => <Badge variant="default">{f().entity_kind.replace(/_/g, " ")}</Badge>}
                    </Show>
                  </Show>
                </div>
                <Show
                  when={isReady()}
                  fallback={
                    <>
                      <Skeleton class="h-9 w-3/4" />
                      <Skeleton class="h-5 w-full" />
                    </>
                  }
                >
                  <h1 class="text-3xl font-bold tracking-tight text-[var(--ink-primary)]">{p()!.title}</h1>
                  <Show when={p()!.is_hidden}>
                    <p class="text-sm text-[var(--ink-secondary)]">This page is unlisted. It stays off search and the index, and anyone with the link can read it.</p>
                  </Show>
                  <Show when={p()!.summary}>
                    <p class="text-sm text-[var(--ink-secondary)] leading-relaxed">{p()!.summary}</p>
                  </Show>
                  <Show when={(() => {
                    const m = effectiveData()?.metadata || p()!.metadata || {};
                    return p()!.slug !== "Main_Page" && Boolean(m.audience || m.usageContext || m.status || m.diataxis);
                  })()}>
                    {(() => {
                      const m = effectiveData()?.metadata || p()!.metadata || {};
                      return (
                        <section class="mw-page-context-lead" aria-label="Page context">
                          <Show when={m.status || m.diataxis || m.docType}>
                            <div class="flex flex-wrap gap-1.5 mb-2">
                              <Show when={m.status}><Badge variant="verified">{m.status}</Badge></Show>
                              <Show when={m.diataxis}><Badge variant="outline">{m.diataxis}</Badge></Show>
                              <Show when={m.docType && m.docType !== m.diataxis}><Badge variant="outline">{m.docType}</Badge></Show>
                            </div>
                          </Show>
                          <Show when={m.audience || m.usageContext}>
                            <dl class="mw-page-context-dl">
                              <Show when={m.audience}><dt>Audience role</dt><dd>{m.audience}</dd></Show>
                              <Show when={m.usageContext}><dt>Usage context</dt><dd>{m.usageContext}</dd></Show>
                            </dl>
                          </Show>
                        </section>
                      );
                    })()}
                  </Show>
                </Show>
                <Show when={isReady() && aliases().length > 0}>
                  <div class="flex flex-wrap items-center gap-1.5 pt-1">
                    <span class="text-[0.72rem] text-[var(--ink-muted)]">Aliases:</span>
                    <For each={aliases()}>{(a) => <Badge variant="outline">{a}</Badge>}</For>
                  </div>
                </Show>
                <Show when={isReady() && !isDisambig() && disambiguatedBy().length > 0}>
                  <div class="gw-hatnote">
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
              </div>

              <DirectionAwareTabs
                value={activeTab()}
                onChange={setActiveTab}
                tabs={[
                  {
                    id: 0,
                    label: "Article",
                    content: (
                      <div class="space-y-8">
                        <Show
                          when={isReady()}
                          fallback={
                            <div class="space-y-3 min-h-[14rem] py-1">
                              <Skeleton class="h-6 w-40" />
                              <Skeleton class="h-4 w-full" />
                              <Skeleton class="h-4 w-11/12" />
                              <Skeleton class="h-4 w-4/5" />
                              <Skeleton class="h-24 w-full mt-2" />
                            </div>
                          }
                        >
                          <Show when={isDisambig() && disambigEntries().length > 0}>
                            <div class="space-y-4">
                              <Show when={disambigEntries().length > 4}>
                                <Input
                                  type="search"
                                  value={disambigFilter()}
                                  onInput={(e) => setDisambigFilter(e.currentTarget.value)}
                                  placeholder={`Filter "${disambigTerm()}" meanings…`}
                                  aria-label="Filter disambiguation meanings"
                                />
                              </Show>
                              <For each={filteredDisambigGroups()}>
                                {([kind, items]) => (
                                  <section class="space-y-2.5">
                                    <div class="flex items-center gap-2">
                                      <h2 class="text-base font-semibold text-[var(--ink-primary)]">{friendlyEntityKind(kind)}</h2>
                                      <Badge variant="outline">{items.length}</Badge>
                                    </div>
                                    <div class="grid gap-3">
                                      <For each={items}>
                                        {(entry) => (
                                          <Card class="p-4 flex flex-col gap-2 hover:border-[var(--accent-primary)] transition-colors">
                                            <div class="flex flex-wrap items-center justify-between gap-2">
                                              <a
                                                href={`/wiki/${encodeURIComponent(entry.slug)}`}
                                                class="text-sm font-semibold text-[var(--accent-primary)] no-underline hover:underline"
                                              >
                                                {entry.title}
                                              </a>
                                              <Badge variant="outline">{friendlyEntityKind(entry.entity_kind)}</Badge>
                                            </div>
                                            <p class="text-xs leading-relaxed text-[var(--ink-secondary)]">
                                              {entry.relation_label || entry.summary}
                                            </p>
                                            <div class="flex flex-wrap items-center gap-4 text-xs">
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

                          <div class="wiki-prose" innerHTML={p()!.rendered_html || ""} />

                          <Show when={isDisambig()}>
                            <div class="gw-disambig-notice">
                              <DisambiguationIcon class="h-5 w-5 shrink-0 text-[var(--accent-primary)] mt-0.5" />
                              <div class="space-y-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                                <p class="m-0">
                                  <strong class="text-[var(--ink-primary)]">
                                    This disambiguation page lists articles associated with the title &ldquo;{disambigTerm()}&rdquo;.
                                  </strong>
                                </p>
                                <p class="m-0">
                                  If an internal link led you here, consider updating it to point directly to the intended article.{" "}
                                  <a href="/disambiguation" class="text-[var(--accent-primary)] hover:underline">
                                    Browse all disambiguation pages
                                  </a>
                                </p>
                              </div>
                            </div>
                          </Show>

                          <Show when={(p()!.categories || []).length > 0}>
                            <div class="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-4 text-xs">
                              <span class="font-semibold text-[var(--ink-secondary)]">Categories:</span>
                              <For each={p()!.categories}>
                                {(cat: string) => (
                                  <a
                                    href={cat.toLowerCase() === "disambiguation" ? "/disambiguation" : "/explore"}
                                    class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[0.72rem] text-[var(--ink-secondary)] no-underline hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                                  >
                                    {cat}
                                  </a>
                                )}
                              </For>
                            </div>
                          </Show>

                          <div class="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]">
                            <div>
                              <strong class="text-[var(--ink-primary)]">Article info:</strong>{" "}
                              Rev #{effectiveHistory()[0]?.id ?? 0}
                              <Show when={effectiveHistory()[0]?.created_at}>
                                <span> &middot; Updated {String(effectiveHistory()[0].created_at).slice(0, 16).replace("T", " ")} UTC</span>
                              </Show>
                              <Show when={effectiveHistory()[0]?.author_name}>
                                <span> by <strong class="text-[var(--ink-primary)]">{effectiveHistory()[0].author_name}</strong></span>
                              </Show>
                            </div>
                            <Show when={ego()?.focus}>
                              {(f) => (
                                <a href={`/explore?focus=${encodeURIComponent(f().node_key)}`} class="font-medium text-[var(--accent-primary)] hover:underline">
                                  Explore connections &rarr;
                                </a>
                              )}
                            </Show>
                          </div>
                        </Show>

                        {/* Version Notes */}
                        <section class="border-t border-[var(--border-subtle)] pt-6 space-y-4">
                          <div class="flex items-center justify-between gap-2">
                            <h2 class="text-lg font-semibold inline-flex items-center gap-2">
                              <ShieldCheckIcon class="h-4 w-4 text-[var(--accent-verified)]" />
                              Version Notes
                            </h2>
                            <Badge variant="outline">{(effectiveData()?.claims || []).length} notes</Badge>
                          </div>

                          <div class="space-y-3">
                            <For
                              each={effectiveData()?.claims || []}
                              fallback={<p class="text-xs text-[var(--ink-muted)]">No version notes recorded for this article yet.</p>}
                            >
                              {(c: any) => (
                                <Card class="p-4 space-y-2">
                                  <div class="flex flex-wrap items-center justify-between gap-2">
                                    <Badge variant={badgeVariantForTier(c.verification_status)}>{c.verification_status}</Badge>
                                    <span class="font-mono text-[0.72rem] text-[var(--ink-muted)]">
                                      {c.scope_label || c.scope_key} &middot; {c.observed_at}
                                    </span>
                                  </div>
                                  <p class="text-sm text-[var(--ink-primary)]">{c.claim_summary}</p>
                                  <Show when={c.reproducible_snippet}>
                                    <CodeBlock
                                      code={[{ label: "Verify", code: c.reproducible_snippet, language: "bash" }]}
                                    />
                                  </Show>
                                  <p class="text-[0.72rem] text-[var(--ink-muted)]">
                                    Observed by <strong>{c.author_name}</strong> ({c.author_tier})
                                  </p>
                                </Card>
                              )}
                            </For>
                          </div>

                          <Card class="p-4 space-y-3 bg-[var(--surface-muted)]/50">
                            <div class="eyebrow">Add a version note</div>
                            <form onSubmit={submitClaim} class="space-y-2.5">
                              <Input
                                required
                                placeholder="Concise observation..."
                                value={claimText()}
                                onInput={(e) => setClaimText(e.currentTarget.value)}
                              />
                              <div class="grid gap-2 sm:grid-cols-2">
                                <Input
                                  required
                                  placeholder="Scope (e.g., v1.0 or Survey-2026)"
                                  value={claimScope()}
                                  onInput={(e) => setClaimScope(e.currentTarget.value)}
                                />
                                <Select value={claimStatus()} onChange={(e) => setClaimStatus(e.currentTarget.value)}>
                                  <option value="observed">observed</option>
                                  <option value="verified">verified</option>
                                  <option value="undocumented">undocumented</option>
                                  <option value="deprecated">deprecated</option>
                                  <option value="disputed">disputed</option>
                                </Select>
                              </div>
                              <Input
                                placeholder="Optional reproducible command or reference snippet"
                                value={claimSnippet()}
                                onInput={(e) => setClaimSnippet(e.currentTarget.value)}
                              />
                              <div class="flex items-center justify-between gap-2">
                                <Button type="submit" size="sm" variant="verified">
                                  Record note
                                </Button>
                                <Show when={claimMsg()}>
                                  <span class="text-xs text-[var(--ink-secondary)]">{claimMsg()}</span>
                                </Show>
                              </div>
                            </form>
                          </Card>
                        </section>
                      </div>
                    ),
                  },
                  {
                    id: 1,
                    label: "Edit",
                    content: (
                      <form onSubmit={saveEdit} class="space-y-3">
                        <Show when={!user()}>
                          <p class="rounded-[var(--radius-control)] border border-[var(--accent-advisory)]/35 bg-[var(--accent-advisory-soft)] px-3 py-2 text-xs text-[var(--accent-advisory)]">
                            Sign in to save edits. Markup supports Markdown headings, pipe tables, fenced code,{" "}
                            <code>[[Internal_Slug]]</code>, and federated <code>[[peer:Remote_Slug]]</code> links.
                          </p>
                        </Show>
                        <Show when={enabledFormats().length > 1}>
                          <label class="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                            <span class="font-medium shrink-0">Document Format</span>
                            <Select
                              value={editFormat()}
                              onChange={(e) => setEditFormat(e.currentTarget.value as DocumentFormat)}
                              class="w-44 h-8 text-xs"
                              aria-label="Document format"
                            >
                              <For each={enabledFormats()}>
                                {(fmt) => <option value={fmt}>{FORMAT_LABELS[fmt]}</option>}
                              </For>
                            </Select>
                          </label>
                        </Show>
                        <Show when={editFormat() !== enabledFormats()[0]}>
                          <div class="rounded-[var(--radius-control)] border border-[var(--accent-advisory)]/45 bg-[var(--accent-advisory-soft)] px-3 py-2 text-xs" role="alert">
                            <strong>Format mismatch:</strong> Preferred format is <strong>{FORMAT_LABELS[enabledFormats()[0]] || enabledFormats()[0]}</strong>, while this article uses <strong>{FORMAT_LABELS[editFormat()] || editFormat()}</strong>. Page metadata below works across all formats.{" "}
                            <button type="button" class="underline font-medium" onClick={() => setEditFormat(enabledFormats()[0])}>
                              Switch to {FORMAT_LABELS[enabledFormats()[0]] || enabledFormats()[0]}
                            </button>
                          </div>
                        </Show>
                        <div class="flex flex-wrap items-center gap-1 rounded-t-[var(--radius-control)] border border-b-0 border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1.5" role="toolbar" aria-label="Formatting toolbar">
                          <For
                            each={[
                              { label: "B", title: "Bold", fn: () => insertEditorMarkup(textareaRef, editBody(), setEditBody, "**", "**", "bold text") },
                              { label: "I", title: "Italic", fn: () => insertEditorMarkup(textareaRef, editBody(), setEditBody, "*", "*", "italic text") },
                              { label: "H2", title: "Heading 2", fn: () => insertEditorMarkup(textareaRef, editBody(), setEditBody, "\n## ", "\n", "Section") },
                              { label: "H3", title: "Heading 3", fn: () => insertEditorMarkup(textareaRef, editBody(), setEditBody, "\n### ", "\n", "Subsection") },
                              { label: "[[Link]]", title: "Internal link", fn: () => insertEditorMarkup(textareaRef, editBody(), setEditBody, "[[", "]]", "Topic_Name") },
                              { label: "Code", title: "Code block", fn: () => insertEditorMarkup(textareaRef, editBody(), setEditBody, "```\n", "\n```", "// code") },
                            ]}
                          >
                            {(tool) => (
                              <button
                                type="button"
                                title={tool.title}
                                onClick={tool.fn}
                                class="h-7 cursor-pointer rounded-[calc(var(--radius-control)-2px)] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                              >
                                {tool.label}
                              </button>
                            )}
                          </For>
                          <span class="flex-1" />
                          <label class="inline-flex items-center gap-1.5 px-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editIsDisambiguation()}
                              onChange={(e) => setEditIsDisambiguation(e.currentTarget.checked)}
                            />
                            Disambiguation page
                          </label>
                          <label class="inline-flex items-center gap-1.5 px-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editIsHidden()}
                              onChange={(e) => setEditIsHidden(e.currentTarget.checked)}
                            />
                            Unlisted page
                          </label>
                        </div>
                        <Show when={editIsHidden()}>
                          <p class="m-0 px-2 py-1.5 text-xs text-[var(--ink-secondary)]">
                            Unlisted pages stay off search, the index, and the sitemap. Anyone with the link can still read them.
                          </p>
                        </Show>
                        <Textarea
                          ref={textareaRef}
                          class="font-mono text-xs min-h-[22rem] rounded-t-none"
                          value={editBody()}
                          onInput={(e) => setEditBody(e.currentTarget.value)}
                        />
                        <details class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 px-3 py-2 text-xs">
                          <summary class="cursor-pointer font-semibold">Page metadata (Antora context &amp; attribution)</summary>
                          <div class="mt-2.5 grid gap-2 sm:grid-cols-2">
                            <Input class="sm:col-span-2" placeholder="Description" value={metaDesc()} onInput={(e) => setMetaDesc(e.currentTarget.value)} />
                            <Input placeholder="Audience role" value={metaAudience()} onInput={(e) => setMetaAudience(e.currentTarget.value)} />
                            <Input placeholder="Usage context" value={metaUsage()} onInput={(e) => setMetaUsage(e.currentTarget.value)} />
                            <Input placeholder="Status (living, draft, stable…)" value={metaStatus()} onInput={(e) => setMetaStatus(e.currentTarget.value)} />
                            <Select value={metaDiataxis()} onChange={(e) => setMetaDiataxis(e.currentTarget.value)}>
                              <option value="">Diátaxis (unspecified)</option>
                              <option value="reference">reference</option>
                              <option value="explanation">explanation</option>
                              <option value="how-to">how-to</option>
                              <option value="tutorial">tutorial</option>
                            </Select>
                            <Input placeholder="Doc type" value={metaDocType()} onInput={(e) => setMetaDocType(e.currentTarget.value)} />
                            <Input placeholder="Keywords (comma-separated)" value={metaKeywords()} onInput={(e) => setMetaKeywords(e.currentTarget.value)} />
                            <Input class="sm:col-span-2" placeholder="Canonical Docs URL" value={metaCanonicalDocs()} onInput={(e) => setMetaCanonicalDocs(e.currentTarget.value)} />
                          </div>
                        </details>
                        <div class="flex flex-col sm:flex-row gap-2">
                          <Input
                            placeholder="Edit summary (e.g., Clarify failover behavior)"
                            value={editSummary()}
                            onInput={(e) => setEditSummary(e.currentTarget.value)}
                            class="flex-1"
                          />
                          <Button type="submit">Save revision</Button>
                        </div>
                        <Show when={saveMsg()}>
                          <p class="text-xs text-[var(--accent-verified)]">{saveMsg()}</p>
                        </Show>
                      </form>
                    ),
                  },
                  {
                    id: 2,
                    label: `History (${effectiveHistory().length})`,
                    content: (
                      <div class="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)]">
                        <table class="w-full text-xs border-collapse">
                          <thead>
                            <tr class="bg-[var(--surface-muted)] text-left">
                              <th class="p-2.5">Rev</th>
                              <th class="p-2.5">Author</th>
                              <th class="p-2.5">Summary</th>
                              <th class="p-2.5">Delta</th>
                              <th class="p-2.5">When</th>
                            </tr>
                          </thead>
                          <tbody>
                            <For each={effectiveHistory()}>
                              {(r: any) => (
                                <tr class="border-t border-[var(--border-subtle)]">
                                  <td class="p-2.5 font-mono">#{r.id}</td>
                                  <td class="p-2.5">
                                    {r.author_name}
                                    <Show when={r.agent_harness}><span class="ml-1 text-[0.68rem] text-[var(--ink-muted)]">harness {r.agent_harness}</span></Show>
                                    <Show when={r.agent_model}><span class="ml-1 text-[0.68rem] text-[var(--ink-muted)]">agent {r.agent_model}</span></Show>
                                  </td>
                                  <td class="p-2.5">{r.summary}</td>
                                  <td class={`p-2.5 font-mono font-medium ${Number(r.size_delta ?? 0) >= 0 ? "text-[var(--accent-verified)]" : "text-[var(--accent-danger)]"}`}>
                                    {Number(r.size_delta ?? 0) >= 0 ? `+${Number(r.size_delta ?? 0)}` : Number(r.size_delta ?? 0)}
                                  </td>
                                  <td class="p-2.5 text-[var(--ink-muted)]">{String(r.created_at).slice(0, 16).replace("T", " ")}</td>
                                </tr>
                              )}
                            </For>
                          </tbody>
                        </table>
                      </div>
                    ),
                  },
                ]}
              />
            </article>

            {/* RIGHT RAIL: Connected Articles */}
            <aside class="lg:col-span-3 space-y-4 lg:sticky lg:top-20">
              <Card class="p-4 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <div class="eyebrow inline-flex items-center gap-1.5">
                    <FocusIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
                    Connected Articles
                  </div>
                  <Show when={ego()?.focus}>
                    {(f) => (
                      <a href={`/explore?focus=${encodeURIComponent(f().node_key)}`} class="text-[0.7rem] text-[var(--accent-primary)] hover:underline">
                        Explore all
                      </a>
                    )}
                  </Show>
                </div>
                <p class="text-xs text-[var(--ink-secondary)]">
                  Related articles and links connected directly to{" "}
                  <strong>{p()?.title || (params.slug || "this topic").replace(/_/g, " ")}</strong>.
                </p>

                <Show
                  when={ego()}
                  fallback={
                    <div class="space-y-2.5 min-h-[14rem] border-t border-[var(--border-subtle)] pt-2.5">
                      <Skeleton class="h-3.5 w-24" />
                      <Skeleton class="h-12 w-full" />
                      <Skeleton class="h-12 w-full" />
                      <Skeleton class="h-12 w-full" />
                    </div>
                  }
                >
                  {(e) => (
                    <div class="space-y-3 max-h-[28rem] overflow-y-auto pr-1 mswiki-scroll-clean">
                      <For each={Object.entries(e().groupedByType)}>
                        {([edgeType, items]) => (
                          <div class="space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                            <div class="flex items-center justify-between">
                              <span class="text-[0.72rem] font-semibold text-[var(--accent-primary)]">{friendlyRelation(edgeType)}</span>
                              <span class="text-[0.65rem] text-[var(--ink-muted)]">{items.length}</span>
                            </div>
                            <ul class="space-y-1.5">
                              <For each={items as EgoEdgeItem[]}>
                                {(edge) => (
                                  <li class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-2">
                                    <a
                                      href={
                                        edge.neighbor.page_slug
                                          ? `/wiki/${encodeURIComponent(edge.neighbor.page_slug)}`
                                          : `/explore?focus=${encodeURIComponent(edge.neighbor.node_key)}`
                                      }
                                      class="text-xs font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] no-underline hover:underline"
                                    >
                                      {edge.direction === "inbound" ? "← " : "→ "}
                                      {edge.neighbor.display_name}
                                    </a>
                                    <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.65rem] text-[var(--ink-muted)]">
                                      <span>{edge.direction === "inbound" ? "Links here" : "Links to"}</span>
                                      <Show when={edge.label}>
                                        <span>&middot; {edge.label}</span>
                                      </Show>
                                    </div>
                                  </li>
                                )}
                              </For>
                            </ul>
                          </div>
                        )}
                      </For>
                    </div>
                  )}
                </Show>
              </Card>
            </aside>
          </div>
          );
        })()}
      </Show>
    </div>
  );
}
