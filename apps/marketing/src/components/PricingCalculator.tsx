import { createSignal, For, Show } from "solid-js";
import { Badge, Button, Card, ShieldCheckIcon } from "@dev-centr/graphwiki/ui-modern";

function model1Monthly(people: number): number {
  if (people <= 30) return 0;
  return Math.round(15 + 16 * Math.pow(people - 30, 0.58));
}

function model2Monthly(people: number, instances: number, articles: number): number {
  if (people <= 30) return 0;
  const extraK = Math.max(0, articles - 1000) / 1000;
  return instances * 49 + Math.round(12 * Math.pow(extraK, 0.62));
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

const ORG_PRESETS = [
  { label: "15 (Free)", value: 15 },
  { label: "30 (Free)", value: 30 },
  { label: "31", value: 31 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
  { label: "250", value: 250 },
  { label: "1,000", value: 1000 },
];

const MILESTONE_PEOPLE = [30, 31, 50, 100, 250, 500, 1000];

export function PricingCalculator() {
  const [billing, setBilling] = createSignal<"monthly" | "annual">("monthly");
  const [people, setPeople] = createSignal(31);
  const [instances, setInstances] = createSignal(1);
  const [articles, setArticles] = createSignal(2500);

  const isFree = () => people() <= 30;
  const m1Monthly = () => model1Monthly(people());
  const m2Monthly = () => model2Monthly(people(), instances(), articles());

  const displayPrice = (monthly: number) =>
    billing() === "annual" ? monthly * 10 : monthly;
  const unitLabel = () => (billing() === "annual" ? "/yr" : "/mo");

  const recommended = () => {
    if (isFree()) return "free";
    return m1Monthly() <= m2Monthly() ? "model1" : "model2";
  };

  const clampPeople = (val: number) => {
    if (!Number.isFinite(val)) return 31;
    return Math.max(1, Math.min(2000, Math.round(val)));
  };

  const clampInstances = (val: number) => {
    if (!Number.isFinite(val)) return 1;
    return Math.max(1, Math.min(20, Math.round(val)));
  };

  const clampArticles = (val: number) => {
    if (!Number.isFinite(val)) return 1000;
    return Math.max(500, Math.min(250000, Math.round(val)));
  };

  return (
    <div class="mswiki-container py-10 sm:py-14 space-y-8">
      {/* Header */}
      <div class="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div class="max-w-3xl space-y-2">
          <div class="eyebrow inline-flex items-center gap-1.5">
            <ShieldCheckIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
            Licensing &amp; Pricing
          </div>
          <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">
            Free up to 30 people. Smooth graduated formulas after.
          </h1>
          <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
            No per-seat taxes and no painful cliff when your team grows from 30 to 31 people. Pick whichever
            transparent commercial formula costs your organization less — unlimited readers, editors, and SSO users
            included on every plan.
          </p>
        </div>

        {/* Billing cadence toggle */}
        <div
          class="inline-flex shrink-0 items-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1"
          role="group"
          aria-label="Billing cadence"
        >
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            class={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-xs font-medium transition-colors ${
              billing() === "monthly"
                ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-sm"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling("annual")}
            class={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 text-xs font-medium transition-colors ${
              billing() === "annual"
                ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-sm"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            Annual · 2 mo free
          </button>
        </div>
      </div>

      {/* Free Tier Banner */}
      <Card class="p-6 border-[var(--accent-verified)]/35 bg-[var(--accent-verified-soft)]/35">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="space-y-1.5 max-w-2xl">
            <div class="flex flex-wrap items-center gap-2">
              <Badge variant="verified">Free Forever</Badge>
              <span class="text-xs font-medium text-[var(--ink-secondary)]">Individuals &amp; orgs up to 30 people</span>
            </div>
            <h2 class="text-xl font-bold tracking-tight">
              $0 — the complete GraphWiki engine
            </h2>
            <p class="text-sm text-[var(--ink-secondary)]">
              Includes both Modern Fluent and Classic Vector 2022 web interfaces, Federation v1.1, all 9 backup
              providers, all 3 database adapters (D1, Turso/libSQL, Node 24 SQLite), and self-hosting with zero
              feature locks.
            </p>
          </div>
          <div class="text-left sm:text-right shrink-0">
            <div class="text-3xl font-bold tracking-tight text-[var(--ink-primary)]">$0</div>
            <div class="text-xs text-[var(--ink-muted)]">1–30 people · no card required</div>
          </div>
        </div>
      </Card>

      {/* Interactive Calculator Controls */}
      <Card class="p-6 space-y-6">
        <div class="space-y-1">
          <div class="eyebrow">Interactive Formula Estimator</div>
          <h2 class="text-lg font-bold tracking-tight">Estimate both models side by side</h2>
        </div>

        <div class="grid gap-6 lg:grid-cols-12">
          {/* Org size */}
          <div class="lg:col-span-6 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <label for="gw-people-input" class="text-sm font-medium text-[var(--ink-primary)]">
                Organization size (people)
              </label>
              <input
                id="gw-people-input"
                type="number"
                min="1"
                max="2000"
                value={people()}
                onInput={(e) => setPeople(clampPeople(Number(e.currentTarget.value)))}
                class="w-24 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1 text-right text-sm font-mono text-[var(--ink-primary)]"
              />
            </div>
            <input
              type="range"
              min="1"
              max="2000"
              value={people()}
              onInput={(e) => setPeople(clampPeople(Number(e.currentTarget.value)))}
              aria-label="Organization size slider"
              class="w-full accent-[var(--accent-primary)] cursor-pointer"
            />
            <div class="flex flex-wrap gap-1.5">
              <For each={ORG_PRESETS}>
                {(preset) => (
                  <button
                    type="button"
                    onClick={() => setPeople(preset.value)}
                    class={`cursor-pointer rounded-[var(--radius-pill)] border px-2.5 py-1 text-xs font-medium transition-colors ${
                      people() === preset.value
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                )}
              </For>
            </div>
          </div>

          {/* Model 2 sliders */}
          <div class="lg:col-span-6 grid gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label for="gw-instances-input" class="text-sm font-medium text-[var(--ink-primary)]">
                  Production instances
                </label>
                <input
                  id="gw-instances-input"
                  type="number"
                  min="1"
                  max="20"
                  value={instances()}
                  onInput={(e) => setInstances(clampInstances(Number(e.currentTarget.value)))}
                  class="w-16 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2 py-1 text-right text-sm font-mono text-[var(--ink-primary)]"
                />
              </div>
              <input
                type="range"
                min="1"
                max="20"
                value={instances()}
                onInput={(e) => setInstances(clampInstances(Number(e.currentTarget.value)))}
                aria-label="Production instances slider"
                class="w-full accent-[var(--accent-primary)] cursor-pointer"
              />
              <p class="text-[0.72rem] text-[var(--ink-muted)]">Used by Model 2 only (staging/dev free).</p>
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label for="gw-articles-input" class="text-sm font-medium text-[var(--ink-primary)]">
                  Active articles
                </label>
                <input
                  id="gw-articles-input"
                  type="number"
                  min="500"
                  max="250000"
                  step="500"
                  value={articles()}
                  onInput={(e) => setArticles(clampArticles(Number(e.currentTarget.value)))}
                  class="w-24 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2 py-1 text-right text-sm font-mono text-[var(--ink-primary)]"
                />
              </div>
              <input
                type="range"
                min="500"
                max="250000"
                step="500"
                value={articles()}
                onInput={(e) => setArticles(clampArticles(Number(e.currentTarget.value)))}
                aria-label="Active articles slider"
                class="w-full accent-[var(--accent-primary)] cursor-pointer"
              />
              <p class="text-[0.72rem] text-[var(--ink-muted)]">First 1,000 articles included on Model 2.</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Two Models Side by Side */}
      <div class="grid gap-6 md:grid-cols-2">
        {/* Model 1 */}
        <Card
          class={`p-6 flex flex-col justify-between gap-5 ${
            recommended() === "model1" ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/30" : ""
          }`}
        >
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">Model 1 · Org-Scale</Badge>
              <Show when={recommended() === "model1"}>
                <Badge variant="verified">Lowest for your inputs</Badge>
              </Show>
              <Show when={isFree()}>
                <Badge variant="verified">Covered by Free Tier</Badge>
              </Show>
            </div>
            <h2 class="text-xl font-bold tracking-tight">Graduated Org-Scale License</h2>
            <p class="text-sm text-[var(--ink-secondary)]">
              One sublinear flat fee for your entire organization — never per seat. Run unlimited production wikis,
              articles, readers, editors, and SSO users.
            </p>
            <div class="pt-1 flex items-baseline gap-1.5">
              <span class="text-4xl font-bold tracking-tight text-[var(--ink-primary)]">
                {formatUsd(displayPrice(m1Monthly()))}
              </span>
              <span class="text-sm text-[var(--ink-muted)]">{unitLabel()} total</span>
            </div>
            <Show when={!isFree() && billing() === "annual"}>
              <p class="text-xs text-[var(--ink-muted)]">
                Equivalent to {formatUsd(Math.round((m1Monthly() * 10) / 12))}/mo billed annually (saves{" "}
                {formatUsd(m1Monthly() * 2)}/yr).
              </p>
            </Show>
            <div class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2.5">
              <div class="text-[0.68rem] uppercase tracking-wider text-[var(--ink-muted)] font-mono">Formula</div>
              <code class="text-xs text-[var(--ink-primary)]">
                n &lt;= 30 ? $0 : round(15 + 16 * (n - 30)^0.58) / mo
              </code>
            </div>
          </div>
          <a href="mailto:enterprise@graphwiki.dev?subject=GraphWiki%20Model%201%20(Org-Scale)%20License" class="no-underline">
            <Button variant={recommended() === "model1" ? "default" : "outline"} class="w-full">
              {isFree() ? "Start Free (<= 30 people)" : "Request Model 1 Quote"}
            </Button>
          </a>
        </Card>

        {/* Model 2 */}
        <Card
          class={`p-6 flex flex-col justify-between gap-5 ${
            recommended() === "model2" ? "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/30" : ""
          }`}
        >
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="outline">Model 2 · Volume</Badge>
              <Show when={recommended() === "model2"}>
                <Badge variant="verified">Lowest for your inputs</Badge>
              </Show>
              <Show when={isFree()}>
                <Badge variant="verified">Covered by Free Tier</Badge>
              </Show>
            </div>
            <h2 class="text-xl font-bold tracking-tight">Instance &amp; Knowledge-Volume License</h2>
            <p class="text-sm text-[var(--ink-secondary)]">
              Built for larger companies where one department runs a wiki and prefers zero headcount audits. Priced by
              production instances and active article volume — unlimited seats.
            </p>
            <div class="pt-1 flex items-baseline gap-1.5">
              <span class="text-4xl font-bold tracking-tight text-[var(--ink-primary)]">
                {formatUsd(displayPrice(m2Monthly()))}
              </span>
              <span class="text-sm text-[var(--ink-muted)]">{unitLabel()} total</span>
            </div>
            <Show when={!isFree() && billing() === "annual"}>
              <p class="text-xs text-[var(--ink-muted)]">
                Equivalent to {formatUsd(Math.round((m2Monthly() * 10) / 12))}/mo billed annually (saves{" "}
                {formatUsd(m2Monthly() * 2)}/yr).
              </p>
            </Show>
            <div class="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2.5">
              <div class="text-[0.68rem] uppercase tracking-wider text-[var(--ink-muted)] font-mono">Formula</div>
              <code class="text-xs text-[var(--ink-primary)]">
                instances * $49 + round(12 * (max(0, articles - 1000) / 1000)^0.62) / mo
              </code>
            </div>
          </div>
          <a href="mailto:enterprise@graphwiki.dev?subject=GraphWiki%20Model%202%20(Volume)%20License" class="no-underline">
            <Button variant={recommended() === "model2" ? "default" : "outline"} class="w-full">
              {isFree() ? "Start Free (<= 30 people)" : "Request Model 2 Quote"}
            </Button>
          </a>
        </Card>
      </div>

      {/* Smooth Curve Sample Table */}
      <Card class="p-6 space-y-4">
        <div class="space-y-1">
          <div class="eyebrow">No Pricing Cliff</div>
          <h2 class="text-lg font-bold tracking-tight">Model 1 Org-Scale milestones</h2>
          <p class="text-xs text-[var(--ink-secondary)]">
            Growing from 30 to 31 people starts gently at $31/mo for the entire org — never a sudden jump to enterprise
            contracts.
          </p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm border-collapse">
            <thead>
              <tr class="border-b border-[var(--border-strong)] text-xs font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                <th class="py-2 pr-4">People</th>
                <th class="py-2 pr-4">Monthly total</th>
                <th class="py-2 pr-4">Annual total (2 mo free)</th>
                <th class="py-2">Effective per person/mo</th>
              </tr>
            </thead>
            <tbody>
              <For each={MILESTONE_PEOPLE}>
                {(n) => {
                  const mo = model1Monthly(n);
                  const yr = mo * 10;
                  const eff = mo === 0 ? "$0.00" : `$${(mo / n).toFixed(2)}`;
                  return (
                    <tr
                      class={`border-b border-[var(--border-subtle)] last:border-b-0 ${
                        people() === n ? "bg-[var(--accent-primary-soft)]/50 font-medium" : ""
                      }`}
                    >
                      <td class="py-2.5 pr-4 font-mono">{n.toLocaleString("en-US")}</td>
                      <td class="py-2.5 pr-4 font-mono">{formatUsd(mo)}/mo</td>
                      <td class="py-2.5 pr-4 font-mono">{formatUsd(yr)}/yr</td>
                      <td class="py-2.5 font-mono text-[var(--ink-secondary)]">{eff}</td>
                    </tr>
                  );
                }}
              </For>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Enterprise Support & Compliance Add-on */}
      <Card class="p-6 sm:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between border-[var(--border-strong)]">
        <div class="max-w-2xl space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <Badge variant="default">Enterprise Add-On</Badge>
            <Badge variant="outline">Optional</Badge>
          </div>
          <h2 class="text-2xl font-bold tracking-tight">Support, compliance &amp; SSO onboarding</h2>
          <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Need custom SLAs, SAML/OIDC and <strong>userdata.cloud</strong> enterprise identity onboarding, DPA and
            security questionnaire reviews, or a direct engineering Slack/email channel? Add an enterprise support
            agreement onto either pricing model.
          </p>
        </div>
        <div class="flex flex-wrap gap-2 shrink-0">
          <a href="mailto:enterprise@graphwiki.dev?subject=GraphWiki%20Enterprise%20Inquiry" class="no-underline">
            <Button size="lg">Contact enterprise@graphwiki.dev</Button>
          </a>
        </div>
      </Card>
    </div>
  );
}
