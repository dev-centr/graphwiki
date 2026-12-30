import { Meta, Title } from "@solidjs/meta";
import { createEffect, createSignal, For, onSettled, Show } from "solid-js";
import type { DocumentFormat, IconPreset, UiSkin } from "../../core/site-config.ts";
import { useAuth } from "../components/AppShell.tsx";
import { BackupAdminWorkbench } from "../components/BackupAdminWorkbench.tsx";
import { FederationAdminWorkbench } from "../components/FederationAdminWorkbench.tsx";
import { PipelineWorkbench } from "../components/PipelineWorkbench.tsx";
import { BrandMark } from "../components/ui/brand-mark.tsx";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card } from "../components/ui/card.tsx";
import { Input, Select, Textarea } from "../components/ui/input.tsx";
import { ShieldCheckIcon, TerminalIcon } from "../components/ui/icons.tsx";
import { useSiteConfig } from "../lib/site-config-context.tsx";

const FORMAT_OPTIONS: Array<{ value: DocumentFormat; label: string; hint: string }> = [
  { value: "markdown", label: "Markdown", hint: "Default, clean for most readers" },
  { value: "centrmark", label: "CentrMark", hint: "SDL frontmatter, directives & [[semantic]] links" },
  { value: "wikitext", label: "Wikitext", hint: "Classic wiki markup" },
  { value: "asciidoc", label: "AsciiDoc", hint: "Technical docs markup" },
  { value: "plaintext", label: "Plain Text", hint: "Unformatted text notes" },
];

type AdminTab = "setup" | "appearance" | "backups" | "pipeline" | "inbox";

const ICON_PRESETS: Array<{ value: IconPreset; label: string }> = [
  { value: "graph-constellation", label: "Graph Constellation (Neutral)" },
  { value: "graph-mono", label: "Graph Monochrome" },
  { value: "graph-quad", label: "Graph Quad (4-Color Hub)" },
  { value: "cube", label: "Isometric Cube" },
  { value: "book", label: "Reference Book" },
  { value: "custom", label: "Custom Sanitized SVG" },
];

const ACCENT_PRESETS = [
  { label: "Cobalt", primary: "#005a9e", hero: "#004b87" },
  { label: "Forest", primary: "#1b5e20", hero: "#144718" },
  { label: "Slate Teal", primary: "#0f766e", hero: "#115e59" },
  { label: "Crimson", primary: "#991b1b", hero: "#7f1d1d" },
  { label: "Graphite", primary: "#334155", hero: "#1e293b" },
];

