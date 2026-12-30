import { createEffect, onCleanup, onSettled } from "solid-js";
import { CAVEMAN_SEARCH_LOTTIE } from "./caveman-search.lottie.ts";

export interface AotdRevealCurtainProps {
  wiped: boolean;
  classic?: boolean;
  headline?: string;
  subtitle?: string;
  /** Optional custom Lottie JSON payload (defaults to the bundled caveman document-search animation). */
  lottieData?: Record<string, unknown>;
}

/**
 * Playful reveal curtain overlaid on the Article of the Day preview area.
 * Renders a self-hosted Lottie vector animation via `lottie-web/build/player/lottie_light`
 * alongside the "Oh, what will it be today?" motif, with reduced-motion support and
 * automatic teardown after the wipe transition finishes.
 */
export function AotdRevealCurtain(props: AotdRevealCurtainProps) {
  let hostRef: HTMLDivElement | undefined;
  let anim: { destroy: () => void; goToAndStop: (frame: number, isFrame?: boolean) => void } | null = null;
  let stopTimer: number | undefined;

  const destroyAnim = () => {
    if (stopTimer !== undefined && typeof window !== "undefined") {
      window.clearTimeout(stopTimer);
      stopTimer = undefined;
    }
    if (anim) {
      anim.destroy();
      anim = null;
    }
  };

  onSettled(() => {
    if (typeof window === "undefined" || !hostRef) return;
    let disposed = false;

    void (async () => {
      try {
        const mod = await import("lottie-web/build/player/lottie_light");
        if (disposed || !hostRef) return;
        const lottie = mod.default ?? mod;
        const animationData = JSON.parse(JSON.stringify(props.lottieData ?? CAVEMAN_SEARCH_LOTTIE));
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
        anim = lottie.loadAnimation({
          container: hostRef,
          renderer: "svg",
          loop: !reduced,
          autoplay: !reduced,
          animationData,
        });
        if (reduced) {
          anim.goToAndStop(24, true);
        }
      } catch {
        // Keep headline & subtitle clean even if Lottie fails to initialize.
      }
    })();

    onCleanup(() => {
      disposed = true;
      destroyAnim();
    });
  });

  createEffect(
    () => props.wiped,
    (isWiped) => {
      if (!isWiped || typeof window === "undefined") return;
      if (stopTimer !== undefined) window.clearTimeout(stopTimer);
      stopTimer = window.setTimeout(() => {
        destroyAnim();
      }, 650);
    }
  );

  return (
    <div
      aria-hidden={props.wiped ? "true" : "false"}
      class={`mswiki-aotd-curtain rounded-none absolute inset-0 z-10 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 px-6 py-5 sm:px-8 ${
        props.classic ? "" : "bg-[var(--surface-primary)]"
      } ${props.wiped ? "mswiki-aotd-curtain-wiped" : ""}`}
      style={props.classic ? { "background-color": "var(--background-color-base)", "border-radius": "0" } : undefined}
    >
      <div ref={hostRef} class="h-[118px] w-[186px] shrink-0" aria-hidden="true" />
      <div class="space-y-1.5 text-center sm:text-left max-w-xs">
        <p
          class={
            props.classic
              ? ""
              : "text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-primary)]"
          }
          style={
            props.classic
              ? {
                  margin: "0",
                  "font-family": "var(--mw-heading-font)",
                  "font-size": "1.45rem",
                  "font-weight": "500",
                  color: "var(--color-emphasized)",
                }
              : { "font-family": "var(--font-display)" }
          }
        >
          {props.headline ?? "Oh, what will it be today?"}
        </p>
        <p
          class={props.classic ? "" : "text-sm text-[var(--ink-muted)]"}
          style={
            props.classic
              ? { margin: "0", "font-size": "0.86rem", color: "var(--color-subtle)" }
              : undefined
          }
        >
          {props.subtitle ?? "Bonking the archives until an article falls out…"}
        </p>
      </div>
    </div>
  );
}
