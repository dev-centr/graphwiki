import { Meta, Title } from "@solidjs/meta";
import { Show } from "solid-js";
import { useAuth } from "../components/AppShell.tsx";
import { PipelineWorkbench } from "../components/PipelineWorkbench.tsx";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card } from "../components/ui/card.tsx";
import { TerminalIcon } from "../components/ui/icons.tsx";
import { useSiteConfig } from "../lib/site-config-context.tsx";

export { PipelineWorkbench };

export default function PipelinePage() {
  const { user, hasUsers, openAuthModal } = useAuth();
  const { config, isDemoAdmin } = useSiteConfig();
  const canView = () => user()?.role === "admin" || isDemoAdmin();

  return (
    <div class="mswiki-container py-8 space-y-6">
      <Title>Seeding Pipeline — {config().siteName}</Title>
      <Meta
        name="description"
        content="Owner-only deterministic article tree seeding and Gemini Helium Batch API ingestion workbench."
      />

      <Show
        when={canView()}
        fallback={
          <Card class="mx-auto max-w-xl p-6 sm:p-8 space-y-4">
            <div class="eyebrow inline-flex items-center gap-1.5">
              <TerminalIcon class="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Owner Tool
            </div>
            <h1 class="text-2xl font-bold tracking-tight">Administrator sign-in required</h1>
            <p class="text-sm leading-relaxed text-[var(--ink-secondary)]">
              The seeding pipeline and Gemini Helium Batch cost estimator are site-owner operations housed inside the
              Admin Panel.
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={() => openAuthModal(hasUsers() ? "login" : "register")}>
                {hasUsers() ? "Sign in" : "Create admin account"}
              </Button>
              <a href="/about" class="no-underline">
                <Button variant="outline" size="sm">How to use {config().siteName}</Button>
              </a>
            </div>
          </Card>
        }
      >
        <div class="flex items-center justify-between gap-3">
          <a href="/admin" class="text-xs font-medium text-[var(--accent-primary)] hover:underline no-underline">
            ← Back to Admin Panel
          </a>
          <Badge variant={user()?.role === "admin" ? "verified" : "undocumented"}>
            {user()?.role === "admin" ? "Admin" : "Demo Admin"}
          </Badge>
        </div>
        <PipelineWorkbench />
      </Show>
    </div>
  );
}
