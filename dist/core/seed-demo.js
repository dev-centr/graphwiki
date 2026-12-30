import { FederationService } from "./federation.js";
import { GraphRepository } from "./graph.js";
import { renderWikiMarkup } from "./render.js";
const DEMO_PAGES = [
    {
        slug: "Distributed_Consensus",
        title: "Distributed Consensus",
        summary: "Vendor-neutral abstraction for reaching agreement across replicated state machines under faults and partitions.",
        categories: ["Abstractions", "Distributed Systems"],
        nodeKey: "abs:consensus",
        entityKind: "abstraction",
        entryPointTier: 1,
        sliceTags: ["abstraction"],
        body: `## Overview
Distributed consensus allows a cluster of nodes to agree on a single ordered log even when nodes crash or network links delay packets.

## Concrete Implementations
- [[Raft_Protocol|Raft Protocol]] — understandable leader-based replicated log.
- [[Write_Ahead_Log|Write-Ahead Log]] — durable local storage anchoring committed entries.`,
    },
    {
        slug: "Durable_Storage_Engines",
        title: "Durable Storage Engines",
        summary: "Persistence abstractions trading write amplification, read latency, and crash recovery guarantees.",
        categories: ["Abstractions", "Storage"],
        nodeKey: "abs:storage",
        entityKind: "abstraction",
        entryPointTier: 1,
        sliceTags: ["abstraction"],
        body: `## Overview
Storage engines organize bytes on disk so concurrent reads and writes remain fast and crash-safe.

## Key Components
- [[LSM_Tree|LSM-Tree]] — append-friendly log-structured merge tree.
- [[Write_Ahead_Log|Write-Ahead Log]] — sequential recovery log before compaction.`,
    },
    {
        slug: "Service_Observability",
        title: "Service Observability",
        summary: "Unified abstraction covering traces, metrics, and structured logs for diagnosing live distributed systems.",
        categories: ["Abstractions", "Operations"],
        nodeKey: "abs:observability",
        entityKind: "abstraction",
        entryPointTier: 1,
        sliceTags: ["abstraction"],
        body: `## Overview
Observability lets teams infer internal system state solely from external telemetry signals.

## Concrete Signals
- [[Distributed_Tracing|Distributed Tracing]] — causal request spans across service hops.`,
    },
    {
        slug: "Zero_Trust_Ingress",
        title: "Zero-Trust Ingress",
        summary: "Identity-aware routing and policy enforcement at the edge without relying on flat network perimeters.",
        categories: ["Abstractions", "Networking"],
        nodeKey: "abs:ingress",
        entityKind: "abstraction",
        entryPointTier: 1,
        sliceTags: ["abstraction"],
        body: `## Overview
Modern ingress layers authenticate every request, enforce rate limits, and route traffic by capability rather than IP subnet.

## Related
- [[API_Gateway|API Gateway]] — concrete edge proxy enforcing auth and schema routing.`,
    },
    {
        slug: "Raft_Protocol",
        title: "Raft Protocol",
        summary: "Leader-based consensus algorithm separating leader election, log replication, and safety invariants.",
        categories: ["Implementations", "Distributed Systems"],
        nodeKey: "impl:raft",
        entityKind: "implementation",
        entryPointTier: 1,
        sliceTags: ["implementation"],
        body: `## Overview
Raft ensures every replicated node executes the exact same sequence of commands once committed by a quorum.

> [!WARNING]
> Asymmetric network partitions can trigger unnecessary leader churn unless Pre-Vote extensions are enabled.`,
    },
    {
        slug: "LSM_Tree",
        title: "LSM-Tree",
        summary: "Log-structured merge tree buffering writes in memory and flushing sorted immutable SSTables to disk.",
        categories: ["Implementations", "Storage"],
        nodeKey: "impl:lsm-tree",
        entityKind: "implementation",
        entryPointTier: 0,
        sliceTags: ["implementation"],
        body: `## Overview
LSM-Trees excel at high-throughput random writes by converting them into sequential memtable flushes and background compactions.`,
    },
    {
        slug: "Write_Ahead_Log",
        title: "Write-Ahead Log",
        summary: "Append-only sequential journal recording state transitions before mutating primary index structures.",
        categories: ["Implementations", "Storage"],
        nodeKey: "impl:wal",
        entityKind: "subsystem",
        entryPointTier: 0,
        sliceTags: ["implementation"],
        body: `## Overview
Every durable mutation writes a checksummed record to the WAL before acknowledging success to clients.`,
    },
    {
        slug: "Distributed_Tracing",
        title: "Distributed Tracing",
        summary: "Context propagation format linking spans across RPC boundaries with shared trace IDs.",
        categories: ["Cloud & Interop", "Operations"],
        nodeKey: "cloud:tracing",
        entityKind: "cloud_service",
        entryPointTier: 1,
        sliceTags: ["cloud_interop"],
        body: `## Overview
W3C Trace Context propagates \`traceparent\` headers across HTTP and gRPC services so latency bottlenecks appear immediately.`,
    },
    {
        slug: "API_Gateway",
        title: "API Gateway",
        summary: "Single ingress proxy handling TLS termination, JWT verification, quota limits, and canary splits.",
        categories: ["Cloud & Interop", "Networking"],
        nodeKey: "cloud:api-gateway",
        entityKind: "cloud_service",
        entryPointTier: 0,
        sliceTags: ["cloud_interop"],
        body: `## Overview
Decouples edge security policies from internal business services and publishes trace spans automatically.`,
    },
    {
        slug: "Designing_Data_Intensive_Refs",
        title: "Core Reference Index",
        summary: "Curated bibliography of papers, RFCs, and open benchmarks covering consensus and storage.",
        categories: ["Sources"],
        nodeKey: "src:core-refs",
        entityKind: "source_repo",
        entryPointTier: 1,
        sliceTags: ["sources"],
        body: `## Primary References
- Raft extended paper (Ongaro & Ousterhout)
- W3C Trace Context specification
- SQLite Write-Ahead Logging internals`,
    },
];
const DEMO_EDGES = [
    ["abs:consensus", "impl:raft", "implements", 1],
    ["abs:storage", "impl:lsm-tree", "implements", 1],
    ["abs:storage", "impl:wal", "contains", 1],
    ["abs:observability", "cloud:tracing", "implements", 1],
    ["abs:ingress", "cloud:api-gateway", "implements", 1],
    ["impl:raft", "impl:wal", "depends_on", 0],
    ["impl:lsm-tree", "impl:wal", "depends_on", 0],
    ["cloud:api-gateway", "cloud:tracing", "depends_on", 0],
    ["src:core-refs", "abs:consensus", "documents", 1],
    ["src:core-refs", "impl:lsm-tree", "documents", 1],
];
/** Idempotent brand-neutral seed for the GraphWiki Demo Wiki (Atlas Systems Wiki). */
export function seedDemoDatabase(db) {
    const existing = db.prepare("SELECT COUNT(*) AS c FROM pages").get().c;
    if (existing > 0)
        return;
    const graph = new GraphRepository(db);
    const fed = new FederationService(db);
    // Default slice definitions are seeded brand-neutrally by GRAPHWIKI_SCHEMA_SQL.
    for (const p of DEMO_PAGES) {
        const rendered = renderWikiMarkup(p.body);
        const ins = db
            .prepare("INSERT INTO pages (title, full_title, slug, rendered_html, rendered_toc_json, plain_text, categories_json, summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .run(p.title, p.title, p.slug, rendered.html, JSON.stringify(rendered.toc), rendered.plainText, JSON.stringify(p.categories), p.summary);
        const pageId = Number(ins.lastInsertRowid);
        const rev = db
            .prepare("INSERT INTO revisions (page_id, raw_content, summary, author_name, source_kind, size_bytes) VALUES (?, ?, ?, ?, ?, ?)")
            .run(pageId, p.body, "Initial demo seed", "atlas-seed", "seed", Buffer.byteLength(p.body));
        db.prepare("UPDATE pages SET latest_rev_id = ? WHERE id = ?").run(rev.lastInsertRowid, pageId);
        db.prepare("INSERT INTO pages_fts (slug, title, categories, body) VALUES (?, ?, ?, ?)").run(p.slug, p.title, JSON.stringify(p.categories), rendered.plainText);
        fed.ensurePageIdentity(pageId, p.slug);
        graph.upsertNode({
            nodeKey: p.nodeKey,
            pageId,
            entityKind: p.entityKind,
            displayName: p.title,
            summary: p.summary,
            entryPointTier: p.entryPointTier ?? 0,
            sliceTags: p.sliceTags ?? [],
        });
    }
    for (const [from, to, edgeType, rootEligible] of DEMO_EDGES) {
        graph.addEdge({ fromNodeKey: from, toNodeKey: to, edgeType, rootEligible: Boolean(rootEligible) });
    }
    const raft = graph.getNodeByKey("impl:raft");
    const wal = graph.getNodeByKey("impl:wal");
    if (raft) {
        graph.addClaim({
            nodeId: raft.id,
            pageId: raft.page_id,
            scopeKey: "raft-v2",
            scopeLabel: "Production Cluster v2.4",
            claimSummary: "Pre-Vote prevents split-brain leader disruptions during transient asymmetric network links.",
            verificationStatus: "verified",
            authorName: "atlas-sre",
            authorTier: "maintainer",
        });
    }
    if (wal) {
        graph.addClaim({
            nodeId: wal.id,
            pageId: wal.page_id,
            scopeKey: "wal-fsync",
            scopeLabel: "NVMe Baseline",
            claimSummary: "Group-commit batching cuts fsync overhead by ~60% at p99 under concurrent appends.",
            verificationStatus: "observed",
            authorName: "storage-lab",
            authorTier: "community",
        });
    }
}
