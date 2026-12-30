import type { JSX } from "@solidjs/web";
import { createContext, createSignal, onCleanup, onSettled, useContext, type Accessor } from "solid-js";

export type FontSizePref = "0" | "1" | "2";
export type WidthPref = "1" | "0";
export type ColorPref = "system" | "light" | "dark";

export interface ReadingPrefsContextValue {
  fontSize: Accessor<FontSizePref>;
  setFontSize: (pref: FontSizePref) => void;
  widthPref: Accessor<WidthPref>;
  setWidthPref: (pref: WidthPref) => void;
  colorPref: Accessor<ColorPref>;
  setColorPref: (pref: ColorPref) => void;
  isDark: Accessor<boolean>;
  toggleQuickDark: () => void;
  stickyTables: Accessor<boolean>;
  setStickyTables: (enabled: boolean) => void;
}

const ReadingPrefsContext = createContext<ReadingPrefsContextValue>();

const STORAGE_FONT_SIZE = "mw-font-size";
const STORAGE_WIDTH = "mw-content-width";
const STORAGE_COLOR = "mw-classic-color";
const STORAGE_THEME = "graphwiki-theme";
const STORAGE_STICKY = "mw-sticky-tables";

function computeResolvedDark(pref: ColorPref): boolean {
  if (pref === "dark") return true;
  if (pref === "light") return false;
  if (typeof window === "undefined") return false;
  return Boolean(window.matchMedia?.("(prefers-color-scheme: dark)")?.matches);
}

function syncDocumentPrefs(prefs: {
  fontSize: FontSizePref;
  widthPref: WidthPref;
  colorPref: ColorPref;
  stickyTables: boolean;
}): boolean {
  const dark = computeResolvedDark(prefs.colorPref);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.dataset.fontSize = prefs.fontSize;
    root.dataset.contentWidth = prefs.widthPref === "0" ? "wide" : "standard";
    root.dataset.stickyTables = prefs.stickyTables ? "on" : "off";
  }
  return dark;
}

export function ReadingPrefsProvider(props: { children?: JSX.Element }) {
  const [fontSize, setFontSizeState] = createSignal<FontSizePref>("1");
  const [widthPref, setWidthPrefState] = createSignal<WidthPref>("1");
  const [colorPref, setColorPrefState] = createSignal<ColorPref>("system");
  const [isDark, setIsDark] = createSignal(false);
  const [stickyTables, setStickyTablesState] = createSignal(true);

  const setFontSize = (pref: FontSizePref) => {
    setFontSizeState(pref);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.fontSize = pref;
    }
    try {
      localStorage.setItem(STORAGE_FONT_SIZE, pref);
    } catch {
      // ignore
    }
  };

  const setWidthPref = (pref: WidthPref) => {
    setWidthPrefState(pref);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.contentWidth = pref === "0" ? "wide" : "standard";
    }
    try {
      localStorage.setItem(STORAGE_WIDTH, pref);
    } catch {
      // ignore
    }
  };

  const setColorPref = (pref: ColorPref) => {
    setColorPrefState(pref);
    const dark = computeResolvedDark(pref);
    setIsDark(dark);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", dark);
    }
    try {
      localStorage.setItem(STORAGE_COLOR, pref);
      localStorage.setItem(STORAGE_THEME, dark ? "dark" : "light");
    } catch {
      // ignore
    }
  };

  const toggleQuickDark = () => {
    const currentlyDark =
      typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : isDark();
    setColorPref(currentlyDark ? "light" : "dark");
  };

  const setStickyTables = (enabled: boolean) => {
    setStickyTablesState(enabled);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.stickyTables = enabled ? "on" : "off";
    }
    try {
      localStorage.setItem(STORAGE_STICKY, enabled ? "on" : "off");
    } catch {
      // ignore
    }
  };

  onSettled(() => {
    if (typeof window === "undefined") return;
    let fs: FontSizePref = "1";
    let w: WidthPref = "1";
    let st = true;
    let cp: ColorPref = document.documentElement.classList.contains("dark") ? "dark" : "light";

    try {
      const savedFs = localStorage.getItem(STORAGE_FONT_SIZE);
      if (savedFs === "0" || savedFs === "1" || savedFs === "2") fs = savedFs;
      const savedW = localStorage.getItem(STORAGE_WIDTH);
      if (savedW === "0" || savedW === "1") w = savedW;
      const savedSt = localStorage.getItem(STORAGE_STICKY);
      if (savedSt === "off") st = false;
      const savedCp = localStorage.getItem(STORAGE_COLOR);
      if (savedCp === "system" || savedCp === "light" || savedCp === "dark") {
        cp = savedCp;
      } else {
        const savedTheme = localStorage.getItem(STORAGE_THEME);
        if (savedTheme === "dark" || savedTheme === "light") cp = savedTheme;
        else cp = "system";
      }
    } catch {
      // ignore
    }

    setFontSizeState(fs);
    setWidthPrefState(w);
    setStickyTablesState(st);
    setColorPrefState(cp);
    setIsDark(syncDocumentPrefs({ fontSize: fs, widthPref: w, colorPref: cp, stickyTables: st }));

    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (mql && typeof mql.addEventListener === "function") {
      const onChange = () => {
        if (colorPref() === "system") {
          const dark = computeResolvedDark("system");
          setIsDark(dark);
          document.documentElement.classList.toggle("dark", dark);
        }
      };
      mql.addEventListener("change", onChange);
      onCleanup(() => mql.removeEventListener("change", onChange));
    }
  });

  return (
    <ReadingPrefsContext
      value={{
        fontSize,
        setFontSize,
        widthPref,
        setWidthPref,
        colorPref,
        setColorPref,
        isDark,
        toggleQuickDark,
        stickyTables,
        setStickyTables,
      }}
    >
      {props.children}
    </ReadingPrefsContext>
  );
}

export function useReadingPrefs(): ReadingPrefsContextValue {
  const ctx = useContext(ReadingPrefsContext);
  if (!ctx) {
    throw new Error("useReadingPrefs must be used inside ReadingPrefsProvider (or AppShell / ClassicShell)");
  }
  return ctx;
}
