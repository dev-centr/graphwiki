import type { AnimationItem } from "lottie-web";
import { createSignal, onCleanup, onSettled } from "solid-js";
import { HERO_WATER_RIPPLE_LOTTIE } from "./hero-water-ripple.lottie.ts";

/**
 * Subtle, giant water-drop ripple Lottie backdrop for the demo site's hero section.
 * Positioned off-center horizontally and triggered semi-randomly every 5–15 seconds.
 * Fades down to 0 opacity near the bottom edge via `.gw-hero-water-backdrop`.
 */
export function HeroWaterRippleBackdrop() {
  let hostRef: HTMLDivElement | undefined;
  let anim: AnimationItem | null = null;
  let timer: number | undefined;

  const [pos, setPos] = createSignal<{ left: number; top: number }>({ left: 66, top: 44 });

  const randomizePos = () => {
    const left = Math.round(58 + Math.random() * 18); // 58%..76% off-center horizontally
    const top = Math.round(34 + Math.random() * 18); // 34%..52%
    setPos({ left, top });
  };

  onSettled(() => {
    if (typeof window === "undefined" || !hostRef) return;
    let disposed = false;

    const previewMode =
      new URLSearchParams(window.location.search).get("preview_hero_ripple") === "1";

    const scheduleNext = (delayMs: number) => {
      if (disposed) return;
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (disposed || !anim) return;
        if (!previewMode) randomizePos();
        anim.goToAndPlay(0, true);
      }, delayMs);
    };

    const handleComplete = () => {
      if (disposed) return;
      // Preview mode loops every 4s for deterministic checks; production waits 5s–15s randomly.
      const waitMs = previewMode ? 4000 : 5000 + Math.floor(Math.random() * 10001);
      scheduleNext(waitMs);
    };

    void (async () => {
      try {
        const mod = await import("lottie-web/build/player/lottie_light");
        if (disposed || !hostRef) return;
        const lottie = mod.default ?? mod;
        const animationData = JSON.parse(JSON.stringify(HERO_WATER_RIPPLE_LOTTIE));
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
        const instance = lottie.loadAnimation({
          container: hostRef,
          renderer: "svg",
          loop: false,
          autoplay: false,
          animationData,
        });
        anim = instance;
        if (reduced) {
          instance.goToAndStop(36, true);
          return;
        }
        instance.addEventListener("complete", handleComplete);
        if (previewMode) {
          // Jump to frame 24 on preview so initial capture immediately reveals concentric rings.
          instance.goToAndPlay(24, true);
        } else {
          scheduleNext(1100);
        }
      } catch {
        // Keep hero clean if Lottie fails to initialize.
      }
    })();

    onCleanup(() => {
      disposed = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
      if (anim) {
        try {
          anim.removeEventListener("complete", handleComplete);
        } catch {
          // ignore
        }
        anim.destroy();
        anim = null;
      }
    });
  });

  return (
    <div
      aria-hidden="true"
      class="gw-hero-water-backdrop pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        ref={hostRef}
        class="absolute w-[780px] sm:w-[920px] h-[380px] -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-700 ease-out"
        style={{
          left: `${pos().left}%`,
          top: `${pos().top}%`,
        }}
      />
    </div>
  );
}
