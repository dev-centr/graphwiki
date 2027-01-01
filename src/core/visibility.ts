/** SQL predicate for pages that may appear in public indexes, search, and sitemaps. */
export const LISTED_PAGE_SQL = "is_deleted = 0 AND COALESCE(is_hidden, 0) = 0";

export function pageIsHidden(page: { is_hidden?: unknown } | null | undefined): boolean {
  return Number(page?.is_hidden) === 1;
}

export function viewerCanManageHidden(role: string | undefined): boolean {
  return role === "admin" || role === "editor";
}
