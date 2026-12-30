import { createContext, createSignal, onSettled, useContext, type Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";
import { DEFAULT_SITE_CONFIG, mergeSiteConfig, type UiSkin, type WikiSiteConfig } from "../../core/site-config.ts";

export interface SiteConfigContextValue {
  config: Accessor<WikiSiteConfig>;
  baseConfig: Accessor<WikiSiteConfig>;
  overrides: Accessor<Partial<WikiSiteConfig>>;
  engineVersion: Accessor<string>;
  schemaVersion: Accessor<string>;
  demoMode: Accessor<boolean>;
  isDemoAdmin: Accessor<boolean>;
  demoHandle: Accessor<string | null>;
  hasDemoOverlay: Accessor<boolean>;
  demoRetentionDays: Accessor<number>;
  demoExpiresAt: Accessor<string | null>;
  refreshConfig: () => Promise<void>;
  setPreviewUi: (skin: UiSkin) => void;
  applyLocalConfigState: (next: {
    config: WikiSiteConfig;
    overrides?: Partial<WikiSiteConfig>;
    isDemoAdmin?: boolean;
    demoHandle?: string | null;
    hasDemoOverlay?: boolean;
    demoRetentionDays?: number;
    demoExpiresAt?: string | null;
  }) => void;
}

const SiteConfigContext = createContext<SiteConfigContextValue>();
const DEMO_STORAGE_KEY = "graphwiki-demo-overlay";
const UI_PREVIEW_STORAGE_KEY = "graphwiki-ui-preview";

function applyThemeCss(cfg: WikiSiteConfig): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-ui", cfg.uiSkin || "modern");
  if (cfg.accentPrimary) {
    root.style.setProperty("--gw-accent-override", cfg.accentPrimary);
    root.style.setProperty("--accent-primary-fill", cfg.accentPrimary);
    if (!root.classList.contains("dark")) {
      root.style.setProperty("--accent-primary", cfg.accentPrimary);
    } else {
      root.style.removeProperty("--accent-primary");
    }
  }
  if (cfg.accentHeroBase) {
    root.style.setProperty("--hero-search-base", cfg.accentHeroBase);
  }
}

export function useSiteConfig(): SiteConfigContextValue {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) throw new Error("useSiteConfig must be used inside SiteConfigProvider");
  return ctx;
}

