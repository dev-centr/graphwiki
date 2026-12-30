import { createEffect, onCleanup, onSettled } from "solid-js";
import { CAVEMAN_SEARCH_LOTTIE } from "./caveman-search.lottie.ts";

export interface AotdRevealCurtainProps {
  wiped: boolean;
  classic?: boolean;
  headline?: string;
  subtitle?: string;
  /** Optional custom Lottie JSON payload (defaults to the bundled caveman document-search animation). */
  lottieData?: Record<string, unknown>;
  /** `"side"` shows the compact animation next to text (default); `"full"` fills the entire preview area edge-to-edge. */
  layout?: "side" | "full";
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
  const isFull = () => props.layout === "full";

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
          rendererSettings: isFull() ? { preserveAspectRatio: "xMidYMid slice" } : undefined,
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
      class={`mswiki-aotd-curtain rounded-none absolute inset-0 z-10 overflow-hidden ${
        isFull()
          ? "flex items-start justify-start p-4 sm:p-5 bg-[#0a2544]"
          : `flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 px-6 py-5 sm:px-8 ${
              props.classic ? "" : "bg-[var(--surface-primary)]"
            }`
      } ${props.wiped ? "mswiki-aotd-curtain-wiped" : ""}`}
      style={
        !isFull() && props.classic
          ? { "background-color": "var(--background-color-base)", "border-radius": "0" }
          : undefined
      }
    >
      <div
        ref={hostRef}
        class={isFull() ? "absolute inset-0 h-full w-full" : "h-[118px] w-[186px] shrink-0"}
        aria-hidden="true"
      />
      {isFull() ? (
        <div
          class="relative z-10 self-start rounded-[var(--radius-control)] border border-white/15 bg-slate-950/50 px-3.5 py-2 backdrop-blur-md text-left shadow-sm max-w-xs"
          style={{
            "background-color": "rgba(7, 22, 42, 0.56)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            "border-radius": "0.5rem",
            padding: "0.5rem 0.85rem",
            "backdrop-filter": "blur(10px)",
            "-webkit-backdrop-filter": "blur(10px)",
          }}
        >
          <p
            class="text-base sm:text-lg font-semibold tracking-tight leading-snug text-white"
            style={{
              margin: "0",
              color: "#f8fafc",
              "font-family": props.classic ? "var(--mw-heading-font)" : "var(--font-display)",
            }}
          >
            {props.headline ?? "Oh, what will it be today?"}
          </p>
          <p
            class="text-xs leading-snug text-sky-100/85"
            style={{ margin: "0.15rem 0 0", color: "rgba(224, 242, 254, 0.88)" }}
          >
            {props.subtitle ?? "Surfacing today's deep-sea feature…"}
          </p>
        </div>
      ) : (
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
      )}
    </div>
  );
}
