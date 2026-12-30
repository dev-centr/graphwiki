import { Meta, Title } from "@solidjs/meta";
import { createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { Skeleton } from "../../ui-modern/components/ui/card.tsx";
import { useAuth } from "../../ui-shared/auth-context.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import { useClassicPage } from "../lib/classic-page-context.tsx";

export default function ClassicFederationPage(props: { initialData?: any }) {
  const { user } = useAuth();
  const { config, isDemoAdmin } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra } = useClassicPage();

  const [data, setData] = createSignal<any>(null);
  const [resolvePrefix, setResolvePrefix] = createSignal("antora");
  const [resolveTarget, setResolveTarget] = createSignal("Main_Page");
  const [resolveResult, setResolveResult] = createSignal<any>(null);

  const canManage = () => user()?.role === "admin" || isDemoAdmin();
  const effectiveData = () => data() ?? props.initialData ?? null;

  onSettled(() => {
    setCurrentSlug(undefined);
    setRightRailExtra(null);
    setToc([
      { id: "partners", text: "Official Partner Wikis", level: 2 },
      { id: "community", text: "Related Community Wikis", level: 2 },
      { id: "lookup", text: "Cross-Wiki Link Lookup", level: 2 },
    ]);
    if (!effectiveData()) {
      void (async () => {
        const res = await fetch("/api/v1/federation/peers");
        if (res.ok) setData(await res.json());
      })();
    }
  });

  onCleanup(() => {
    setToc([]);
  });

  const runResolve = async (e: Event) => {
    e.preventDefault();
    const res = await fetch(
      `/api/v1/federation/resolve?prefix=${encodeURIComponent(resolvePrefix())}&target=${encodeURIComponent(resolveTarget())}`
    );
    setResolveResult(await res.json());
  };

  const loaded = () => effectiveData() !== null;
  const peers = () => effectiveData()?.peers || [];
  const subscriptions = () => effectiveData()?.subscriptions || [];

  return (
    <article class="mw-body">
      <Title>Connected Wikis — {config().siteName}</Title>
      <Meta name="description" content={`Directory of connected partner and community wikis linked from ${config().siteName}.`} />

      <div class="vector-page-titlebar">
        <h1 class="firstHeading">Connected Wikis</h1>
        <div class="vector-page-titlebar-meta">
          <span class="hybrid-badge hybrid-badge-neutral">Directory</span>
          <Show when={canManage()}>
            <a href="/admin?tab=inbox" class="hybrid-btn" style={{ "text-decoration": "none" }}>
              Manage in Admin
            </a>
          </Show>
        </div>
      </div>

      <div class="mw-sitesub">From {config().siteName}</div>

      <div class="mw-parser-output">
        <p>
          {config().siteName} connects to independent partner and community wikis so articles can link directly to
          related reference pages. Links marked with <code>↗</code> stay valid even when remote articles are renamed.
        </p>

        <h2 id="partners">Official Partner Wikis ({loaded() ? peers().length : "…"})</h2>
        <table class="wikitable">
          <thead>
            <tr>
              <th>Prefix</th>
              <th>Wiki</th>
              <th>Base URL</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <Show
              when={loaded()}
              fallback={
                <tr>
                  <td colspan={4}><Skeleton class="h-5 w-full" /></td>
                </tr>
              }
            >
              <Show
                when={peers().length > 0}
                fallback={
                  <tr>
                    <td colspan={4}>No official partner wikis are listed yet.</td>
                  </tr>
                }
              >
                <For each={peers()}>
                  {(p: any) => (
                    <tr>
                      <td><code>{p.prefix}:</code></td>
                      <td><strong>{p.display_name}</strong></td>
                      <td><a href={p.base_url} target="_blank" rel="noopener noreferrer">{p.base_url}</a></td>
                      <td><span class="hybrid-badge hybrid-badge-live">Partner</span></td>
                    </tr>
                  )}
                </For>
              </Show>
            </Show>
          </tbody>
        </table>

        <h2 id="community">Related Community Wikis ({loaded() ? subscriptions().length : "…"})</h2>
        <table class="wikitable">
          <thead>
            <tr>
              <th>Prefix</th>
              <th>Wiki</th>
              <th>Indexed Topics</th>
              <th>URL</th>
            </tr>
          </thead>
          <tbody>
            <Show
              when={loaded()}
              fallback={
                <tr>
                  <td colspan={4}><Skeleton class="h-5 w-full" /></td>
                </tr>
              }
            >
              <Show
                when={subscriptions().length > 0}
                fallback={
                  <tr>
                    <td colspan={4}>No related community wikis are followed yet.</td>
                  </tr>
                }
              >
                <For each={subscriptions()}>
                  {(s: any) => (
                    <tr>
                      <td><code>{s.prefix}:</code></td>
                      <td><strong>{s.display_name}</strong></td>
                      <td>{s.entry_count}</td>
                      <td><a href={s.base_url} target="_blank" rel="noopener noreferrer">{s.base_url}</a></td>
                    </tr>
                  )}
                </For>
              </Show>
            </Show>
          </tbody>
        </table>

        <h2 id="lookup">Cross-Wiki Link Lookup</h2>
        <div class="mw-card">
          <form onSubmit={runResolve} style={{ display: "flex", gap: "0.5rem", "flex-wrap": "wrap" }}>
            <input
              class="mw-input"
              required
              value={resolvePrefix()}
              onInput={(e) => setResolvePrefix(e.currentTarget.value)}
              placeholder="prefix (e.g. antora)"
            />
            <input
              class="mw-input"
              style={{ flex: "1 1 14rem" }}
              required
              value={resolveTarget()}
              onInput={(e) => setResolveTarget(e.currentTarget.value)}
              placeholder="Topic name or article ID"
            />
            <button type="submit" class="hybrid-btn hybrid-btn-primary">Look up link</button>
          </form>
          <Show when={resolveResult()}>
            {(r) => (
              <div style={{ "margin-top": "0.65rem", "font-size": "0.85rem" }}>
                <Show
                  when={r().found && r().remoteUrl}
                  fallback={<span style={{ color: "var(--color-subtle)" }}>No matching article found for that prefix and target.</span>}
                >
                  <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "0.5rem", "flex-wrap": "wrap" }}>
                    <span>
                      <strong>{r().remoteTitle || r().slug}</strong>
                      <Show when={r().drifted}>
                        <span style={{ "margin-left": "0.4rem", color: "var(--color-warning)" }}>(renamed — redirected cleanly)</span>
                      </Show>
                    </span>
                    <a href={r().remoteUrl} target="_blank" rel="noopener noreferrer">Open article &rarr;</a>
                  </div>
                </Show>
              </div>
            )}
          </Show>
        </div>
      </div>
    </article>
  );
}
