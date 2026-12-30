/**
 * Compact 16x16 monochrome inline SVG icon strip representing supported
 * GraphWiki database engines and adapter targets: Cloudflare D1, Turso,
 * libSQL, SQLite (Node 24 node:sqlite), and custom async DbAdapter.
 */
export function DatabaseProviderIcons(props: { class?: string }) {
  const iconCls =
    "inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] transition-colors";

  return (
    <div
      class={`flex flex-wrap items-center gap-1.5 ${props.class ?? ""}`}
      role="list"
      aria-label="Supported database engines"
    >
      {/* Cloudflare D1 */}
      <span role="listitem" title="Cloudflare D1" aria-label="Cloudflare D1" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6.8 18h10.8a3.9 3.9 0 0 0 .5-7.77A5.6 5.6 0 0 0 7.4 8.6a4.4 4.4 0 0 0-.6 9.4Z" />
          <path d="M9.5 13.5h5" />
        </svg>
      </span>

      {/* Turso */}
      <span role="listitem" title="Turso" aria-label="Turso" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3 19.5 7.3v9.4L12 21l-7.5-4.3V7.3L12 3Z" />
          <path d="M12 8.2 15.8 10.4v3.2L12 15.8l-3.8-2.2v-3.2L12 8.2Z" />
        </svg>
      </span>

      {/* libSQL */}
      <span role="listitem" title="libSQL" aria-label="libSQL" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <ellipse cx="10" cy="6.2" rx="6" ry="2.7" />
          <path d="M4 6.2v6c0 1.5 2.7 2.7 6 2.7a9.4 9.4 0 0 0 2-.2" />
          <path d="M16 6.2v3.3" />
          <path d="M4 12.2v5.6c0 1.5 2.7 2.7 6 2.7.7 0 1.4-.1 2-.2" />
          <circle cx="18.2" cy="14.5" r="2.2" />
          <path d="M14 14.5h2M18.2 16.7v3" />
        </svg>
      </span>

      {/* SQLite (Node 24 node:sqlite) */}
      <span role="listitem" title="SQLite (Node 24 node:sqlite)" aria-label="SQLite (Node 24 node:sqlite)" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <ellipse cx="12" cy="5.8" rx="7.2" ry="2.8" />
          <path d="M4.8 5.8v6.2c0 1.55 3.22 2.8 7.2 2.8s7.2-1.25 7.2-2.8V5.8" />
          <path d="M4.8 12v6.2c0 1.55 3.22 2.8 7.2 2.8s7.2-1.25 7.2-2.8V12" />
        </svg>
      </span>

      {/* Custom async DbAdapter */}
      <span role="listitem" title="Custom async DbAdapter" aria-label="Custom async DbAdapter" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 3v5M15 3v5" />
          <path d="M7 8h10v3.5a5 5 0 0 1-10 0V8Z" />
          <path d="M12 16.5V21" />
        </svg>
      </span>
    </div>
  );
}
