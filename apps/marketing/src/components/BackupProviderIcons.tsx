/**
 * Compact 16x16 monochrome inline SVG icon strip representing supported
 * GraphWiki backup targets: Git, GitHub, GitLab, Bitbucket, Forgejo/Gitea,
 * AWS EC2, Google Drive, Dropbox, and Box.com.
 */
export function BackupProviderIcons(props: { class?: string }) {
  const iconCls =
    "inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink-primary)] transition-colors";

  return (
    <div
      class={`flex flex-wrap items-center gap-1.5 ${props.class ?? ""}`}
      role="list"
      aria-label="Supported backup providers"
    >
      {/* Git */}
      <span role="listitem" title="Git" aria-label="Git" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="6" cy="6" r="2.2" />
          <circle cx="18" cy="6" r="2.2" />
          <circle cx="6" cy="18" r="2.2" />
          <path d="M6 8.2v7.6M18 8.2c0 3.2-2.4 4.2-6 4.6-2.4.2-4.8.6-6 3" />
        </svg>
      </span>

      {/* GitHub */}
      <span role="listitem" title="GitHub" aria-label="GitHub" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      </span>

      {/* GitLab */}
      <span role="listitem" title="GitLab" aria-label="GitLab" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M21.95 13.06 20.7 9.2a.8.8 0 0 0-.08-.17L18.18 3.6a.6.6 0 0 0-1.13.07l-1.66 5.11H8.6L6.95 3.67a.6.6 0 0 0-1.13-.07L3.38 9.03a.8.8 0 0 0-.08.17l-1.25 3.86a1.1 1.1 0 0 0 .4 1.23L12 21.2l9.55-6.91a1.1 1.1 0 0 0 .4-1.23Z" />
        </svg>
      </span>

      {/* Bitbucket */}
      <span role="listitem" title="Bitbucket" aria-label="Bitbucket" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M3.1 4A.9.9 0 0 0 2.2 5l2.5 14.2a1.1 1.1 0 0 0 1.08.9h12.6a.9.9 0 0 0 .9-.76L21.8 5a.9.9 0 0 0-.9-1H3.1Zm10.7 10.6h-3.6l-1-4.8h5.6l-1 4.8Z" />
        </svg>
      </span>

      {/* Forgejo / Gitea */}
      <span role="listitem" title="Forgejo / Gitea" aria-label="Forgejo / Gitea" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 20V8a3 3 0 0 1 3-3h7" />
          <path d="M7 13a3 3 0 0 1 3-3h5" />
          <circle cx="17" cy="5" r="2" />
          <circle cx="15" cy="10" r="2" />
          <circle cx="7" cy="20" r="2" />
        </svg>
      </span>

      {/* AWS EC2 */}
      <span role="listitem" title="AWS EC2" aria-label="AWS EC2" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="7" y="7" width="10" height="10" rx="1.5" />
          <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
        </svg>
      </span>

      {/* Google Drive */}
      <span role="listitem" title="Google Drive" aria-label="Google Drive" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" aria-hidden="true">
          <path d="M8.5 3.5h7l6 10.5-3.5 6H6l-3.5-6 6-10.5Z" />
          <path d="M8.5 3.5 14.5 14M15.5 3.5 9.5 14M2.5 14h19" />
        </svg>
      </span>

      {/* Dropbox */}
      <span role="listitem" title="Dropbox" aria-label="Dropbox" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M7 4 2 7.2 7 10.4 12 7.2 7 4Zm10 0-5 3.2 5 3.2 5-3.2L17 4ZM2 13.6 7 16.8l5-3.2-5-3.2-5 3.2Zm15-3.2-5 3.2 5 3.2 5-3.2-5-3.2ZM7 18.1 12 21l5-2.9-5-3.2-5 3.2Z" />
        </svg>
      </span>

      {/* Box.com */}
      <span role="listitem" title="Box.com" aria-label="Box.com" class={iconCls}>
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </svg>
      </span>
    </div>
  );
}
