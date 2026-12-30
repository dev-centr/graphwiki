import type { DatabaseSync } from "node:sqlite";
export interface AdminNotificationRow {
    id: number;
    kind: string;
    title: string;
    body: string;
    action_url: string;
    delivery_channel: string;
    delivery_status: string;
    read_at: string | null;
    created_at: string;
}
export declare class AdminNotifier {
    private readonly db;
    private readonly fetchImpl;
    constructor(db: DatabaseSync, fetchImpl?: typeof fetch);
    configuredTiers(): {
        tier0Inbox: boolean;
        tier0Webhook: boolean;
        tier1Relay: boolean;
        tier1Smtp: boolean;
        tier2DomainMail: boolean;
    };
    notify(input: {
        kind: string;
        title: string;
        body: string;
        actionUrl?: string;
    }): Promise<{
        notification: AdminNotificationRow;
        channel: string;
        status: string;
        detail: string | undefined;
    }>;
    list(limit?: number): AdminNotificationRow[];
    countUnread(): number;
    markRead(id: number): void;
}
