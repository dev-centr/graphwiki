import { Meta, Title } from "@solidjs/meta";
import { onCleanup, onSettled } from "solid-js";
import { EditIcon, FocusIcon, GlobeIcon, LayersIcon, SearchIcon, ShieldCheckIcon } from "../../ui-modern/components/ui/icons.tsx";
import { useSiteConfig } from "../../ui-modern/lib/site-config-context.tsx";
import { useClassicPage } from "../lib/classic-page-context.tsx";

function BigIconTile(props: { tone?: "accent" | "verified"; children: any }) {
  const verified = () => props.tone === "verified";
  return (
    <div
      class="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-[10px] border"
      style={{
        "border-color": "var(--border-color-subtle)",
        "background-color": verified() ? "var(--background-color-success-subtle)" : "var(--background-color-progressive-subtle)",
        color: verified() ? "var(--color-success)" : "var(--color-progressive)",
      }}
    >
      {props.children}
    </div>
  );
}

export default function ClassicAboutPage() {
  const { config } = useSiteConfig();
  const { setToc, setCurrentSlug, setRightRailExtra } = useClassicPage();

  onSettled(() => {
    setCurrentSlug(undefined);
    setRightRailExtra(null);
    setToc([
      { id: "search", text: "Search & jump straight in", level: 2 },
      { id: "slices", text: "Switch views without duplicating", level: 2 },
      { id: "provenance", text: "Read version notes & badges", level: 2 },
      { id: "federation", text: "Follow cross-wiki links", level: 2 },
      { id: "editing", text: "Edit articles & track history", level: 2 },
    ]);
  });

  onCleanup(() => {
    setToc([]);
  });

  return (
    <article class="mw-body">
      <Title>How it works — {config().siteName}</Title>
      <Meta
        name="description"
        content={`How ${config().siteName} works: searching, browsing views, reading version notes, and following cross-wiki links.`}
      />

      <div class="vector-page-titlebar">
        <h1 class="firstHeading">How it works</h1>
        <div class="vector-page-titlebar-meta">
          <span class="hybrid-badge hybrid-badge-neutral">Guide</span>
        </div>
      </div>

      <div class="mw-sitesub">From {config().siteName}</div>

      <div class="mw-parser-output space-y-4" style={{ "margin-top": "0.85rem" }}>
        <p>
          Everything here is organized as connected topics rather than dead-end folders. Search for what you need,
          switch views to see how concepts fit together, check version notes, and follow links across related wikis.
        </p>

        <section id="search" class="mw-card flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6">
          <BigIconTile>
            <SearchIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </BigIconTile>
          <div class="min-w-0 flex-1 space-y-1.5">
            <div style={{ "font-size": "0.72rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)" }}>
              Find Anything Fast
            </div>
            <h2 style={{ margin: "0", border: "0", padding: "0", "font-size": "1.3rem" }}>Search &amp; jump straight in</h2>
            <p style={{ margin: "0" }}>
              Use the top search bar or press <kbd>Ctrl K</kbd> from any page to jump straight to matching articles by
              title, summary, or body text.
            </p>
          </div>
        </section>

        <section id="slices" class="mw-card flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6">
          <BigIconTile>
            <LayersIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </BigIconTile>
          <div class="min-w-0 flex-1 space-y-2">
            <div style={{ "font-size": "0.72rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)" }}>
              Views &amp; Connections
            </div>
            <h2 style={{ margin: "0", border: "0", padding: "0", "font-size": "1.3rem" }}>Switch views without duplicating pages</h2>
            <p style={{ margin: "0" }}>
              Every topic lives in one place, and you can browse from different angles depending on what you want to
              learn: <strong>Big Picture</strong>, <strong>Under the Hood</strong>, <strong>Cloud &amp; Integrations</strong>,
              or <strong>Reference Sources</strong>. Inside any article, the <strong>Connected Articles</strong> section
              on the right shows linked pages in one click.
            </p>
            <div class="pt-1">
              <a href="/explore" class="hybrid-btn" style={{ "text-decoration": "none" }}>
                <FocusIcon class="h-3.5 w-3.5" /> Open Article Explorer
              </a>
            </div>
          </div>
        </section>

        <section id="provenance" class="mw-card flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6">
          <BigIconTile tone="verified">
            <ShieldCheckIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </BigIconTile>
          <div class="min-w-0 flex-1 space-y-1.5">
            <div style={{ "font-size": "0.72rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)" }}>
              Trust &amp; Applicability
            </div>
            <h2 style={{ margin: "0", border: "0", padding: "0", "font-size": "1.3rem" }}>Read version notes &amp; verification badges</h2>
            <p style={{ margin: "0" }}>
              Technical details change over time. At the bottom of articles you will find short notes tagged with the
              version where something was observed — marked{" "}
              <span class="hybrid-badge hybrid-badge-live">verified</span>,{" "}
              <span class="hybrid-badge hybrid-badge-warn">observed</span>, or{" "}
              <span class="hybrid-badge hybrid-badge-neutral">undocumented</span>.
            </p>
          </div>
        </section>

        <section id="federation" class="mw-card flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6">
          <BigIconTile tone="verified">
            <GlobeIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </BigIconTile>
          <div class="min-w-0 flex-1 space-y-2">
            <div style={{ "font-size": "0.72rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)" }}>
              Connected Wikis
            </div>
            <h2 style={{ margin: "0", border: "0", padding: "0", "font-size": "1.3rem" }}>Follow cross-wiki links</h2>
            <p style={{ margin: "0" }}>
              Links marked with <code>↗</code> take you directly to matching articles on connected sister or community
              wikis. Even if a page gets renamed on the other site, cross-wiki links keep pointing to the right page.
            </p>
            <div class="pt-1">
              <a href="/federation" class="hybrid-btn hybrid-btn-primary" style={{ "text-decoration": "none" }}>
                Browse Connected Wikis
              </a>
            </div>
          </div>
        </section>

        <section id="editing" class="mw-card flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6">
          <BigIconTile>
            <EditIcon class="h-9 w-9 sm:h-11 sm:w-11" />
          </BigIconTile>
          <div class="min-w-0 flex-1 space-y-1.5">
            <div style={{ "font-size": "0.72rem", "font-weight": "700", "text-transform": "uppercase", color: "var(--color-subtle)" }}>
              Contribute
            </div>
            <h2 style={{ margin: "0", border: "0", padding: "0", "font-size": "1.3rem" }}>Edit articles &amp; track history</h2>
            <p style={{ margin: "0" }}>
              Sign in with an account to edit any article, add a short summary, or log a new version note. Every revision
              is kept in the <strong>View history</strong> tab so readers can see how pages evolve.
            </p>
          </div>
        </section>
      </div>
    </article>
  );
}
