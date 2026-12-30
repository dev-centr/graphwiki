import { createSignal, onCleanup, onSettled } from "solid-js";

export interface ThemeCompareSliderProps {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  lightLabel?: string;
  darkLabel?: string;
  lightAlt?: string;
  darkAlt?: string;
  ariaLabel?: string;
  initialTarget?: number;
  class?: string;
  showBorderBottom?: boolean;
}

/**
 * Interactive Light/Dark before-and-after image comparison slider.
 * Animates smoothly from 0% to `initialTarget` (default 50%) on viewport reveal,
 * supports pointer drag, click-to-jump, and keyboard arrows, and respects
 * `prefers-reduced-motion`.
 */
export function ThemeCompareSlider(props: ThemeCompareSliderProps) {
  const target = () => Math.max(0, Math.min(100, props.initialTarget ?? 50));
  const [pos, setPos] = createSignal(0);

  let containerRef: HTMLDivElement | undefined;
  let dragging = false;
  let userInteracted = false;
  let rafId = 0;

  const cancelReveal = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const startReveal = () => {
    if (userInteracted) return;
    const goal = target();
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      setPos(goal);
      return;
    }
    const duration = 850;
    const t0 = performance.now();
    const tick = (now: number) => {
      if (userInteracted) return;
      const elapsed = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setPos(goal * eased);
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  onSettled(() => {
    if (typeof window === "undefined" || !containerRef) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      setPos(target());
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      startReveal();
      return;
    }
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!started && entries.some((e) => e.isIntersecting)) {
          started = true;
          io.disconnect();
          startReveal();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(containerRef);
    onCleanup(() => {
      io.disconnect();
      cancelReveal();
    });
  });

  const updateFromClientX = (clientX: number) => {
    if (!containerRef) return;
    const rect = containerRef.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(0, Math.min(100, pct)));
  };

  const onPointerDown = (e: PointerEvent) => {
    userInteracted = true;
    cancelReveal();
    dragging = true;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const onPointerUp = (e: PointerEvent) => {
    dragging = false;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 15 : 5;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      userInteracted = true;
      cancelReveal();
      setPos((p) => Math.max(0, p - step));
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      userInteracted = true;
      cancelReveal();
      setPos((p) => Math.min(100, p + step));
    } else if (e.key === "Home") {
      e.preventDefault();
      userInteracted = true;
      cancelReveal();
      setPos(0);
    } else if (e.key === "End") {
      e.preventDefault();
      userInteracted = true;
      cancelReveal();
      setPos(100);
    }
  };

  return (
    <div
      ref={containerRef}
      class={`relative aspect-[16/10] w-full select-none overflow-hidden bg-[var(--surface-muted)] cursor-ew-resize group ${
        props.showBorderBottom !== false ? "border-b border-[var(--border-subtle)]" : ""
      } ${props.class ?? ""}`}
      style={{ "touch-action": "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* Base layer: Right/Dark preview */}
      <img
        src={props.darkSrc}
        alt={props.darkAlt ?? `${props.alt} (Dark mode)`}
        draggable={false}
        class="pointer-events-none block h-full w-full object-cover object-top"
      />

      {/* Clipped overlay layer: Left/Light preview */}
      <div
        class="pointer-events-none absolute inset-0"
        style={{ "clip-path": `inset(0 ${100 - pos()}% 0 0)` }}
      >
        <img
          src={props.lightSrc}
          alt={props.lightAlt ?? `${props.alt} (Light mode)`}
          draggable={false}
          class="block h-full w-full object-cover object-top"
        />
      </div>

      {/* Subtle corner labels */}
      <span
        aria-hidden="true"
        class={`pointer-events-none absolute top-2.5 left-2.5 rounded-[var(--radius-pill)] border border-black/10 bg-white/90 px-2.5 py-0.5 text-[0.65rem] font-semibold text-[#18181b] shadow-sm backdrop-blur-xs transition-opacity duration-200 ${
          pos() < 16 ? "opacity-0" : "opacity-100"
        }`}
      >
        {props.lightLabel ?? "Light"}
      </span>
      <span
        aria-hidden="true"
        class={`pointer-events-none absolute top-2.5 right-2.5 rounded-[var(--radius-pill)] border border-white/15 bg-[#18181b]/88 px-2.5 py-0.5 text-[0.65rem] font-semibold text-white shadow-sm backdrop-blur-xs transition-opacity duration-200 ${
          pos() > 84 ? "opacity-0" : "opacity-100"
        }`}
      >
        {props.darkLabel ?? "Dark"}
      </span>

      {/* Divider line & accessible circular handle */}
      <div
        class="pointer-events-none absolute inset-y-0 z-10"
        style={{ left: `${pos()}%` }}
      >
        <div class="h-full w-0.5 -translate-x-1/2 bg-white/95 shadow-[0_0_8px_rgba(0,0,0,0.48)]" />
        <button
          type="button"
          role="slider"
          tabindex={0}
          aria-label={props.ariaLabel ?? `Compare light and dark mode for ${props.alt}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos())}
          onKeyDown={onKeyDown}
          class="pointer-events-auto absolute top-1/2 left-0 flex h-[34px] w-[34px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-[#18181b]/80 text-white shadow-[0_2px_10px_rgba(0,0,0,0.4)] backdrop-blur-sm transition-transform duration-150 cursor-ew-resize group-hover:scale-105 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m9 7-5 5 5 5" />
            <path d="m15 7 5 5-5 5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
