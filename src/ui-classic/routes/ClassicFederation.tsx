import { Meta, Title } from "@solidjs/meta";
import { createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { Skeleton } from "../../ui-modern/components/ui/card.tsx";
import {
  ShieldCheckIcon,
  SubInboundArrowBlock,
  SubMutualArrowBlock,
  SubOutboundArrowBlock,
} from "../../ui-modern/components/ui/icons.tsx";
import { useAuth } from "../../ui-shared/auth-context.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import { useClassicPage } from "../lib/classic-page-context.tsx";

export default function ClassicFederationPage(props: { initialData?: any }) {
  const { user } = useAuth();
  const { config, isDemoAdmin } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra } = useClassicPage();

  const [data, setData] = createSignal<any>(null);

  const canManage = () => user()?.role === "admin" || isDemoAdmin();
  const effectiveData = () => data() ?? props.initialData ?? null;

  onSettled(() => {
    setCurrentSlug(undefined);
    setRightRailExtra(null);
    setToc([
      { id: "partners", text: "Official Partner Wikis", level: 2 },
      { id: "friends", text: "Friend Wikis", level: 2 },
      { id: "subscribed-to", text: "Subscribed To", level: 2 },
      { id: "subscribers", text: "Subscribers", level: 2 },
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

  const loaded = () => effectiveData() !== null;
  const peers = () => effectiveData()?.peers || [];
  const friends = () => effectiveData()?.friends || [];
  const subscribedTo = () => effectiveData()?.subscribedTo || [];
  const subscribers = () => effectiveData()?.subscribers || [];

  return (
    <article class="mw-body">
      <Title>Connected Wikis — {config().siteName}</Title>
      <Meta
        name="description"
        content={`Directory of official partner wikis, mutual friend wikis, outbound subscriptions, and inbound subscribers connected to ${config().siteName}.`}
      />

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
          {config().siteName} connects to independent wikis in two directions. When we subscribe to another wiki, we
          notify it so we appear under its <strong>Subscribers</strong>. When two wikis subscribe to each other, they
          become mutual <strong>Friend Wikis</strong>—distinct from formally verified{" "}
          <strong>Official Partner Wikis</strong>.
        </p>

        <div
          class="mw-card"
          style={{
            display: "flex",
            "flex-wrap": "wrap",
            gap: "0.75rem 1.25rem",
            "align-items": "center",
            "font-size": "0.85rem",
            "margin-bottom": "1rem",
          }}
        >
          <strong>Direction key:</strong>
          <span style={{ display: "inline-flex", "align-items": "center", gap: "0.4rem" }}>
            <SubOutboundArrowBlock class="h-3.5 w-7 text-[#0078D4]" />
            <strong>Subscribed To</strong> (we follow)
          </span>
          <span style={{ display: "inline-flex", "align-items": "center", gap: "0.4rem" }}>
            <SubInboundArrowBlock class="h-3.5 w-7 text-[#107C10]" />
            <strong>Subscribers</strong> (follow us)
          </span>
          <span style={{ display: "inline-flex", "align-items": "center", gap: "0.4rem" }}>
            <SubMutualArrowBlock class="h-3.5 w-7" />
            <strong>Friend Wikis</strong> (mutual)
          </span>
          <span style={{ display: "inline-flex", "align-items": "center", gap: "0.4rem" }}>
            <ShieldCheckIcon class="h-4 w-4 text-[#0078D4]" />
            <strong>Official Partners</strong> (verified)
          </span>
        </div>

        <h2 id="partners" style={{ display: "flex", "align-items": "center", gap: "0.5rem" }}>
          <ShieldCheckIcon class="h-4 w-4 text-[#0078D4]" />
          <span>Official Partner Wikis ({loaded() ? peers().length : "…"})</span>
        </h2>
        <p style={{ "font-size": "0.88rem", color: "var(--color-subtle)" }}>
          Approval-gated partnerships with mutual co-branding and trust scopes.
        </p>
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
            <Show when={loaded()} fallback={<tr><td colspan={4}><Skeleton class="h-5 w-full" /></td></tr>}>
              <Show when={peers().length > 0} fallback={<tr><td colspan={4}>No official partner wikis are listed yet.</td></tr>}>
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

        <h2 id="friends" style={{ display: "flex", "align-items": "center", gap: "0.5rem" }}>
          <SubMutualArrowBlock class="h-4 w-8" />
          <span>Friend Wikis ({loaded() ? friends().length : "…"})</span>
        </h2>
        <p style={{ "font-size": "0.88rem", color: "var(--color-subtle)" }}>
          Wikis that subscribe to us and that we subscribe to in return — mutual community friends, distinct from Official Partners.
        </p>
        <table class="wikitable">
          <thead>
            <tr>
              <th>Direction</th>
              <th>Prefix</th>
              <th>Wiki</th>
              <th>Indexed Topics</th>
              <th>URL</th>
            </tr>
          </thead>
          <tbody>
            <Show when={loaded()} fallback={<tr><td colspan={5}><Skeleton class="h-5 w-full" /></td></tr>}>
              <Show when={friends().length > 0} fallback={<tr><td colspan={5}>No mutual friend wikis yet.</td></tr>}>
                <For each={friends()}>
                  {(f: any) => (
                    <tr>
                      <td><SubMutualArrowBlock class="h-3.5 w-7" /></td>
                      <td><code>{f.prefix}:</code></td>
                      <td><strong>{f.display_name}</strong></td>
                      <td>{f.entry_count}</td>
                      <td><a href={f.base_url} target="_blank" rel="noopener noreferrer">{f.base_url}</a></td>
                    </tr>
                  )}
                </For>
              </Show>
            </Show>
          </tbody>
        </table>

        <h2 id="subscribed-to" style={{ display: "flex", "align-items": "center", gap: "0.5rem" }}>
          <SubOutboundArrowBlock class="h-4 w-8 text-[#0078D4]" />
          <span>Subscribed To ({loaded() ? subscribedTo().length : "…"})</span>
        </h2>
        <p style={{ "font-size": "0.88rem", color: "var(--color-subtle)" }}>
          Wikis we follow one-way so articles here can link to them with <code>prefix:Topic_Name</code>.
        </p>
        <table class="wikitable">
          <thead>
            <tr>
              <th>Direction</th>
              <th>Prefix</th>
              <th>Wiki</th>
              <th>Indexed Topics</th>
              <th>URL</th>
            </tr>
          </thead>
          <tbody>
            <Show when={loaded()} fallback={<tr><td colspan={5}><Skeleton class="h-5 w-full" /></td></tr>}>
              <Show when={subscribedTo().length > 0} fallback={<tr><td colspan={5}>We aren&apos;t following any one-way wikis right now.</td></tr>}>
                <For each={subscribedTo()}>
                  {(s: any) => (
                    <tr>
                      <td><SubOutboundArrowBlock class="h-3.5 w-7 text-[#0078D4]" /></td>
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

        <h2 id="subscribers" style={{ display: "flex", "align-items": "center", gap: "0.5rem" }}>
          <SubInboundArrowBlock class="h-4 w-8 text-[#107C10]" />
          <span>Subscribers ({loaded() ? subscribers().length : "…"})</span>
        </h2>
        <p style={{ "font-size": "0.88rem", color: "var(--color-subtle)" }}>
          Independent wikis that notified us they follow our articles and updates.
        </p>
        <table class="wikitable">
          <thead>
            <tr>
              <th>Direction</th>
              <th>Prefix</th>
              <th>Wiki</th>
              <th>URL</th>
            </tr>
          </thead>
          <tbody>
            <Show when={loaded()} fallback={<tr><td colspan={4}><Skeleton class="h-5 w-full" /></td></tr>}>
              <Show when={subscribers().length > 0} fallback={<tr><td colspan={4}>No wikis have notified us that they subscribe to {config().siteName} yet.</td></tr>}>
                <For each={subscribers()}>
                  {(sub: any) => (
                    <tr>
                      <td><SubInboundArrowBlock class="h-3.5 w-7 text-[#107C10]" /></td>
                      <td><code>{sub.prefix ? `${sub.prefix}:` : "—"}</code></td>
                      <td><strong>{sub.display_name}</strong></td>
                      <td><a href={sub.base_url} target="_blank" rel="noopener noreferrer">{sub.base_url}</a></td>
                    </tr>
                  )}
                </For>
              </Show>
            </Show>
          </tbody>
        </table>
      </div>
    </article>
  );
}
