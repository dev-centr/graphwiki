/** SQL predicate for pages that may appear in public indexes, search, and sitemaps. */
export declare const LISTED_PAGE_SQL = "is_deleted = 0 AND COALESCE(is_hidden, 0) = 0";
export declare function pageIsHidden(page: {
    is_hidden?: unknown;
} | null | undefined): boolean;
export declare function viewerCanManageHidden(role: string | undefined): boolean;
