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
  subgraph A["Path A — Single-DB Edge Architecture (Recommended Default)"]
    direction LR
    ReqA["Reader / API Request"] --> CoreA["GraphWiki Core"]
    CoreA --> DbA["DbAdapter (SQLite / Turso / D1)\npages + pages_fts + graph_nodes\n+ graph_edges + auth + sessions"]
  end

  subgraph B["Path B — Dual-Model (Opt-In for 100k+ Nodes / 5+ Hop Queries)"]
    direction LR
    ReqB["Reader / API Request"] --> CoreB["GraphWiki Core"]
    CoreB -->|"Canonical ACID writes,\narticles, FTS5, auth"| DbB["DbAdapter (SQLite / Turso / D1)"]
    CoreB -->|"Deep traversals &\ngraph analytics"| GraphB["Optional GraphStore\n(Kuzu / FalkorDB / Neo4j / SurrealDB)"]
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

## When to stay on SQLite / Turso / D1 vs. add a `GraphStore`

- **Stay on SQLite / Turso / D1 (Default):** Up to ~50k–100k nodes, mostly 1-hop *Connected Articles* and depth-≤4 slice trees, edge/serverless hosting (Cloudflare Workers, Netlify, Vercel), or single-box simplicity.
- **Consider attaching a `GraphStore`:** 100k+ nodes and 1M+ edges, interactive 5+ hop pathfinding or pattern queries, or live graph-science algorithms that outgrow periodic batch computation.

## Current implementation status

- [`src/core/db-adapter.ts`](../src/core/db-adapter.ts) defines and exports the async `DbAdapter` interface plus `createD1Adapter`, `createLibSqlAdapter`, and `createNodeSqliteAdapter`.
- Core modules (`src/core/api.ts`, `src/core/graph.ts`, `src/core/auth.ts`, `src/core/demo-overlay.ts`, etc.) and `apps/demo/src/server/db.ts` currently still call synchronous `node:sqlite` (`DatabaseSync`) directly. Completing the migration from sync `DatabaseSync` to async `DbAdapter` is the prerequisite for running `apps/demo` directly on Turso/libSQL or Cloudflare D1 without a local SQLite file, and for adding optional async `GraphStore` backends.
