export interface FeedItem {
    id: string;
    title: string;
    link: string;
    summary: string;
    updatedAt: string;
    category?: string;
}
export declare function escapeXml(raw: string): string;
export declare function renderAtomFeed(opts: {
    id: string;
    title: string;
    subtitle: string;
    selfUrl: string;
    alternateUrl: string;
    updatedAt?: string;
    items: FeedItem[];
}): string;
export declare function renderRssFeed(opts: {
    title: string;
    description: string;
    link: string;
    selfUrl: string;
    items: FeedItem[];
}): string;
