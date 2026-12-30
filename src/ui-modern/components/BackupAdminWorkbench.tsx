import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { BackupProviderId, BackupProviderSpec, BackupSchedule, VcsEngine } from "../../core/backups.ts";
import { useAuth } from "./AppShell.tsx";
import { Badge } from "./ui/badge.tsx";
import { Button } from "./ui/button.tsx";
import { Card } from "./ui/card.tsx";
import { Input, Select } from "./ui/input.tsx";
import { ShieldCheckIcon, TerminalIcon } from "./ui/icons.tsx";

const CATEGORY_META: Array<{ id: "vcs" | "compute" | "cloud_drive"; label: string; hint: string }> = [
  { id: "vcs", label: "Version Control (VCS)", hint: "One-click presets for major Git, Mercurial & Jujutsu hosts." },
  { id: "compute", label: "Server & Compute", hint: "Automated SSH/rsync snapshots to your own EC2 host or volume." },
  { id: "cloud_drive", label: "Cloud Storage Drives", hint: "Direct plain-text snapshot uploads via API token." },
];

function computePreview(provider: BackupProviderSpec | undefined, cfg: Record<string, string>): string {
  if (!provider) return "";
  const owner = (cfg.owner || "my-org").trim();
  const repo = (cfg.repo || "wiki-backup").trim().replace(/\.git$/i, "");
  switch (provider.id) {
    case "github":
      return `https://github.com/${owner}/${repo}.git`;
    case "gitlab":
      return `https://${(cfg.host || "gitlab.com").replace(/^https?:\/\//i, "").replace(/\/+$/, "")}/${owner}/${repo}.git`;
    case "bitbucket":
      return `https://bitbucket.org/${owner}/${repo}.git`;
    case "forgejo":
      return `https://${(cfg.host || "codeberg.org").replace(/^https?:\/\//i, "").replace(/\/+$/, "")}/${owner}/${repo}.git`;
    case "custom_vcs":
      return (cfg.remoteUrl || "https://git.example.org/wiki.git").trim();
    case "aws_ec2":
      return `${cfg.sshUser || "ec2-user"}@${(cfg.host || "ec2-host.amazonaws.com").replace(/^https?:\/\//i, "").replace(/\/+$/, "")}:${cfg.remotePath || "/srv/graphwiki-backups"}`;
    case "google_drive":
      return `gdrive://folder/${cfg.folderId || "root"}`;
    case "dropbox": {
      const p = cfg.remotePath || "/Apps/GraphWiki/backups";
      return `dropbox://${p.startsWith("/") ? p : `/${p}`}`;
    }
    case "box":
      return `box://folder/${cfg.folderId || "0"}`;
  }
}

