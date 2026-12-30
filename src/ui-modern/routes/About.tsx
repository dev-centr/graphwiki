import { Meta, Title } from "@solidjs/meta";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card } from "../components/ui/card.tsx";
import { EditIcon, FocusIcon, GlobeIcon, LayersIcon, SearchIcon, ShieldCheckIcon } from "../components/ui/icons.tsx";
import { useSiteConfig } from "../lib/site-config-context.tsx";

export default function AboutPage() {
  const { config } = useSiteConfig();

  return (
    <div class="mswiki-container py-10 sm:py-14 space-y-10">
      <Title>How it works — {config().siteName}</Title>
      <Meta
        name="description"
        content={`How ${config().siteName} works: searching, browsing views, reading version notes, and following links.`}
      />

      <div class="max-w-3xl space-y-3 border-b border-[var(--border-subtle)] pb-8">
        <div class="flex flex-wrap items-center gap-2">
          {config().eyebrowText ? <Badge variant="outline">{config().eyebrowText}</Badge> : null}
          <Badge variant="default">Guide</Badge>
        </div>
        <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h1>
        <p class="text-base leading-relaxed text-[var(--ink-secondary)]">
          Everything here is organized as connected topics rather than dead-end folders. Search for what you need,
          switch views to see how concepts fit together, check version notes, and follow links across related wikis.
        </p>
        <div class="flex flex-wrap gap-2 pt-2 text-xs">
          <a href="#search" class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] no-underline">
            Searching
          </a>
          <a href="#slices" class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] no-underline">
            Switching Views
          </a>
          <a href="#provenance" class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] no-underline">
            Version Notes
          </a>
          <a href="#federation" class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] no-underline">
            Cross-Wiki Links
          </a>
          <a href="#editing" class="rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-[var(--ink-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] no-underline">
            Editing
          </a>
        </div>
      </div>

      <section id="search" class="scroll-mt-20">
        <Card class="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-7 p-6 sm:p-8">
          <div class="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-[var(--border-subtle)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            <SearchIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </div>
          <div class="min-w-0 flex-1 space-y-3">
            <div class="eyebrow">Find Anything Fast</div>
            <h2 class="text-2xl font-bold tracking-tight">Search &amp; jump straight in</h2>
            <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Use the homepage search bar or press <kbd class="rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-xs">Ctrl K</kbd>{" "}
              from any page to open quick search. Results match article titles, summaries, categories, and body text so you
              can jump right to the exact entry you want.
            </p>
          </div>
        </Card>
      </section>

      <section id="slices" class="scroll-mt-20">
        <Card class="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-7 p-6 sm:p-8">
          <div class="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-[var(--border-subtle)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            <LayersIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </div>
          <div class="min-w-0 flex-1 space-y-4">
            <div class="eyebrow">Views &amp; Connections</div>
            <h2 class="text-2xl font-bold tracking-tight">Switch views without duplicating pages</h2>
            <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Every topic lives in one place, but you can browse the wiki from different angles depending on what you are
              trying to understand:
            </p>
            <ul class="list-disc pl-5 space-y-2 text-sm text-[var(--ink-secondary)] max-w-3xl">
              <li>
                <strong class="text-[var(--ink-primary)]">Big Picture:</strong> Start with high-level ideas and see
                what concrete tools or protocols implement them.
              </li>
              <li>
                <strong class="text-[var(--ink-primary)]">Under the Hood:</strong> Browse directly by concrete
                subsystems, components, and building blocks.
              </li>
              <li>
                <strong class="text-[var(--ink-primary)]">Cloud &amp; Integrations:</strong> Follow how services, gateways, and
                external integrations fit together.
              </li>
              <li>
                <strong class="text-[var(--ink-primary)]">Reference Sources:</strong> Trace articles back to primary
                papers, specifications, and source indexes.
              </li>
            </ul>
            <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              When you open an article, the <strong>Connected Articles</strong> panel on the right shows everything
              related to that topic so you can jump to linked entries in one click.
            </p>
            <a href="/explore" class="no-underline inline-block pt-1">
              <Button variant="outline" size="sm">
                <FocusIcon class="h-3.5 w-3.5" /> Open Article Explorer
              </Button>
            </a>
          </div>
        </Card>
      </section>

      <section id="provenance" class="scroll-mt-20">
        <Card class="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-7 p-6 sm:p-8">
          <div class="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-[var(--border-subtle)] bg-[var(--accent-verified-soft)] text-[var(--accent-verified)]">
            <ShieldCheckIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </div>
          <div class="min-w-0 flex-1 space-y-3">
            <div class="eyebrow">Trust &amp; Applicability</div>
            <h2 class="text-2xl font-bold tracking-tight">Read version notes &amp; verification badges</h2>
            <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Technical details change over time. At the bottom of articles you will see short notes tagged with the
              exact version or environment where something was observed — plus badges showing whether a note is{" "}
              <Badge variant="verified">verified</Badge>, <Badge variant="outline">observed</Badge>, or{" "}
              <Badge variant="undocumented">undocumented</Badge>.
            </p>
          </div>
        </Card>
      </section>

      <section id="federation" class="scroll-mt-20">
        <Card class="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-7 p-6 sm:p-8">
          <div class="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-[var(--border-subtle)] bg-[var(--accent-verified-soft)] text-[var(--accent-verified)]">
            <GlobeIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </div>
          <div class="min-w-0 flex-1 space-y-4">
            <div class="eyebrow">Connected Wikis</div>
            <h2 class="text-2xl font-bold tracking-tight">Follow cross-wiki links</h2>
            <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Links marked with <code>↗</code> take you directly to a matching topic on a connected partner or community
              wiki. Even if an article gets renamed on the other site, cross-wiki links continue pointing to the right
              page.
            </p>
            <a href="/federation" class="no-underline inline-block pt-1">
              <Button variant="verified" size="sm">Browse Connected Wikis</Button>
            </a>
          </div>
        </Card>
      </section>

      <section id="editing" class="scroll-mt-20">
        <Card class="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-7 p-6 sm:p-8">
          <div class="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-[var(--border-subtle)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            <EditIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </div>
          <div class="min-w-0 flex-1 space-y-3">
            <div class="eyebrow">Contribute</div>
            <h2 class="text-2xl font-bold tracking-tight">Edit articles &amp; track history</h2>
            <p class="max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
              Sign in with an account to edit any article using simple Markdown, add a short summary of what you changed,
              or record a new version note. Every change appears in the article&apos;s <strong>History</strong> tab so
              readers can see how entries evolve over time.
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
