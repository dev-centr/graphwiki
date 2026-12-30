import type { DatabaseSync } from "node:sqlite";
import type { AdminNotifier } from "./notifier.ts";
export type PermissionlessCapability = "uuid_map_crosslink" | "related_footer" | "public_feed_watch" | "public_search_cite" | "public_graph_ref";
export type ApprovalCapability = "official_partner" | "private_manifest" | "trusted_transclusion" | "badge_trust" | "write_relay" | "priority_push";
export declare const PERMISSIONLESS_CAPABILITIES: Array<{
    id: PermissionlessCapability;
    label: string;
    description: string;
}>;
export declare const APPROVAL_CAPABILITIES: Array<{
    id: ApprovalCapability;
    label: string;
    description: string;
}>;
export declare function deterministicUuid(seed: string): string;
export declare function hmacSha256Hex(secret: string, body: string): string;
export declare function verifyHmacSignature(secret: string, body: string, signatureHeader: string | null): boolean;
export declare class FederationService {
    private readonly db;
    private readonly notifier?;
    constructor(db: DatabaseSync, notifier?: AdminNotifier);
    getCoreModelVersion(): string;
    ensurePageIdentity(pageId: number, slugForDeterministicUuid?: string): {
        pageUuid: string;
        previousSlugs: string[];
    };
    recordPreviousSlug(pageId: number, oldSlug: string): {
        pageUuid: string;
        previousSlugs: string[];
    };
    recordChangeEvent(input: {
        eventType: string;
        entityUuid?: string;
        slug?: string;
        oldSlug?: string;
        title?: string;
        summary?: string;
        modelVersion?: string;
        payload?: Record<string, unknown>;
    }): any;
    listChangeEvents(opts?: {
        since?: number;
        types?: string[];
        entityUuid?: string;
        limit?: number;
    }): any[];
    getLatestCursor(): number;
    bumpCoreModelVersion(input: {
        version: string;
        summary: string;
        fetchImpl?: typeof fetch;
    }): Promise<{
        modelVersion: string;
        event: any;
    }>;
    getWellKnownDescriptor(publicUrl: string, siteName: string): {
        protocolVersion: string;
        coreModelVersion: string;
        instanceName: string;
        baseUrl: string;
        interwikiPrefix: string;
        capabilities: string[];
        capabilityMatrix: {
            permissionless: {
                id: PermissionlessCapability;
                label: string;
                description: string;
            }[];
            approvalRequired: {
                id: ApprovalCapability;
                label: string;
                description: string;
            }[];
        };
        publicEndpoints: {
            uuidMap: string;
            uuidMapChanges: string;
            atomFeed: string;
            rssFeed: string;
            pageAtomTemplate: string;
            webhookSubscribe: string;
            webhookUnsubscribe: string;
            subscriberNotify: string;
        };
        approvalEndpoints: {
            handshakeRequest: string;
            handshakeComplete: string;
            manifest: string;
        };
        endpoints: {
            handshakeRequest: string;
            handshakeComplete: string;
            manifest: string;
        };
    };
    buildUuidMap(publicUrl: string, siteName: string): {
        map: {
            protocolVersion: string;
            coreModelVersion: string;
            latestCursor: number;
            instance: {
                name: string;
                baseUrl: string;
            };
            generatedAt: string;
            entries: {
                uuid: string;
                slug: string;
                previousSlugs: string[];
                title: string;
                url: string;
                entityKind: string;
                nodeKey: string;
                isDeleted: boolean;
                updatedAt: string;
            }[];
        };
        etag: string;
    };
    subscribeWebhook(input: {
        callbackUrl: string;
        topics?: string[];
        secret?: string;
        fetchImpl?: typeof fetch;
        skipVerify?: boolean;
    }): Promise<{
        id: number;
        callbackUrl: string;
        topics: string[];
        status: string;
        secret: string;
    }>;
    unsubscribeWebhook(callbackUrl: string): boolean;
    listWebhookSubscribers(): {
        id: number;
        callback_url: string;
        topics: string[];
        status: string;
        consecutive_failures: number;
        last_delivered_at: any;
    }[];
    dispatchWebhooksForEvent(event: any, fetchImpl?: typeof fetch): Promise<{
        delivered: number;
        failed: number;
    }>;
    listSubscriptions(footerOnly?: boolean): {
        id: number;
        slug: string;
        display_name: string;
        base_url: string;
        prefix: string;
        listing_kind: string;
        show_in_footer: boolean;
        capabilities: string[];
        webhook_registered: boolean;
        last_cursor: number;
        remote_model_version: string;
        entry_count: number;
        last_synced_at: any;
    }[];
    listSubscribers(): {
        id: number;
        base_url: string;
        display_name: string;
        prefix: string;
        descriptor_url: string;
        status: string;
        first_notified_at: string;
        last_notified_at: string;
    }[];
    receiveSubscriberNotification(input: {
        baseUrl: string;
        displayName?: string;
        prefix?: string;
        descriptorUrl?: string;
        action?: "subscribe" | "unsubscribe";
        reviewUrlBase?: string;
    }): Promise<{
        action: "unsubscribed";
        baseUrl: string;
        removed: boolean;
        subscriber?: undefined;
        mutual?: undefined;
    } | {
        action: "subscribed";
        subscriber: {
            id: number;
            base_url: string;
            display_name: string;
            prefix: string;
            descriptor_url: string;
            status: string;
            first_notified_at: string;
            last_notified_at: string;
        };
        mutual: boolean;
        baseUrl?: undefined;
        removed?: undefined;
    }>;
    getSubscriptionBuckets(): {
        friends: ({
            id: number;
            slug: string;
            display_name: string;
            base_url: string;
            prefix: string;
            listing_kind: string;
            show_in_footer: boolean;
            capabilities: string[];
            webhook_registered: boolean;
            last_cursor: number;
            remote_model_version: string;
            entry_count: number;
            last_synced_at: any;
        } & {
            relationship: "friend";
            subscriber_notified_at: string;
            subscriber_prefix: string;
        })[];
        subscribedTo: {
            id: number;
            slug: string;
            display_name: string;
            base_url: string;
            prefix: string;
            listing_kind: string;
            show_in_footer: boolean;
            capabilities: string[];
            webhook_registered: boolean;
            last_cursor: number;
            remote_model_version: string;
            entry_count: number;
            last_synced_at: any;
        }[];
        subscribers: {
            id: number;
            base_url: string;
            display_name: string;
            prefix: string;
            descriptor_url: string;
            status: string;
            first_notified_at: string;
            last_notified_at: string;
        }[];
    };
    createOneWaySubscription(input: {
        baseUrl: string;
        prefix: string;
        displayName?: string;
        listingKind?: string;
        showInFooter?: boolean;
        registerWebhook?: boolean;
        localPublicUrl?: string;
        localSiteName?: string;
        localPrefix?: string;
        skipSubscriberNotify?: boolean;
        fetchImpl?: typeof fetch;
        skipWebhookVerify?: boolean;
    }): Promise<{
        subscription: {
            id: number;
            slug: string;
            display_name: string;
            base_url: string;
            prefix: string;
            listing_kind: string;
            show_in_footer: boolean;
            capabilities: string[];
            webhook_registered: boolean;
            last_cursor: number;
            remote_model_version: string;
            entry_count: number;
            last_synced_at: any;
        };
        syncedCount: any;
        webhookRegistered: boolean;
        subscriberNotified: boolean;
        isFriendWiki: boolean;
    }>;
    syncSubscription(slug: string, fetchImpl?: typeof fetch): Promise<{
        subscription: {
            id: number;
            slug: string;
            display_name: string;
            base_url: string;
            prefix: string;
            listing_kind: string;
            show_in_footer: boolean;
            capabilities: string[];
            webhook_registered: boolean;
            last_cursor: number;
            remote_model_version: string;
            entry_count: number;
            last_synced_at: any;
        };
        syncedCount: any;
        notModified: boolean;
    }>;
    private applyIncomingEvent;
    receiveSubscriptionWebhook(slug: string, rawBody: string, signatureHeader: string | null): {
        ok: boolean;
        eventType: string;
    };
    deleteSubscription(slug: string): boolean;
    deleteSubscriptionAndNotify(slug: string, opts?: {
        localPublicUrl?: string;
        fetchImpl?: typeof fetch;
    }): Promise<boolean>;
    resolveRemoteTarget(prefix: string, target: string): {
        found: boolean;
        source: string;
        resolvedBy: string;
        uuid: any;
        slug: any;
        remoteUrl: any;
        remoteTitle: any;
        isDeleted: boolean;
        drifted: boolean;
    } | {
        found: boolean;
        source: string;
        resolvedBy: string;
        remoteUrl: string;
        drifted: boolean;
        uuid?: undefined;
        slug?: undefined;
        remoteTitle?: undefined;
        isDeleted?: undefined;
    } | {
        found: boolean;
        source: string;
        resolvedBy: string;
        slug: any;
        remoteUrl: any;
        remoteTitle: any;
        drifted: boolean;
        uuid?: undefined;
        isDeleted?: undefined;
    };
    getPrefixBaseMap(): Map<string, string>;
    listPeers(includeAll?: boolean): {
        id: any;
        slug: any;
        display_name: any;
        base_url: any;
        prefix: any;
        status: any;
        capabilities: string[];
        granted_scopes: string[];
        last_synced_at: any;
        page_count: number;
    }[];
    listHandshakes(): any[];
    listCachedSlugs(limit?: number): any[];
    receiveInbound(input: {
        handshakeId?: string;
        peerUrl: string;
        peerName: string;
        proposedPrefix: string;
        callbackUrl?: string;
        challengeNonce?: string;
        requesterNote?: string;
        requestedScopes?: string[];
        reviewUrlBase: string;
    }): Promise<any>;
    sendOutbound(input: {
        localPublicUrl: string;
        localSiteName: string;
        targetPeerUrl: string;
        proposedPrefixForTarget?: string;
        requestedScopes?: string[];
        note?: string;
        fetchImpl?: typeof fetch;
        skipDiscovery?: boolean;
    }): Promise<any>;
    approveHandshake(input: {
        id: string;
        adminUser: string;
        localPublicUrl: string;
        localSiteName: string;
        grantedScopes?: string[];
        fetchImpl?: typeof fetch;
        skipCallback?: boolean;
    }): Promise<{
        handshake: any;
        peer: any;
        callbackStatus: string;
    }>;
    completeOutbound(input: {
        handshakeId: string;
        challengeNonce: string;
        peerUrl: string;
        peerName: string;
        peerPrefix: string;
        grantedScopes?: string[];
        token: string;
    }): any;
    rejectHandshake(id: string, adminUser: string): Record<string, import("node:sqlite").SQLOutputValue> | undefined;
    revokePeer(slug: string): boolean;
    buildLocalManifest(publicUrl: string, siteName: string): {
        protocolVersion: string;
        coreModelVersion: string;
        instance: {
            name: string;
            baseUrl: string;
        };
        generatedAt: string;
        slugs: {
            uuid: string;
            slug: any;
            previousSlugs: string[];
            title: any;
            url: string;
        }[];
        nodes: {
            nodeKey: any;
            displayName: any;
            entityKind: any;
            entryPointTier: number;
        }[];
    };
    syncPeerManifest(peerSlug: string, fetchImpl?: typeof fetch): Promise<{
        peer: Record<string, import("node:sqlite").SQLOutputValue> | undefined;
        syncedCount: any;
    }>;
}
