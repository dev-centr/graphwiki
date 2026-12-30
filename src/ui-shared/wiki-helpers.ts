export const RELATION_LABELS: Record<string, string> = {
  implements: "Implements",
  includes: "Includes",
  contains: "Includes",
  inhabits: "Inhabits",
  preys_on: "Preys on",
  symbiotic_with: "Symbiotic with",
  powered_by: "Powered by",
  configured_by: "Configured by",
  depends_on: "Depends on",
  conflicts_with: "Conflicts with",
  supersedes: "Replaces",
  documents: "Documented in",
  observed_in: "Observed in",
  references: "References",
  aliases: "Also known as",
  disambiguates: "Disambiguates",
};

export function friendlyRelation(raw: string): string {
  if (RELATION_LABELS[raw]) return RELATION_LABELS[raw];
  const label = raw.replace(/_/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function friendlyEntityKind(raw: string): string {
  const cleaned = (raw || "article").replace(/_/g, " ").trim();
  if (!cleaned) return "Articles";
  return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Resolves where a search submission should navigate:
 * - Exact title/slug match (or `<query> (disambiguation)` if no non-disambig exact match exists) -> `/wiki/<slug>`
 * - Single result -> `/wiki/<slug>`
 * - 0 or 2+ ambiguous results -> `/disambiguation/<query>`
 */
export function resolveSearchNavigation(
  query: string,
  results: Array<{ slug: string; title: string; is_disambiguation?: boolean }>
): string {
  const q = query.trim();
  if (!q) return "/explore";
  const qNorm = q.toLowerCase().replace(/[\s_]+/g, " ");

  const exactNonDisambig = results.find(
    (r) =>
      !r.is_disambiguation &&
      (r.title.toLowerCase().replace(/[\s_]+/g, " ") === qNorm ||
        r.slug.toLowerCase().replace(/[\s_]+/g, " ") === qNorm)
  );
  if (exactNonDisambig) return `/wiki/${encodeURIComponent(exactNonDisambig.slug)}`;

  const exactDisambig = results.find((r) => {
    const t = r.title.toLowerCase().replace(/[\s_]+/g, " ");
    const s = r.slug.toLowerCase().replace(/[\s_]+/g, " ");
    return t === qNorm || s === qNorm || t === `${qNorm} (disambiguation)` || s === `${qNorm} (disambiguation)`;
  });
  if (exactDisambig) return `/wiki/${encodeURIComponent(exactDisambig.slug)}`;

  if (results.length === 1) return `/wiki/${encodeURIComponent(results[0].slug)}`;

  return `/disambiguation/${encodeURIComponent(q)}`;
}

export function insertEditorMarkup(
  textarea: HTMLTextAreaElement | undefined,
  value: string,
  setValue: (v: string) => void,
  before: string,
  after: string,
  fallback: string
): void {
  if (!textarea) {
    setValue(`${value}${before}${fallback}${after}`);
    return;
  }
  const start = textarea.selectionStart ?? value.length;
  const end = textarea.selectionEnd ?? value.length;
  const selected = value.slice(start, end) || fallback;
  const next = value.slice(0, start) + before + selected + after + value.slice(end);
  setValue(next);
  textarea.focus();
  if (typeof textarea.setSelectionRange === "function") {
    const cursorStart = start + before.length;
    const cursorEnd = cursorStart + selected.length;
    queueMicrotask(() => {
      try {
        textarea.setSelectionRange(cursorStart, cursorEnd);
      } catch {
        // ignore
      }
    });
  }
}
