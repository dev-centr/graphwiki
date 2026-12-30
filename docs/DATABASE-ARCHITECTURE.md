# Database Architecture: SQLite / Turso Adjacency vs. Dedicated Graph Databases

**Recommendation:** Use **relational adjacency tables (`graph_nodes` / `graph_edges`) on SQLite, Turso (libSQL), or Cloudflare D1** as the default and primary storage engine. Reserve a dedicated native graph database (such as embedded Kuzu, FalkorDB, Neo4j, or SurrealDB) as an **opt-in `GraphStore` accelerator** only when a wiki grows past the deep-traversal crossover point (100k+ nodes, frequent 5+ hop pathfinding, or live PageRank/community analytics).

For typical documentation, community, and organization wikis (hundreds to tens of thousands of articles), adding a separate graph database server is usually a **deoptimization**: it adds a network round-trip on every article render, breaks single-database ACID transactions, introduces dual-DB write drift, and replaces serverless edge storage with an always-on RAM-heavy server.

## How GraphWiki actually queries the graph

Every hot-path query in [`src/core/graph.ts`](../src/core/graph.ts) is shallow and index-friendly:

1. **1-hop article ego-graph (`getEgoGraph(nodeKey)`):** Fetches immediate inbound and outbound neighbors for the *Connected Articles* panel using two composite B-tree index lookups:
   - `idx_graph_edges_from(from_node_id, edge_type)`
   - `idx_graph_edges_to(to_node_id, edge_type)`
   Because `graph_nodes`, `graph_edges`, `pages`, `pages_fts` (FTS5), and `claim_provenance` live in the **same SQLite/libSQL/D1 database**, an article page loads with zero cross-service network hops (**< 1 ms** locally on `node:sqlite`, **~1–5 ms** on Turso/D1).
2. **Bounded slice hierarchies (`getSliceTree(sliceSlug)`):** Projects `slice_definitions` over filtered edge types up to **depth ≤ 4**. Slice trees are small, read-heavy, and trivially edge/HTTP-cacheable (`Cache-Control` / stale-while-revalidate).
3. **Atomic single-DB writes:** Saving a page revision, updating FTS5 full-text search, upserting graph nodes/edges, recording `claim_provenance`, and completing OAuth signups (`oauth_pending_signups`) all execute inside one ACID database boundary.

## The dual-DB tax (why a separate graph DB slows down typical wikis)

| Cost / Risk | Single-DB SQLite / Turso / D1 (Default) | Separate Graph DB Server |
| --- | --- | --- |
| **Network hop per article view** | **0 extra hops** — same DB as `pages` & FTS5 | **+1–2 extra RTTs** + serialization per render |
| **Write consistency** | Single ACID transaction (`BEGIN`/`COMMIT`) | Dual-write drift between SQL/FTS5 and graph server |
| **Edge deployment** | Native Cloudflare Workers + D1, Turso replicas, zero cold starts | Cannot run inside Workers isolates; loses edge locality |
| **Hosting footprint** | Serverless / free-tier to low $/mo | Always-on stateful RAM server (~$65–$500+/mo managed) |
| **Backups & portability** | Plain-text snapshot + single SQLite file / `schema.sql` | Two coordinated backups and schema migrations |

## Backend comparison matrix

| Workload / Dimension | SQLite / Turso / D1 Adjacency (Default) | Embedded Graph DB (e.g., Kuzu) | Remote Native Graph DB (Neo4j / FalkorDB) | Multi-Model DB (e.g., SurrealDB) |
| --- | --- | --- | --- | --- |
| **1-hop *Connected Articles*** | **Fastest end-to-end** (B-tree index, 0 extra RTT) | Very fast in-process (Node/VPS only) | Slower on small graphs (network hop overhead) | Good, but new query/ops surface |
| **Depth ≤ 4 slice trees** | **Fast & cacheable** (sub-5 ms typical) | Fast | Fast | Fast |
| **5+ hop shortest path / subgraph** | Moderate (recursive CTEs work up to ~10k–50k nodes) | **Very fast** (columnar factorized joins) | **Best** (index-free adjacency) | Good |
| **Graph analytics (PageRank, centrality)** | Run offline/batch into SQL table | **Strong** | **Strong** | Partial |
| **Serverless / Edge (Workers, Netlify)** | **Native (D1 & Turso/libSQL)** | No (native binary, local disk) | HTTP/Bolt only (adds latency) | Managed/HTTP only |
| **Ops complexity** | **Lowest** — one DB, built-in FTS5 | Low–medium (local file sync) | High (separate cluster, backups, RAM tuning) | Medium–high |