export function BackupAdminWorkbench(props: { isDemoSandbox?: boolean }) {
  const { user, openAuthModal } = useAuth();
  const [providers, setProviders] = createSignal<BackupProviderSpec[]>([]);
  const [targets, setTargets] = createSignal<any[]>([]);
  const [selectedProviderId, setSelectedProviderId] = createSignal<BackupProviderId>("github");
  const [vcsEngine, setVcsEngine] = createSignal<VcsEngine>("git");
  const [schedule, setSchedule] = createSignal<BackupSchedule>("daily");
  const [label, setLabel] = createSignal("");
  const [credentialEnvVar, setCredentialEnvVar] = createSignal("BACKUP_GITHUB_TOKEN");
  const [fieldValues, setFieldValues] = createSignal<Record<string, string>>({ branch: "main" });
  const [statusMsg, setStatusMsg] = createSignal<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = createSignal(false);

  const isRealAdmin = () => user()?.role === "admin";
  const activeProvider = createMemo(() => providers().find((p) => p.id === selectedProviderId()) ?? providers()[0]);

  const loadAll = async () => {
    const res = await fetch("/api/v1/backups/targets");
    if (res.ok) {
      const json = await res.json();
      setProviders(json.providers || []);
      setTargets(json.targets || []);
      if (!selectedProviderId() && json.providers?.[0]) {
        selectProvider(json.providers[0]);
      }
    }
  };

  const selectProvider = (spec: BackupProviderSpec) => {
    setSelectedProviderId(spec.id);
    setVcsEngine(spec.supportedVcs[0] || "git");
    setCredentialEnvVar(spec.defaultCredentialEnvVar);
    const defaults: Record<string, string> = {};
    for (const f of spec.fields) {
      if (f.defaultValue) defaults[f.key] = f.defaultValue;
    }
    setFieldValues(defaults);
    setLabel("");
    setStatusMsg(null);
  };

  onSettled(() => {
    void loadAll();
  });

  const guardAdmin = () => {
    if (props.isDemoSandbox && !isRealAdmin()) {
      setStatusMsg({
        kind: "err",
        text: "Sandbox preview: saving or running backups requires a real administrator account on your owned instance.",
      });
      return false;
    }
    if (!isRealAdmin()) {
      openAuthModal("login");
      return false;
    }
    return true;
  };

  const saveTarget = async (e: Event) => {
    e.preventDefault();
    if (!guardAdmin()) return;
    const spec = activeProvider();
    if (!spec) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/backups/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: spec.id,
          vcsEngine: vcsEngine(),
          label: label().trim() || undefined,
          schedule: schedule(),
          credentialEnvVar: credentialEnvVar().trim(),
          config: fieldValues(),
        }),
      });
      const out = await res.json();
      setStatusMsg(
        res.ok
          ? { kind: "ok", text: `Saved backup target "${out.target.label}".` }
          : { kind: "err", text: out.error || "Failed to save backup target." }
      );
      if (res.ok) await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const runTarget = async (slug: string, dryRun: boolean) => {
    if (!guardAdmin()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/v1/backups/targets/${encodeURIComponent(slug)}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun }),
      });
      const out = await res.json();
      setStatusMsg(
        res.ok
          ? { kind: out.run.status === "error" ? "err" : "ok", text: out.run.message }
          : { kind: "err", text: out.error || "Backup run failed." }
      );
      if (res.ok) await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const deleteTarget = async (slug: string) => {
    if (!guardAdmin()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/v1/backups/targets/${encodeURIComponent(slug)}`, { method: "DELETE" });
      setStatusMsg(res.ok ? { kind: "ok", text: `Removed backup target "${slug}".` } : { kind: "err", text: "Delete failed." });
      if (res.ok) await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const downloadSnapshot = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/backups/snapshot");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ kind: "err", text: err.error || "Snapshot export failed." });
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data.snapshot, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `graphwiki-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg({
        kind: "ok",
        text: `Downloaded snapshot (${data.snapshot.fileCount} files, SHA-256 ${String(data.snapshot.checksumSha256).slice(0, 12)}…).`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="eyebrow inline-flex items-center gap-1.5">
            <ShieldCheckIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
            Plain-Text Backups &amp; Remotes
          </span>
          <Badge variant="outline">Git · Hg · Jujutsu · EC2 · Cloud Drives</Badge>
          <Show when={props.isDemoSandbox && !isRealAdmin()}>
            <Badge variant="undocumented">Demo Sandbox Preview</Badge>
          </Show>
        </div>
        <Button size="sm" variant="secondary" disabled={busy()} onClick={() => void downloadSnapshot()}>
          Download Plain-Text Snapshot (.json)
        </Button>
      </div>

      <Show when={statusMsg()}>
        {(msg) => (
          <div
            class={`rounded-[var(--radius-control)] border px-4 py-2.5 text-xs ${
              msg().kind === "ok"
                ? "border-[var(--accent-verified)]/35 bg-[var(--accent-verified-soft)] text-[var(--accent-verified)]"
                : "border-[var(--accent-danger)]/35 bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
            }`}
          >
            {msg().text}
          </div>
        )}
      </Show>

      {/* 1-Click Provider Picker */}
      <Card class="p-5 sm:p-6 space-y-5">
        <div class="space-y-1">
          <h2 class="text-lg font-semibold tracking-tight">1. Choose a backup destination</h2>
          <p class="text-xs text-[var(--ink-secondary)]">
            Pick a provider preset below and we&apos;ll prefill the exact URL structure and credential environment
            variable name — never paste raw tokens or SSH keys into this form.
          </p>
        </div>

        <div class="space-y-4">
          <For each={CATEGORY_META}>
            {(cat) => {
              const items = () => providers().filter((p) => p.category === cat.id);
              return (
                <Show when={items().length > 0}>
                  <div class="space-y-2">
                    <div class="flex flex-wrap items-baseline gap-2">
                      <span class="text-xs font-semibold text-[var(--ink-primary)]">{cat.label}</span>
                      <span class="text-[0.7rem] text-[var(--ink-muted)]">{cat.hint}</span>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <For each={items()}>
                        {(spec) => {
                          const selected = () => activeProvider()?.id === spec.id;
                          return (
                            <button
                              type="button"
                              onClick={() => selectProvider(spec)}
                              class={`cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-medium transition-colors ${
                                selected()
                                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                                  : "border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                              }`}
                            >
                              {spec.name}
                            </button>
                          );
                        }}
                      </For>
                    </div>
                  </div>
                </Show>
              );
            }}
          </For>
        </div>

        {/* Dynamic Config Form */}
        <Show when={activeProvider()}>
          {(spec) => (
            <form onSubmit={saveTarget} class="space-y-4 border-t border-[var(--border-subtle)] pt-5">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 class="text-base font-semibold inline-flex items-center gap-2">
                    <TerminalIcon class="h-4 w-4 text-[var(--accent-primary)]" />
                    Configure {spec().name}
                  </h3>
                  <p class="text-xs text-[var(--ink-secondary)] mt-0.5">{spec().shortDescription}</p>
                </div>
                <Badge variant="outline">{spec().category.replace("_", " ")}</Badge>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                <For each={spec().fields}>
                  {(f) => (
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">
                        {f.label}
                        <Show when={f.required}>
                          <span class="text-[var(--accent-danger)]"> *</span>
                        </Show>
                      </span>
                      <Input
                        required={Boolean(f.required)}
                        placeholder={f.placeholder}
                        value={fieldValues()[f.key] ?? ""}
                        onInput={(e) => setFieldValues({ ...fieldValues(), [f.key]: e.currentTarget.value })}
                        class="font-mono text-xs"
                      />
                    </label>
                  )}
                </For>

                <Show when={spec().supportedVcs.length > 1}>
                  <label class="block space-y-1">
                    <span class="text-xs font-medium text-[var(--ink-secondary)]">VCS Engine</span>
                    <Select value={vcsEngine()} onChange={(e) => setVcsEngine(e.currentTarget.value as VcsEngine)}>
                      <For each={spec().supportedVcs}>
                        {(v) => (
                          <option value={v}>
                            {v === "git" ? "Git" : v === "hg" ? "Mercurial (hg)" : "Jujutsu (jj)"}
                          </option>
                        )}
                      </For>
                    </Select>
                  </label>
                </Show>

                <label class="block space-y-1">
                  <span class="text-xs font-medium text-[var(--ink-secondary)]">Schedule</span>
                  <Select value={schedule()} onChange={(e) => setSchedule(e.currentTarget.value as BackupSchedule)}>
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="manual">Manual only</option>
                  </Select>
                </label>

                <label class="block space-y-1">
                  <span class="text-xs font-medium text-[var(--ink-secondary)]">Display Label (optional)</span>
                  <Input
                    placeholder={`${spec().name} off-site backup`}
                    value={label()}
                    onInput={(e) => setLabel(e.currentTarget.value)}
                    class="text-xs"
                  />
                </label>

                <label class="block space-y-1 sm:col-span-2">
                  <span class="text-xs font-medium text-[var(--ink-secondary)]">
                    Credential Environment Variable Name{" "}
                    <span class="text-[var(--ink-muted)] font-normal">({spec().credentialHint})</span>
                  </span>
                  <Input
                    placeholder={spec().defaultCredentialEnvVar}
                    value={credentialEnvVar()}
                    onInput={(e) => setCredentialEnvVar(e.currentTarget.value)}
                    class="font-mono text-xs"
                  />
                  <span class="block text-[0.7rem] text-[var(--ink-muted)]">
                    Store the secret value in your host/deployment environment under this variable name — raw tokens are rejected here.
                  </span>
                </label>
              </div>

              <div class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs">
                <span class="font-semibold text-[var(--ink-muted)] mr-2">Destination preview:</span>
                <code class="text-[var(--ink-primary)] break-all">{computePreview(spec(), fieldValues())}</code>
              </div>

              <div class="flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={busy()}>
                  Save Backup Target
                </Button>
              </div>
            </form>
          )}
        </Show>
      </Card>

      {/* Configured Targets */}
      <Card class="p-5 sm:p-6 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-lg font-semibold tracking-tight">Configured Backup Targets ({targets().length})</h2>
          <Badge variant="outline">Plain-text bundle</Badge>
        </div>
        <Show
          when={targets().length > 0}
          fallback={
            <p class="text-xs text-[var(--ink-muted)]">
              No backup targets configured yet. Pick a provider above to add GitHub, GitLab, Bitbucket, Forgejo, AWS EC2, Google Drive, Dropbox, or Box.com.
            </p>
          }
        >
          <div class="space-y-3">
            <For each={targets()}>
              {(t: any) => (
                <div class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 p-4 space-y-2.5">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-semibold">{t.label}</span>
                        <Badge variant="outline">{t.provider}</Badge>
                        <Badge variant="outline">{t.schedule}</Badge>
                        <Badge variant={t.last_status === "ok" ? "verified" : t.last_status === "error" ? "danger" : "outline"}>
                          {t.last_status}
                        </Badge>
                      </div>
                      <div class="text-xs font-mono text-[var(--ink-muted)] mt-1 break-all">{t.destination}</div>
                    </div>
                    <div class="flex flex-wrap gap-1.5 shrink-0">
                      <Button size="sm" variant="outline" disabled={busy()} onClick={() => void runTarget(t.slug, true)}>
                        Dry Run
                      </Button>
                      <Button size="sm" variant="verified" disabled={busy()} onClick={() => void runTarget(t.slug, false)}>
                        Run Backup
                      </Button>
                      <Button size="sm" variant="destructive" disabled={busy()} onClick={() => void deleteTarget(t.slug)}>
                        Remove
                      </Button>
                    </div>
                  </div>
                  <div class="text-[0.72rem] font-mono text-[var(--ink-muted)] break-all">
                    {t.command_preview}
                  </div>
                  <Show when={t.last_summary}>
                    <div class="text-xs text-[var(--ink-secondary)]">{t.last_summary}</div>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </Show>
      </Card>
    </div>
  );
}
