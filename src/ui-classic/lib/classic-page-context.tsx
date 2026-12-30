import { createContext, createSignal, useContext, type Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";

export interface ClassicTocEntry {
  id: string;
  text: string;
  level: number;
}

export interface ClassicPageContextValue {
  toc: Accessor<ClassicTocEntry[]>;
  setToc: (entries: ClassicTocEntry[]) => void;
  currentSlug: Accessor<string | undefined>;
  setCurrentSlug: (slug: string | undefined) => void;
  rightRailExtra: Accessor<(() => JSX.Element) | null>;
  setRightRailExtra: (renderer: (() => JSX.Element) | null) => void;
  leftExploreExtra: Accessor<(() => JSX.Element) | null>;
  setLeftExploreExtra: (renderer: (() => JSX.Element) | null) => void;
}

const ClassicPageContext = createContext<ClassicPageContextValue>();

export function ClassicPageProvider(props: { children: JSX.Element }) {
  const [toc, setToc] = createSignal<ClassicTocEntry[]>([]);
  const [currentSlug, setCurrentSlug] = createSignal<string | undefined>(undefined);
  const [rightRailExtra, setRightRailExtraState] = createSignal<(() => JSX.Element) | null>(null);
  const [leftExploreExtra, setLeftExploreExtraState] = createSignal<(() => JSX.Element) | null>(null);

  const setRightRailExtra = (renderer: (() => JSX.Element) | null) => {
    setRightRailExtraState(() => renderer);
  };

  const setLeftExploreExtra = (renderer: (() => JSX.Element) | null) => {
    setLeftExploreExtraState(() => renderer);
  };

  return (
    <ClassicPageContext
      value={{
        toc,
        setToc,
        currentSlug,
        setCurrentSlug,
        rightRailExtra,
        setRightRailExtra,
        leftExploreExtra,
        setLeftExploreExtra,
      }}
    >
      {props.children}
    </ClassicPageContext>
  );
}

export function useClassicPage(): ClassicPageContextValue {
  const ctx = useContext(ClassicPageContext);
  if (!ctx) throw new Error("useClassicPage must be used inside ClassicShell");
  return ctx;
}
