import type { DatabaseSync } from "node:sqlite";
export type EntityKind = "abstraction" | "implementation" | "subsystem" | "registry_key" | "policy_admx" | "cloud_service" | "interop_app" | "source_repo" | "concept";
export type EdgeType = "implements" | "aliases" | "contains" | "configured_by" | "observed_in" | "depends_on" | "supersedes" | "conflicts_with" | "documents" | "related_to";
export interface GraphNodeView {
    id: number;
    node_key: string;
    page_id: number | null;
    entity_kind: EntityKind;
    display_name: string;
    summary: string;
    entry_point_tier: number;
    slice_tags: string[];
    metadata: Record<string, unknown>;
    page_slug: string | null;
    page_title: string | null;
}
export interface SliceTreeNode {
    node: GraphNodeView;
    edge_type_from_parent: EdgeType | null;
    edge_label: string;
    children: SliceTreeNode[];
}
export interface EgoEdgeItem {
    edge_id: number;
    edge_type: EdgeType;
    direction: "outbound" | "inbound";
    directionality: "directed" | "bidirectional";
    root_eligible: boolean;
    label: string;
    neighbor: GraphNodeView;
}
export declare class GraphRepository {
    private readonly db;
    constructor(db: DatabaseSync);
    upsertNode(input: {
        nodeKey: string;
        pageId?: number | null;
        entityKind: EntityKind;
        displayName: string;
        summary?: string;
        entryPointTier?: number;
        sliceTags?: string[];
        metadata?: Record<string, unknown>;
    }): GraphNodeView;
    getNodeByKey(nodeKey: string): GraphNodeView | null;
    getNodeByPageId(pageId: number): GraphNodeView | null;
    listNodes(opts?: {
        kind?: string;
        tier?: number;
        limit?: number;
    }): GraphNodeView[];
    addEdge(input: {
        fromNodeKey: string;
        toNodeKey: string;
        edgeType: EdgeType;
        rootEligible?: boolean;
        directionality?: "directed" | "bidirectional";
        label?: string;
        weight?: number;
    }): void;
    listSlices(): {
        id: number;
        slug: string;
        name: string;
        description: string;
        edge_types: EdgeType[];
        root_kinds: EntityKind[];
        include_contextual: boolean;
        sort_order: number;
    }[];
    getSliceTree(sliceSlug: string): {
        slice: {
            id: number;
            slug: string;
            name: string;
            description: string;
            edge_types: EdgeType[];
            root_kinds: EntityKind[];
            include_contextual: boolean;
            sort_order: number;
        };
        roots: SliceTreeNode[];
        hiddenContextualEdgeCount: number;
        totalNodesInSlice: number;
        totalEdgesInGraph: number;
    } | null;
    getEgoGraph(nodeKey: string): {
        focus: GraphNodeView;
        outbound: EgoEdgeItem[];
        inbound: EgoEdgeItem[];
        groupedByType: Record<string, EgoEdgeItem[]>;
        claims: any[];
    } | null;
    addClaim(input: {
        pageId?: number | null;
        nodeId?: number | null;
        claimSummary: string;
        scopeKey: string;
        scopeLabel?: string;
        verificationStatus?: string;
        reproducibleSnippet?: string;
        sourceUrl?: string;
        authorName?: string;
        authorTier?: string;
        observedAt?: string;
    }): any;
    listClaims(filter?: {
        pageId?: number;
        nodeId?: number;
        scopeKey?: string;
        limit?: number;
    }): any[];
    listBadges(): any[];
}