## Architecture: single-DB default vs. optional dual-model

```mermaid
flowchart LR
  subgraph A["Path A — Single-Model Relational Default (Recommended)"]
    direction LR
    ReqA["Reader / API Request"] --> CoreA["GraphWiki Core"]
    CoreA --> DbA["DbAdapter (SQLite / Turso / D1)\npages + pages_fts + graph_nodes\n+ graph_edges + auth + sessions"]
  end

  subgraph B["Path B — Connected Dual-Model (Opt-In for 100k+ Nodes / 5+ Hops)"]
    direction LR
    ReqB["Reader / API Request"] --> CoreB["GraphWiki Core"]
    CoreB -->|"Canonical ACID writes,\narticles, FTS5, auth"| DbB["Model 1 — Relational Truth\nDbAdapter (SQLite / Turso / D1)"]
    CoreB -->|"Deep traversals &\ngraph analytics"| GraphB["Model 2 — Connected Graph Projection\nGraphStore (Kuzu / FalkorDB / Neo4j / SurrealDB)"]
    DbB -. "node_key / page_uuid\nsync & deterministic rebuild" .-> GraphB
  end
```

## Supporting both models cleanly (`DbAdapter` + optional `GraphStore`)

Yes — GraphWiki can support both models without forcing the dual-DB tax on normal instances:

- **Canonical source of truth (`DbAdapter`):** Articles, revisions, FTS5 search, users/sessions, OAuth pending signups, Demo Admin workspaces (`demo_sessions`), federation state, and plain-text backups **always** live in SQLite / Turso / D1.
- **Pluggable graph projection (`GraphStore`):** Keep a small, optional interface that defaults to the built-in SQL adjacency implementation:

```ts
export interface GraphStore {
  upsertNode(node: GraphNodeInput): Promise<GraphNodeView>;
  addEdge(edge: GraphEdgeInput): Promise<void>;
  getEgoGraph(nodeKey: string): Promise<EgoGraphResult | null>;
  getSliceTree(sliceSlug: string): Promise<SliceTreeResult | null>;
  /** Optional acceleration implemented only by native graph backends. */
  findShortestPath?(fromNodeKey: string, toNodeKey: string, maxDepth?: number): Promise<string[]>;
}
```

When a native graph backend is enabled, the SQL database remains the **authoritative ledger** (and backup source). If the secondary graph store is ever rebuilt or swapped, it can be re-projected deterministically from `graph_nodes` and `graph_edges` (or from `graph/relationships.json` inside a plain-text backup snapshot).

## When a real graph DB actually becomes a value proposition (crossover thresholds)

Use the signals below to decide when attaching a native graph database stops being a deoptimization and starts paying for its operational cost:

