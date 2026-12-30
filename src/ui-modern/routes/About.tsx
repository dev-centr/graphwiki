import { Meta, Title } from "@solidjs/meta";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card } from "../components/ui/card.tsx";
import { FocusIcon, GlobeIcon, LayersIcon, ShieldCheckIcon, TerminalIcon } from "../components/ui/icons.tsx";
import { useSiteConfig } from "../lib/site-config-context.tsx";

export default function AboutPage() {
  const { config } = useSiteConfig();

  return (
    <div class="mswiki-container py-10 sm:py-14 space-y-10">
      <Title>How {config().siteName} Works</Title>
      <Meta name="description" content={`Architecture overview for ${config().siteName}, powered by GraphWiki.`} />

      <div class="max-w-3xl space-y-3 border-b border-[var(--border-subtle)] pb-8">
        <div class="flex flex-wrap items-center gap-2">
          <ShowEyebrow text={config().eyebrowText} />
          <Badge variant="default">Architecture</Badge>
        </div>
        <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">How {config().siteName} works</h1>
        <p class="text-base leading-relaxed text-[var(--ink-secondary)]">
          Canonical entities, switchable tree slices, version-scoped claim provenance, and rename-safe federation — all
          running on the brand-neutral GraphWiki engine.
        </p>
      </div>

      <section id="slices" class="scroll-mt-20">
        <Card class="p-6 sm:p-8 space-y-4">
          <div class="eyebrow inline-flex items-center gap-1.5">
            <LayersIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Projection Rules
          </div>
          <h2 class="text-2xl font-bold tracking-tight">Multi-slice hierarchy projections</h2>
          <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Store each entity once, then project it into focused tree views — Abstraction, Implementation, Cloud &amp;
            Interop, and Reference Sources — without duplicating articles. Contextual edges such as{" "}
            <code>depends_on</code> stay quiet until you focus a node in the Graph Explorer.
          </p>
          <a href="/explore" class="no-underline inline-block pt-1">
            <Button variant="outline" size="sm">
              <FocusIcon class="h-3.5 w-3.5" /> Open Graph Explorer
            </Button>
          </a>
        </Card>
      </section>

      <section id="provenance" class="scroll-mt-20">
        <Card class="p-6 sm:p-8 space-y-4">
          <div class="eyebrow inline-flex items-center gap-1.5">
            <ShieldCheckIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
            Verification &amp; Scope
          </div>
          <h2 class="text-2xl font-bold tracking-tight">Version-scoped claim provenance</h2>
          <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Attach observations directly to entities with explicit version/build scope, author verification tier, and
            optional reproducible check commands.
          </p>
        </Card>
      </section>

      <section id="federation" class="scroll-mt-20">
        <Card class="p-6 sm:p-8 space-y-4">
          <div class="eyebrow inline-flex items-center gap-1.5">
            <GlobeIcon class="h-3.5 w-3.5 text-[var(--accent-verified)]" />
            Wiki Federation Protocol v1.1
          </div>
          <h2 class="text-2xl font-bold tracking-tight">Permissionless UUID maps &amp; scoped partnerships</h2>
          <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Subscribe one-way to another wiki&apos;s public UUID map (with ETag/304 caching and rename-safe{" "}
            <code>[[peer@uuid]]</code> links), or pair with explicit admin approval for mutual trust scopes.
          </p>
          <a href="/federation" class="no-underline inline-block pt-1">
            <Button variant="verified" size="sm">Explore Federation</Button>
          </a>
        </Card>
      </section>

      <section id="admin" class="scroll-mt-20">
        <Card class="p-6 sm:p-8 space-y-4">
          <div class="eyebrow inline-flex items-center gap-1.5">
            <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Owner Console &amp; Config Digests
          </div>
          <h2 class="text-2xl font-bold tracking-tight">Admin tooling stays out of the reader&apos;s way</h2>
          <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            Branding, UI skin switching, setup checklists, seeding tools, and version-signed Config Digest import/export
            all live inside the dedicated Admin Panel.
          </p>
          <a href="/admin" class="no-underline inline-block pt-1">
            <Button variant="secondary" size="sm">Open Admin Panel</Button>
          </a>
        </Card>
      </section>
    </div>
  );
}

function ShowEyebrow(props: { text: string }) {
  return props.text ? <Badge variant="outline">{props.text}</Badge> : null;
}