export function SiteConfigProvider(props: { initialConfig?: Partial<WikiSiteConfig>; children: JSX.Element }) {
  const initial = mergeSiteConfig(DEFAULT_SITE_CONFIG, props.initialConfig);
  const [config, setConfig] = createSignal<WikiSiteConfig>(initial);
  const [baseConfig, setBaseConfig] = createSignal<WikiSiteConfig>(initial);
  const [overrides, setOverrides] = createSignal<Partial<WikiSiteConfig>>({});
  const [engineVersion, setEngineVersion] = createSignal("0.1.0");
  const [schemaVersion, setSchemaVersion] = createSignal("1.0.0");
  const [demoMode, setDemoMode] = createSignal(Boolean(initial.demoMode));
  const [isDemoAdmin, setIsDemoAdmin] = createSignal(false);
  const [demoHandle, setDemoHandle] = createSignal<string | null>(null);
  const [hasDemoOverlay, setHasDemoOverlay] = createSignal(false);
  const [demoRetentionDays, setDemoRetentionDays] = createSignal(30);
  const [demoExpiresAt, setDemoExpiresAt] = createSignal<string | null>(null);

  const persistLocalOverlay = (isDemo: boolean, ov: Partial<WikiSiteConfig>) => {
    if (typeof window === "undefined") return;
    try {
      if (isDemo && Object.keys(ov).length > 0) {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(ov));
      } else {
        localStorage.removeItem(DEMO_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const persistPreviewUi = (skin: UiSkin | null) => {
    if (typeof window === "undefined") return;
    try {
      if (skin) sessionStorage.setItem(UI_PREVIEW_STORAGE_KEY, skin);
      else sessionStorage.removeItem(UI_PREVIEW_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const readPreviewUi = (): UiSkin | null => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const rawParam = params.get("ui") ?? params.get("skin");
    if (rawParam === "classic" || rawParam === "modern") {
      persistPreviewUi(rawParam);
      return rawParam;
    }
    try {
      const saved = sessionStorage.getItem(UI_PREVIEW_STORAGE_KEY);
      if (saved === "classic" || saved === "modern") return saved;
    } catch {
      // ignore
    }
    return null;
  };

  const applyEffectiveWithPreview = (cfg: WikiSiteConfig): WikiSiteConfig => {
    const preview = readPreviewUi();
    return preview ? { ...cfg, uiSkin: preview } : cfg;
  };

  const setPreviewUi = (skin: UiSkin) => {
    if (skin === config().uiSkin) return;
    const applySwap = () => {
      persistPreviewUi(skin);
      const next = { ...config(), uiSkin: skin };
      setConfig(next);
      applyThemeCss(next);
    };
    if (typeof document === "undefined") {
      applySwap();
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);
    const startVt = (document as unknown as {
      startViewTransition?: (cb: () => void | Promise<void>) => { finished: Promise<void> };
    }).startViewTransition;
    if (reduced || typeof startVt !== "function") {
      applySwap();
      return;
    }
    const root = document.documentElement;
    root.classList.add("gw-vt-ui-swap");
    try {
      const vt = startVt.call(document, () => {
        applySwap();
      });
      const cleanup = () => root.classList.remove("gw-vt-ui-swap");
      vt.finished.then(cleanup, cleanup);
      (vt as unknown as { ready?: Promise<void> }).ready?.catch(() => {});
    } catch {
      root.classList.remove("gw-vt-ui-swap");
      applySwap();
    }
  };

  const applyLocalConfigState: SiteConfigContextValue["applyLocalConfigState"] = (next) => {
    setConfig(next.config);
    if (next.overrides) setOverrides(next.overrides);
    if (typeof next.isDemoAdmin === "boolean") setIsDemoAdmin(next.isDemoAdmin);
    if (next.demoHandle !== undefined) setDemoHandle(next.demoHandle);
    if (typeof next.hasDemoOverlay === "boolean") setHasDemoOverlay(next.hasDemoOverlay);
    if (typeof next.demoRetentionDays === "number" && Number.isFinite(next.demoRetentionDays)) {
      setDemoRetentionDays(next.demoRetentionDays);
    }
    if (next.demoExpiresAt !== undefined) setDemoExpiresAt(next.demoExpiresAt);
    persistPreviewUi(next.config.uiSkin);
    applyThemeCss(next.config);
    persistLocalOverlay(
      typeof next.isDemoAdmin === "boolean" ? next.isDemoAdmin : isDemoAdmin(),
      next.overrides ?? overrides()
    );
  };

  const refreshConfig = async () => {
    try {
      const res = await fetch("/api/v1/site/config");
      if (!res.ok) return;
      const data = await res.json();
      const eff = applyEffectiveWithPreview(mergeSiteConfig(DEFAULT_SITE_CONFIG, data.config));
      const base = mergeSiteConfig(DEFAULT_SITE_CONFIG, data.baseConfig || data.config);
      const ov = (data.overrides && typeof data.overrides === "object" ? data.overrides : {}) as Partial<WikiSiteConfig>;
      setConfig(eff);
      setBaseConfig(base);
      setOverrides(ov);
      if (typeof data.engineVersion === "string") setEngineVersion(data.engineVersion);
      if (typeof data.schemaVersion === "string") setSchemaVersion(data.schemaVersion);
      setDemoMode(Boolean(data.demoMode));
      setIsDemoAdmin(Boolean(data.isDemoAdmin));
      setDemoHandle(data.demoHandle ?? null);
      setHasDemoOverlay(Boolean(data.hasDemoOverlay));
      if (typeof data.demoRetentionDays === "number" && Number.isFinite(data.demoRetentionDays)) {
        setDemoRetentionDays(data.demoRetentionDays);
      }
      setDemoExpiresAt(typeof data.demoExpiresAt === "string" ? data.demoExpiresAt : null);
      applyThemeCss(eff);
      persistLocalOverlay(Boolean(data.isDemoAdmin), ov);
    } catch {
      // Ignore during SSR or offline boot
    }
  };

  onSettled(() => {
    if (typeof window !== "undefined") {
      const withPreview = applyEffectiveWithPreview(config());
      if (withPreview.uiSkin !== config().uiSkin) setConfig(withPreview);
      applyThemeCss(withPreview);
      void refreshConfig();
    }
  });

  return (
    <SiteConfigContext
      value={{
        config,
        baseConfig,
        overrides,
        engineVersion,
        schemaVersion,
        demoMode,
        isDemoAdmin,
        demoHandle,
        hasDemoOverlay,
        demoRetentionDays,
        demoExpiresAt,
        refreshConfig,
        setPreviewUi,
        applyLocalConfigState,
      }}
    >
      {props.children}
    </SiteConfigContext>
  );
}