export default function AdminPage() {
  const { user, hasUsers, openAuthModal, startDemoAdmin } = useAuth();
  const {
    config,
    engineVersion,
    schemaVersion,
    demoMode,
    isDemoAdmin,
    demoHandle,
    hasDemoOverlay,
    demoRetentionDays,
    demoExpiresAt,
    applyLocalConfigState,
    refreshConfig,
  } = useSiteConfig();

  const [tab, setTab] = createSignal<AdminTab>("appearance");
  const [overview, setOverview] = createSignal<any>(null);
  const [health, setHealth] = createSignal<any>(null);
  const [notifications, setNotifications] = createSignal<any[]>([]);
  const [handshakes, setHandshakes] = createSignal<any[]>([]);
  const [statusMsg, setStatusMsg] = createSignal<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = createSignal(false);

  // Appearance editor state (synced from active config)
  const [siteName, setSiteName] = createSignal(config().siteName);
  const [eyebrowText, setEyebrowText] = createSignal(config().eyebrowText);
  const [heroTitle, setHeroTitle] = createSignal(config().heroTitle);
  const [heroSubtitle, setHeroSubtitle] = createSignal(config().heroSubtitle);
  const [searchPlaceholder, setSearchPlaceholder] = createSignal(config().searchPlaceholder);
  const [iconPreset, setIconPreset] = createSignal<IconPreset>(config().iconPreset);
  const [customIconSvg, setCustomIconSvg] = createSignal(config().customIconSvg);
  const [accentPrimary, setAccentPrimary] = createSignal(config().accentPrimary);
  const [accentHeroBase, setAccentHeroBase] = createSignal(config().accentHeroBase);
  const [uiSkin, setUiSkin] = createSignal<UiSkin>(config().uiSkin);
  const [enabledFormats, setEnabledFormats] = createSignal<DocumentFormat[]>(config().enabledFormats || ["markdown"]);
  const [showFederationBanner, setShowFederationBanner] = createSignal(config().showFederationBanner);

  // Config Digest export/import state
  const [exportedDigestJson, setExportedDigestJson] = createSignal("");
  const [importDigestText, setImportDigestText] = createSignal("");
  const [analysis, setAnalysis] = createSignal<any>(null);

  const isRealAdmin = () => user()?.role === "admin";
  const canConfigure = () => isRealAdmin() || isDemoAdmin();

  const syncFormFromConfig = (c = config()) => {
    setSiteName(c.siteName);
    setEyebrowText(c.eyebrowText);
    setHeroTitle(c.heroTitle);
    setHeroSubtitle(c.heroSubtitle);
    setSearchPlaceholder(c.searchPlaceholder);
    setIconPreset(c.iconPreset);
    setCustomIconSvg(c.customIconSvg);
    setAccentPrimary(c.accentPrimary);
    setAccentHeroBase(c.accentHeroBase);
    setUiSkin(c.uiSkin);
    setEnabledFormats(c.enabledFormats?.length ? c.enabledFormats : ["markdown"]);
    setShowFederationBanner(c.showFederationBanner);
  };

  const toggleFormat = (fmt: DocumentFormat) => {
    const cur = enabledFormats();
    if (cur.includes(fmt)) {
      if (cur.length <= 1) return;
      setEnabledFormats(cur.filter((f) => f !== fmt));
    } else {
      setEnabledFormats([...cur, fmt]);
    }
  };

  createEffect(
    () => config(),
    (c) => syncFormFromConfig(c)
  );

  const loadAdminData = async () => {
    if (!isRealAdmin()) return;
    const [ovRes, hRes, nRes, hsRes] = await Promise.all([
      fetch("/api/v1/overview"),
      fetch("/healthz"),
      fetch("/api/v1/admin/notifications"),
      fetch("/api/v1/federation/handshakes"),
    ]);
    if (ovRes.ok) setOverview(await ovRes.json());
    if (hRes.ok) setHealth(await hRes.json());
    if (nRes.ok) setNotifications((await nRes.json()).notifications || []);
    if (hsRes.ok) setHandshakes((await hsRes.json()).handshakes || []);
  };

  onSettled(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("tab");
      if (q === "inbox" || q === "pipeline" || q === "setup" || q === "appearance" || q === "backups") {
        setTab(q);
      } else {
        setTab(isRealAdmin() ? "setup" : "appearance");
      }
      if (isRealAdmin()) void loadAdminData();
    }
  });

  createEffect(
    () => user()?.role === "admin",
    (ok) => {
      if (typeof window === "undefined") return;
      if (ok) void loadAdminData();
    }
  );

  const saveAppearance = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/site/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteName: siteName(),
          eyebrowText: eyebrowText(),
          heroTitle: heroTitle(),
          heroSubtitle: heroSubtitle(),
          searchPlaceholder: searchPlaceholder(),
          iconPreset: iconPreset(),
          customIconSvg: customIconSvg(),
          accentPrimary: accentPrimary(),
          accentHeroBase: accentHeroBase(),
          uiSkin: uiSkin(),
          enabledFormats: enabledFormats(),
          showFederationBanner: showFederationBanner(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: "err", text: data.error || "Could not save configuration." });
        return;
      }
      applyLocalConfigState({
        config: data.config,
        overrides: data.overrides,
        hasDemoOverlay: data.scope === "demo_overlay" ? Object.keys(data.overrides || {}).length > 0 : hasDemoOverlay(),
        ...(data.demoExpiresAt !== undefined ? { demoExpiresAt: data.demoExpiresAt } : {}),
      });
      setStatusMsg({
        kind: "ok",
        text:
          data.scope === "demo_overlay"
            ? `Saved to your private Demo Admin workspace (retained for ${demoRetentionDays()} days).`
            : "Saved to the instance configuration.",
      });
    } finally {
      setBusy(false);
    }
  };

  const resetDemoOverlay = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/demo/overlay", { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        applyLocalConfigState({ config: data.config, overrides: {}, hasDemoOverlay: false });
        syncFormFromConfig(data.config);
        setStatusMsg({ kind: "ok", text: "Demo changes reset to default branding." });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportDigest = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/config/digest/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overrides: {
            siteName: siteName(),
            eyebrowText: eyebrowText(),
            heroTitle: heroTitle(),
            heroSubtitle: heroSubtitle(),
            searchPlaceholder: searchPlaceholder(),
            iconPreset: iconPreset(),
            customIconSvg: customIconSvg(),
            accentPrimary: accentPrimary(),
            accentHeroBase: accentHeroBase(),
            uiSkin: uiSkin(),
            enabledFormats: enabledFormats(),
            showFederationBanner: showFederationBanner(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ kind: "err", text: data.error || "Digest export failed." });
        return;
      }
      const pretty = JSON.stringify(data.digest, null, 2);
      setExportedDigestJson(pretty);
      setStatusMsg({
        kind: "ok",
        text: `Signed digest exported (engine v${data.digest.engineVersion}, schema v${data.digest.schemaVersion}, ${data.digest.signature.alg}).`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyDigest = async () => {
    if (!exportedDigestJson() || typeof navigator === "undefined") return;
    await navigator.clipboard.writeText(exportedDigestJson());
    setStatusMsg({ kind: "ok", text: "Copied signed config digest to clipboard." });
  };

  const handleDownloadDigest = () => {
    if (!exportedDigestJson() || typeof document === "undefined") return;
    const blob = new Blob([exportedDigestJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `graphwiki-config-v${schemaVersion()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInspectDigest = async () => {
    setBusy(true);
    setStatusMsg(null);
    setAnalysis(null);
    try {
      const res = await fetch("/api/v1/config/digest/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ digest: importDigestText() }),
      });
      const data = await res.json();
      setAnalysis(data);
    } finally {
      setBusy(false);
    }
  };

  const handleApplyDigest = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/config/digest/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ digest: importDigestText() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAnalysis(data.analysis || null);
        setStatusMsg({ kind: "err", text: data.error || "Digest could not be applied." });
        return;
      }
      applyLocalConfigState({
        config: data.config,
        overrides: data.overrides,
        hasDemoOverlay: data.scope === "demo_overlay" ? true : hasDemoOverlay(),
        ...(data.demoExpiresAt !== undefined ? { demoExpiresAt: data.demoExpiresAt } : {}),
      });
      syncFormFromConfig(data.config);
      setAnalysis(data.analysis || null);
      setStatusMsg({
        kind: "ok",
        text: `Applied ${data.analysis?.willImport?.length ?? 0} compatible setting(s) to ${
          data.scope === "demo_overlay" ? "your private Demo Admin workspace" : "this instance"
        }.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const sendTestNotification = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/admin/notifications/test", { method: "POST" });
      const data = await res.json();
      setStatusMsg({
        kind: res.ok ? "ok" : "err",
        text: res.ok ? "Test notification delivered to the admin inbox." : data.error || "Failed.",
      });
      if (res.ok) await loadAdminData();
    } finally {
      setBusy(false);
    }
  };

  const approveHandshake = async (id: string) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/v1/federation/handshake/${encodeURIComponent(id)}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      setStatusMsg({
        kind: res.ok ? "ok" : "err",
        text: res.ok ? `Approved federation handshake ${id}.` : data.error || "Approval failed.",
      });
      if (res.ok) await loadAdminData();
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDigestFile = async (e: Event) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    setImportDigestText(await file.text());
    setAnalysis(null);
  };

  const unreadCount = () => notifications().filter((n) => !n.is_read).length;
  const pendingHandshakes = () => handshakes().filter((h) => h.status === "pending_local");

  const tabs: Array<{ id: AdminTab; label: string; show: boolean }> = [
    { id: "appearance", label: "Appearance & Config Digest", show: true },
    { id: "backups", label: "Backups", show: canConfigure() },
    { id: "setup", label: "Setup & Discovery", show: canConfigure() },
    { id: "pipeline", label: "Seeding Pipeline", show: canConfigure() },
    { id: "inbox", label: "Federation & Inbox", show: canConfigure() },
  ];

  return (
    <div class="mswiki-container py-8 sm:py-10 space-y-6">
      <Title>Admin Panel — {config().siteName}</Title>
      <Meta name="description" content="Owner setup console, appearance customization, and version-signed config digest import/export." />

      <Show
        when={canConfigure()}
        fallback={
          <Card class="mx-auto max-w-xl p-6 sm:p-8 space-y-4">
            <div class="eyebrow inline-flex items-center gap-1.5">
              <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Owner Console
            </div>
            <h1 class="text-2xl font-bold tracking-tight">Admin Panel</h1>
            <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
              {demoMode()
                ? `Try the full administrator customization experience in a private workspace (retained for ${demoRetentionDays()} days) — change the icon, colors, copy, or skin and export a version-signed config digest without touching the shared demo.`
                : "Sign in as an administrator to manage appearance, setup & discovery, seeding, and federation approvals."}
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <Show when={demoMode()}>
                <Button
                  size="sm"
                  onClick={async () => {
                    await startDemoAdmin();
                    await refreshConfig();
                  }}
                >
                  Try as Demo Admin
                </Button>
              </Show>
              <Button variant={demoMode() ? "outline" : "default"} size="sm" onClick={() => openAuthModal(hasUsers() ? "login" : "register")}>
                {hasUsers() ? "Admin sign in" : "Create admin account"}
              </Button>
            </div>
          </Card>
        }
      >
        <div class="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="eyebrow inline-flex items-center gap-1.5">
                <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Owner Console
              </span>
              <Badge variant={isRealAdmin() ? "verified" : "undocumented"}>
                {isRealAdmin() ? "Admin" : `Demo Admin (${demoHandle() || "sandbox"})`}
              </Badge>
              <span class="font-mono text-[0.7rem] text-[var(--ink-muted)]">
                engine v{engineVersion()} · schema v{schemaVersion()}
              </span>
            </div>
            <h1 class="text-3xl font-bold tracking-tight">Admin Panel</h1>
            <p class="text-sm text-[var(--ink-secondary)]">
              {isDemoAdmin()
                ? `Private Demo Admin workspace — changes are saved for ${demoRetentionDays()} days${demoExpiresAt() ? ` (until ${new Date(demoExpiresAt()!).toLocaleDateString()})` : ""} without modifying the shared demo wiki. Export a signed Config Digest to reuse them anywhere.`
                : "Appearance, version-signed config digests, setup checklist, and federation approvals."}
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <Show when={isDemoAdmin() && hasDemoOverlay()}>
              <Button variant="outline" size="sm" disabled={busy()} onClick={() => void resetDemoOverlay()}>
                Reset Demo Changes
              </Button>
            </Show>
            <a href="/" class="no-underline">
              <Button variant="secondary" size="sm">
                View Wiki →
              </Button>
            </a>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1 w-fit" role="tablist">
          <For each={tabs.filter((t) => t.show)}>
            {(item) => {
              const active = () => tab() === item.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active() ? "true" : "false"}
                  onClick={() => setTab(item.id)}
                  class={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    active()
                      ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-soft-sm"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {item.label}
                  <Show when={item.id === "inbox" && unreadCount() + pendingHandshakes().length > 0}>
                    <span class="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-advisory)] px-1 text-[0.62rem] font-bold text-white">
                      {unreadCount() + pendingHandshakes().length}
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
        </div>

        <Show when={statusMsg()}>
          {(msg) => (
            <div
              class={`rounded-[var(--radius-control)] border px-3.5 py-2.5 text-xs ${
                msg().kind === "ok"
                  ? "border-[var(--accent-verified)]/35 bg-[var(--accent-verified-soft)] text-[var(--accent-verified)]"
                  : "border-[var(--accent-danger)]/35 bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
              }`}
            >
              {msg().text}
            </div>
          )}
        </Show>

        <Show when={tab() === "appearance"}>
          <div class="grid gap-6 lg:grid-cols-12">
            {/* Appearance Customizer */}
            <Card class="lg:col-span-7 p-6 space-y-5">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                  <BrandMark preset={iconPreset()} customSvg={customIconSvg()} class="h-10 w-10" gradId="gw-preview-mark" />
                  <div>
                    <h2 class="text-lg font-semibold">Branding &amp; Theme</h2>
                    <p class="text-xs text-[var(--ink-muted)]">
                      {isDemoAdmin()
                        ? `Changes save to your private workspace (retained ${demoRetentionDays()} days${demoExpiresAt() ? `, until ${new Date(demoExpiresAt()!).toLocaleDateString()}` : ""}).`
                        : "Changes persist to instance settings."}
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={saveAppearance} class="space-y-4">
                <div class="grid gap-3 sm:grid-cols-2">
                  <label class="space-y-1">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">Site Name</span>
                    <Input value={siteName()} onInput={(e) => setSiteName(e.currentTarget.value)} required />
                  </label>
                  <label class="space-y-1">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">Eyebrow Badge</span>
                    <Input value={eyebrowText()} onInput={(e) => setEyebrowText(e.currentTarget.value)} placeholder="e.g. UNOFFICIAL or BETA" />
                  </label>
                </div>

                <label class="block space-y-1">
                  <span class="text-xs font-medium text-[var(--ink-secondary)]">Hero Title</span>
                  <Input value={heroTitle()} onInput={(e) => setHeroTitle(e.currentTarget.value)} required />
                </label>

                <label class="block space-y-1">
                  <span class="text-xs font-medium text-[var(--ink-secondary)]">Hero Subtitle</span>
                  <Input value={heroSubtitle()} onInput={(e) => setHeroSubtitle(e.currentTarget.value)} />
                </label>

                <div class="grid gap-3 sm:grid-cols-2">
                  <label class="space-y-1">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">Icon Preset</span>
                    <Select value={iconPreset()} onChange={(e) => setIconPreset(e.currentTarget.value as IconPreset)}>
                      <For each={ICON_PRESETS}>{(p) => <option value={p.value}>{p.label}</option>}</For>
                    </Select>
                  </label>
                  <label class="space-y-1">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">Web Interface</span>
                    <Select value={uiSkin()} onChange={(e) => setUiSkin(e.currentTarget.value as UiSkin)}>
                      <option value="modern">Modern Fluent (Full Web Interface)</option>
                      <option value="classic">Classic Vector 2022 (antora-wiki Interface)</option>
                    </Select>
                  </label>
                </div>

                <Show when={iconPreset() === "custom"}>
                  <label class="block space-y-1">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">Custom SVG Icon (sanitized, max 16 KB)</span>
                    <Textarea
                      value={customIconSvg()}
                      onInput={(e) => setCustomIconSvg(e.currentTarget.value)}
                      placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">...</svg>'
                      class="font-mono text-xs min-h-[5.5rem]"
                    />
                  </label>
                </Show>

                <div class="space-y-2">
                  <span class="text-xs font-medium text-[var(--ink-secondary)]">Accent Palette</span>
                  <div class="flex flex-wrap gap-2">
                    <For each={ACCENT_PRESETS}>
                      {(p) => (
                        <button
                          type="button"
                          onClick={() => {
                            setAccentPrimary(p.primary);
                            setAccentHeroBase(p.hero);
                          }}
                          class="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs hover:border-[var(--border-strong)]"
                        >
                          <span class="h-3 w-3 rounded-full" style={{ "background-color": p.primary }} />
                          {p.label}
                        </button>
                      )}
                    </For>
                  </div>
                  <div class="grid gap-3 sm:grid-cols-2">
                    <label class="space-y-1">
                      <span class="text-xs text-[var(--ink-muted)]">Primary Accent Hex</span>
                      <Input value={accentPrimary()} onInput={(e) => setAccentPrimary(e.currentTarget.value)} class="font-mono text-xs" />
                    </label>
                    <label class="space-y-1">
                      <span class="text-xs text-[var(--ink-muted)]">Hero Button Base Hex</span>
                      <Input value={accentHeroBase()} onInput={(e) => setAccentHeroBase(e.currentTarget.value)} class="font-mono text-xs" />
                    </label>
                  </div>
                </div>

                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">Allowed Document Formats</span>
                    <span class="text-[0.68rem] text-[var(--ink-muted)]">
                      {enabledFormats().length === 1 ? "Selector hidden from readers" : `${enabledFormats().length} formats enabled`}
                    </span>
                  </div>
                  <div class="grid gap-2 sm:grid-cols-2">
                    <For each={FORMAT_OPTIONS}>
                      {(opt) => {
                        const checked = () => enabledFormats().includes(opt.value);
                        const locked = () => checked() && enabledFormats().length === 1;
                        return (
                          <label
                            class={`flex items-start gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-xs ${
                              checked()
                                ? "border-[var(--accent-primary)]/40 bg-[var(--accent-primary-soft)]/50"
                                : "border-[var(--border-subtle)] bg-[var(--surface-muted)]/40"
                            } ${locked() ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked()}
                              disabled={locked()}
                              onChange={() => toggleFormat(opt.value)}
                              class="mt-0.5"
                            />
                            <div>
                              <div class="font-medium text-[var(--ink-primary)]">{opt.label}</div>
                              <div class="text-[0.68rem] text-[var(--ink-muted)]">{opt.hint}</div>
                            </div>
                          </label>
                        );
                      }}
                    </For>
                  </div>
                  <Show when={enabledFormats().length > 1}>
                    <label class="flex flex-wrap items-center gap-2 pt-1 text-xs text-[var(--ink-secondary)]">
                      <span class="font-medium">Preferred default format</span>
                      <Select
                        value={enabledFormats()[0]}
                        onChange={(e) => {
                          const chosen = e.currentTarget.value as DocumentFormat;
                          setEnabledFormats([chosen, ...enabledFormats().filter((f) => f !== chosen)]);
                        }}
                        class="h-8 w-44 text-xs"
                        aria-label="Preferred default format"
                      >
                        <For each={enabledFormats()}>
                          {(fmt) => <option value={fmt}>{FORMAT_OPTIONS.find((o) => o.value === fmt)?.label || fmt}</option>}
                        </For>
                      </Select>
                      <span class="text-[0.68rem] text-[var(--ink-muted)]">
                        Editors warn when creating or saving in another enabled format.
                      </span>
                    </label>
                  </Show>
                </div>

                <label class="flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showFederationBanner()}
                    onChange={(e) => setShowFederationBanner(e.currentTarget.checked)}
                  />
                  Show Connected Wikis card on homepage
                </label>

                <div class="flex flex-wrap gap-2 pt-1">
                  <Button type="submit" disabled={busy()}>
                    {isDemoAdmin() ? "Save Demo Settings" : "Save Instance Config"}
                  </Button>
                  <Button type="button" variant="outline" disabled={busy()} onClick={() => void handleExportDigest()}>
                    Export Signed Digest
                  </Button>
                </div>
              </form>
            </Card>

            {/* Config Digest Export + Import Compatibility Checker */}
            <div class="lg:col-span-5 space-y-6">
              <Card class="p-5 space-y-3">
                <div class="eyebrow">Version-Signed Export</div>
                <h3 class="text-base font-semibold">Config Digest</h3>
                <p class="text-xs text-[var(--ink-secondary)]">
                  Signs your active overrides with <code>engine v{engineVersion()}</code> + <code>schema v{schemaVersion()}</code> and a SHA-256 hash (+ HMAC when configured) to prevent incompatible or tampered imports.
                </p>
                <div class="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" disabled={busy()} onClick={() => void handleExportDigest()}>
                    Generate Digest
                  </Button>
                  <Show when={exportedDigestJson()}>
                    <Button size="sm" variant="outline" onClick={() => void handleCopyDigest()}>
                      Copy JSON
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleDownloadDigest}>
                      Download .json
                    </Button>
                  </Show>
                </div>
                <Show when={exportedDigestJson()}>
                  <Textarea readonly value={exportedDigestJson()} class="font-mono text-[0.7rem] min-h-[10rem]" />
                </Show>
              </Card>

              <Card class="p-5 space-y-3">
                <div class="eyebrow">Compatibility-Checked Import</div>
                <h3 class="text-base font-semibold">Import Config Digest</h3>
                <p class="text-xs text-[var(--ink-secondary)]">
                  Paste or upload a signed digest. Run <strong>Check Compatibility</strong> to inspect what will import — and get alerted to anything blocked or incompatible — before applying.
                </p>
                <input type="file" accept=".json,application/json" onChange={(e) => void handleUploadDigestFile(e)} class="text-xs text-[var(--ink-secondary)]" />
                <Textarea
                  value={importDigestText()}
                  onInput={(e) => {
                    setImportDigestText(e.currentTarget.value);
                    setAnalysis(null);
                  }}
                  placeholder='Paste signed {"format":"graphwiki-config-digest", ...}'
                  class="font-mono text-[0.7rem] min-h-[8rem]"
                />
                <div class="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" disabled={busy() || !importDigestText().trim()} onClick={() => void handleInspectDigest()}>
                    Check Compatibility
                  </Button>
                  <Show when={analysis()?.canApply}>
                    <Button size="sm" variant="verified" disabled={busy()} onClick={() => void handleApplyDigest()}>
                      Apply Compatible Changes ({analysis().willImport.length})
                    </Button>
                  </Show>
                </div>

                <Show when={analysis()}>
                  {(a) => (
                    <div class="space-y-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <div class="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            a().signatureStatus === "verified_local" || a().signatureStatus === "verified_portable"
                              ? "verified"
                              : "danger"
                          }
                        >
                          {a().signatureStatus}
                        </Badge>
                        <Badge variant={a().versionCompatibility === "exact" ? "default" : a().versionCompatibility === "major_mismatch" ? "danger" : "undocumented"}>
                          {a().versionCompatibility}
                        </Badge>
                        <span class="font-mono text-[0.68rem] text-[var(--ink-muted)]">
                          v{a().sourceSchemaVersion || "?"} → v{a().targetSchemaVersion}
                        </span>
                      </div>

                      <Show when={(a().warnings || []).length > 0}>
                        <div class="rounded-[var(--radius-control)] border border-[var(--accent-advisory)]/35 bg-[var(--accent-advisory-soft)] p-2.5 space-y-1 text-[var(--accent-advisory)]">
                          <For each={a().warnings}>{(w: string) => <p>{w}</p>}</For>
                        </div>
                      </Show>

                      <Show when={(a().willNotImport || []).length > 0}>
                        <div class="space-y-1.5">
                          <div class="font-semibold text-[var(--accent-danger)]">
                            Will NOT import ({a().willNotImport.length})
                          </div>
                          <div class="space-y-1">
                            <For each={a().willNotImport}>
                              {(item: any) => (
                                <div class="rounded border border-[var(--accent-danger)]/30 bg-[var(--accent-danger-soft)] p-2">
                                  <div class="font-mono font-semibold text-[var(--accent-danger)]">{item.label} ({item.key})</div>
                                  <div class="text-[var(--ink-primary)]">{item.message}</div>
                                </div>
                              )}
                            </For>
                          </div>
                        </div>
                      </Show>

                      <Show when={(a().willImport || []).length > 0}>
                        <div class="space-y-1.5">
                          <div class="font-semibold text-[var(--accent-verified)]">
                            Will import ({a().willImport.length})
                          </div>
                          <div class="divide-y divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60">
                            <For each={a().willImport}>
                              {(item: any) => (
                                <div class="p-2 flex flex-col gap-0.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <span class="font-medium text-[var(--ink-primary)]">{item.label}</span>
                                    <Badge variant={item.changed ? "default" : "outline"}>{item.changed ? "Changed" : "Same"}</Badge>
                                  </div>
                                  <div class="font-mono text-[0.68rem] text-[var(--ink-muted)] truncate">
                                    {String(item.currentValue)} → <strong class="text-[var(--ink-primary)]">{String(item.incomingValue)}</strong>
                                  </div>
                                </div>
                              )}
                            </For>
                          </div>
                        </div>
                      </Show>
                    </div>
                  )}
                </Show>
              </Card>
            </div>
          </div>
        </Show>

        <Show when={tab() === "setup" && canConfigure()}>
          <div class="space-y-6">
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card class="p-4">
                <div class="eyebrow">Pages</div>
                <div class="mt-1 text-2xl font-bold">{health()?.pages ?? overview()?.stats?.pages ?? "—"}</div>
              </Card>
              <Card class="p-4">
                <div class="eyebrow">Graph Nodes</div>
                <div class="mt-1 text-2xl font-bold text-[var(--accent-primary)]">{health()?.nodes ?? overview()?.stats?.nodes ?? "—"}</div>
              </Card>
              <Card class="p-4">
                <div class="eyebrow">Claims</div>
                <div class="mt-1 text-2xl font-bold text-[var(--accent-verified)]">{overview()?.stats?.claims ?? "—"}</div>
              </Card>
              <Card class="p-4">
                <div class="eyebrow">Pending Handshakes</div>
                <div class="mt-1 text-2xl font-bold text-[var(--accent-advisory)]">{pendingHandshakes().length}</div>
              </Card>
            </div>
            <Card class="p-6 space-y-4">
              <div class="eyebrow inline-flex items-center gap-1.5">
                <ShieldCheckIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
                Instance Readiness
              </div>
              <div class="divide-y divide-[var(--border-subtle)] text-sm">
                <div class="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div class="font-medium">{isRealAdmin() ? "Admin account active" : "Demo Admin sandbox active"}</div>
                    <div class="text-xs text-[var(--ink-secondary)]">
                      {isRealAdmin() ? <>Signed in as <code>{user()?.username}</code>.</> : <>Previewing owner controls as <code>{demoHandle() || "sandbox"}</code>.</>}
                    </div>
                  </div>
                  <Badge variant={isRealAdmin() ? "verified" : "undocumented"}>{isRealAdmin() ? "Ready" : "Sandbox"}</Badge>
                </div>
                <div class="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div class="font-medium">Document format clutter guard</div>
                    <div class="text-xs text-[var(--ink-secondary)]">
                      Currently allowing: <code>{enabledFormats().join(", ")}</code>.
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setTab("appearance")}>Configure Formats</Button>
                </div>
                <div class="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div class="font-medium">Federation v1.1 descriptor &amp; feeds</div>
                    <div class="text-xs text-[var(--ink-secondary)]"><code>/.well-known/wiki-federation.json</code> active.</div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setTab("inbox")}>Manage Federation</Button>
                </div>
                <Show when={isRealAdmin()}>
                  <div class="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div class="font-medium">Test notification pipeline</div>
                      <div class="text-xs text-[var(--ink-secondary)]">Verify inbox / webhook / SMTP alerting.</div>
                    </div>
                    <Button variant="secondary" size="sm" disabled={busy()} onClick={() => void sendTestNotification()}>Send test</Button>
                  </div>
                </Show>
              </div>
            </Card>
          </div>
        </Show>

        <Show when={tab() === "backups" && canConfigure()}>
          <BackupAdminWorkbench isDemoSandbox={isDemoAdmin()} />
        </Show>

        <Show when={tab() === "pipeline" && canConfigure()}>
          <PipelineWorkbench />
        </Show>

        <Show when={tab() === "inbox" && canConfigure()}>
          <FederationAdminWorkbench isDemoSandbox={isDemoAdmin()} />
        </Show>
      </Show>
    </div>
  );
}