| Signal | Stay on SQLite / Turso / D1 (Default) | Real Graph Becomes a Value Prop |
| --- | --- | --- |
| **Scale & density** | `< 50k` nodes / `< 250k` edges (`50k–100k` is a gray zone where good indexes + caching often still win) | **`100k+` nodes, `1M+` edges, or dense hub graphs** (avg degree `> 20–50`) where recursive CTE join fan-out degrades |
| **Traversal depth** | `1–2` hops (ego-graph, backlinks) and bounded `≤ 4` hops (cached slice trees) | **Frequent `5+` hop traversals**, variable-length path queries (`A -[*]-> B`), or shortest-path / blast-radius chains |
| **Query shapes** | Article CRUD, FTS5 full-text search, shallow *Connected Articles* panels | **Multi-hop subgraph pattern matching** (e.g., motif/triangle queries across provenance & entities) and **interactive graph algorithms** (PageRank, betweenness centrality, community detection, path enumeration) |
| **Freshness & latency budget** | Occasional analytics that can run nightly/batch into a SQL metrics table | **Interactive, sub-50 ms p95 deep traversals** under continuous live edits |
| **Operational break-even** | Edge/serverless single-DB simplicity (Cloudflare Workers + D1, zero cold starts, low $/mo) | Workloads where deep-query gains justify an embedded native binary (**start with embedded Kuzu** in-process on Node/VPS to avoid network RTTs) or a dedicated graph cluster (**FalkorDB, Neo4j, SurrealDB**) |

> **Practical rule of thumb:** Do not guess early — benchmark your actual query shapes. If you cross these thresholds on a Node/VPS host, **embedded Kuzu** is the lowest-friction first step because it runs in-process without adding a separate network-hop server. Move to a remote cluster (FalkorDB, Neo4j, or SurrealDB) only when multiple app servers must share one mutable graph or you need distributed graph scale.

## Strategy option: add a graph as a connected second model (no rip-and-replace)

You do **not** have to migrate off your relational database to get real graph performance. GraphWiki explicitly supports three deployment strategies:

1. **Single-model relational (Default):** SQLite / Turso / D1 only — fastest end-to-end and simplest to operate for ~99% of wikis.
2. **Connected dual-model (Recommended upgrade path):** Keep **Model 1** (SQLite / Turso / D1) as the canonical relational system of record, and **attach Model 2** (embedded Kuzu, FalkorDB, Neo4j, or SurrealDB) as a connected secondary graph model linked directly to Model 1.
3. **Full graph-first migration (Rarely recommended for wikis):** Moving article text, FTS5 search, and auth into a graph DB adds hosting cost and loses single-file portability and edge reads.

### How Model 1 and Model 2 connect cleanly

- **Shared stable keys:** Every node in Model 2 carries Model 1's canonical `node_key` / `page_uuid` (and optional `revision_id`), so relationships in the graph always resolve unambiguously back to relational rows.
- **One-way write projection (no split-brain):** All edits commit atomically to Model 1 first (`pages`, `pages_fts`, `graph_nodes`, `graph_edges`), then sync/project to Model 2 via write hooks or an outbox. Model 2 is never the sole owner of article text, history, or auth.
- **Query-shape routing + relational hydration:** 95%+ of traffic (article reads, FTS5 search, 1-hop *Connected Articles*, auth) stays zero-hop on Model 1. Deep multi-hop queries hit Model 2 and return matching `node_key`s, which then hydrate titles, snippets, and permissions from Model 1.
- **Zero-risk adoption, swap, or rollback:** Start on SQLite/Turso today, attach Model 2 later with zero content migration, rebuild Model 2 deterministically from `graph_nodes`/`graph_edges` (or `graph/relationships.json` inside a plain-text backup), swap Kuzu ↔ FalkorDB / Neo4j / SurrealDB freely, or disable Model 2 cleanly at any time.

## Current implementation status

- [`src/core/db-adapter.ts`](../src/core/db-adapter.ts) defines and exports the async `DbAdapter` interface plus `createD1Adapter`, `createLibSqlAdapter`, and `createNodeSqliteAdapter`.
- Core modules (`src/core/api.ts`, `src/core/graph.ts`, `src/core/auth.ts`, `src/core/demo-overlay.ts`, etc.) and `apps/demo/src/server/db.ts` currently still call synchronous `node:sqlite` (`DatabaseSync`) directly. Completing the migration from sync `DatabaseSync` to async `DbAdapter` is the prerequisite for running `apps/demo` directly on Turso/libSQL or Cloudflare D1 without a local SQLite file, and for adding optional async `GraphStore` backends.
