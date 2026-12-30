import { Match, Switch } from "solid-js";
import type { IconPreset } from "../../../core/site-config.ts";

/**
 * Configurable GraphWiki brand mark renderer supporting preset icons
 * and sanitized custom SVG overlays (used by Demo Admin & custom instances).
 */
export function BrandMark(props: {
  preset?: IconPreset;
  customSvg?: string;
  class?: string;
  gradId?: string;
}) {
  const gradId = () => props.gradId ?? "gw-mark-bg";
  const preset = () => props.preset ?? "graph-constellation";

  return (
    <Switch
      fallback={
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" class={props.class ?? "h-7 w-7 shrink-0"} aria-hidden="true">
          <defs>
            <linearGradient id={gradId()} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3e4b5e" style={{ "stop-color": "var(--gw-mark-bg-top, #3e4b5e)" }} />
              <stop offset="100%" stop-color="#2a3444" style={{ "stop-color": "var(--gw-mark-bg-bottom, #2a3444)" }} />
            </linearGradient>
          </defs>
          <path
            d="M 6.5 5.6 L 17.0 2.6 Q 20.6 1.5 22.8 4.6 L 28.4 12.6 Q 30.6 15.7 28.4 18.8 L 22.4 27.4 Q 20.2 30.5 16.5 29.5 L 6.3 26.9 Q 2.6 25.9 2.6 22.1 L 2.8 10.4 Q 2.8 6.6 6.5 5.6 Z"
            fill={`url(#${gradId()})`}
          />
          <path
            d="M 6.5 5.6 L 17.0 2.6 Q 20.6 1.5 22.8 4.6 L 28.4 12.6 Q 30.6 15.7 28.4 18.8 L 22.4 27.4 Q 20.2 30.5 16.5 29.5 L 6.3 26.9 Q 2.6 25.9 2.6 22.1 L 2.8 10.4 Q 2.8 6.6 6.5 5.6 Z"
            transform="translate(16 16) scale(0.96) translate(-16 -16)"
            fill="none"
            stroke="rgba(255, 255, 255, 0.22)"
            style={{ stroke: "var(--gw-mark-rim, rgba(255, 255, 255, 0.22))" }}
            stroke-width="1"
          />
          <g stroke="#cbd5e1" stroke-opacity="0.8" stroke-width="1.8" stroke-linecap="round" fill="none">
            <line x1="18.8" y1="6.8" x2="8.6" y2="11.2" />
            <line x1="8.6" y1="11.2" x2="8.4" y2="21.8" />
            <line x1="8.4" y1="21.8" x2="18.6" y2="25.0" />
            <line x1="18.6" y1="25.0" x2="23.8" y2="15.8" />
          </g>
          <line x1="8.6" y1="11.2" x2="23.8" y2="15.8" stroke="#cbd5e1" stroke-opacity="0.9" stroke-width="2" stroke-linecap="round" />
          <circle cx="18.8" cy="6.8" r="2.4" fill="#e2e8f0" />
          <circle cx="8.4" cy="21.8" r="2.4" fill="#e2e8f0" />
          <circle cx="18.6" cy="25.0" r="2.4" fill="#e2e8f0" />
          <circle cx="23.8" cy="15.8" r="3.0" fill="#2dd4bf" />
          <circle cx="8.6" cy="11.2" r="3.4" fill="#3b82f6" />
        </svg>
      }
    >
      <Match when={preset() === "custom" && props.customSvg}>
        <span
          class={`inline-flex shrink-0 items-center justify-center [&>svg]:h-full [&>svg]:w-full ${props.class ?? "h-7 w-7"}`}
          innerHTML={props.customSvg}
          aria-hidden="true"
        />
      </Match>
      <Match when={preset() === "graph-quad"}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" class={props.class ?? "h-7 w-7 shrink-0"} aria-hidden="true">
          <defs>
            <linearGradient id={gradId()} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#004578" />
              <stop offset="100%" stop-color="#002b4e" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill={`url(#${gradId()})`} />
          <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1" />
          <line x1="24.6" y1="10.4" x2="18.0" y2="24.6" stroke="#DCE8F5" stroke-opacity="0.65" stroke-width="1.75" stroke-linecap="round" />
          <g stroke="#DCE8F5" stroke-opacity="0.94" stroke-width="2" stroke-linecap="round" fill="none">
            <line x1="14.0" y1="15.4" x2="7.4" y2="7.4" />
            <line x1="14.0" y1="15.4" x2="24.6" y2="10.4" />
            <line x1="14.0" y1="15.4" x2="18.0" y2="24.6" />
          </g>
          <circle cx="7.4" cy="7.4" r="3" fill="#F25022" />
          <circle cx="24.6" cy="10.4" r="3" fill="#7FBA00" />
          <circle cx="18.0" cy="24.6" r="3" fill="#FFB900" />
          <circle cx="14.0" cy="15.4" r="3.5" fill="#4CC2FF" />
        </svg>
      </Match>
      <Match when={preset() === "graph-mono"}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" class={props.class ?? "h-7 w-7 shrink-0"} aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="var(--surface-subtle)" />
          <g stroke="var(--ink-primary)" stroke-width="1.9" stroke-linecap="round" fill="none">
            <line x1="14.0" y1="15.4" x2="7.4" y2="7.4" />
            <line x1="14.0" y1="15.4" x2="24.6" y2="10.4" />
            <line x1="14.0" y1="15.4" x2="18.0" y2="24.6" />
            <line x1="24.6" y1="10.4" x2="18.0" y2="24.6" stroke-opacity="0.45" stroke-width="1.5" />
          </g>
          <circle cx="7.4" cy="7.4" r="2.9" fill="var(--ink-primary)" />
          <circle cx="24.6" cy="10.4" r="2.9" fill="var(--ink-primary)" />
          <circle cx="18.0" cy="24.6" r="2.9" fill="var(--ink-primary)" />
          <circle cx="14.0" cy="15.4" r="3.4" fill="var(--accent-primary)" />
        </svg>
      </Match>
      <Match when={preset() === "cube"}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" class={props.class ?? "h-7 w-7 shrink-0"} aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="var(--accent-primary-fill)" />
          <path d="M16 6.5 25 11.5v9L16 25.5 7 20.5v-9l9-5Z" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M7 11.5 16 16.5l9-5M16 16.5v9" fill="none" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.7" stroke-linejoin="round" />
        </svg>
      </Match>
      <Match when={preset() === "book"}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" class={props.class ?? "h-7 w-7 shrink-0"} aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="#1e293b" />
          <path d="M8.5 9.5A2.5 2.5 0 0 1 11 7h12v18H11a2.5 2.5 0 0 1-2.5-2.5v-13Z" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M8.5 21.5H23" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </Match>
    </Switch>
  );
}
