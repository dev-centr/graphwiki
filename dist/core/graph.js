function parseJson(raw, fallback) {
    if (!raw)
        return fallback;
    try {
        return JSON.parse(raw);
    }
    catch {
        return fallback;
    }
}
function toNodeView(row) {
    return {
        id: Number(row.id),
        node_key: String(row.node_key),
        page_id: row.page_id != null ? Number(row.page_id) : null,
        entity_kind: row.entity_kind,
        display_name: String(row.display_name),
        summary: String(row.summary || ""),
        entry_point_tier: Number(row.entry_point_tier || 0),
        slice_tags: parseJson(row.slice_tags_json, []),
        metadata: parseJson(row.metadata_json, {}),
        page_slug: row.page_slug ? String(row.page_slug) : null,
        page_title: row.page_title ? String(row.page_title) : null,
        page_hidden: Number(row.page_hidden) === 1,
    };
}
export class GraphRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    upsertNode(input) {
        const now = new Date().toISOString();
        this.db
            .prepare(`INSERT INTO graph_nodes (node_key, page_id, entity_kind, display_name, summary, entry_point_tier, slice_tags_json, metadata_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(node_key) DO UPDATE SET
           page_id = COALESCE(excluded.page_id, graph_nodes.page_id),
           entity_kind = excluded.entity_kind,
           display_name = excluded.display_name,
           summary = excluded.summary,
           entry_point_tier = excluded.entry_point_tier,
           slice_tags_json = excluded.slice_tags_json,
           metadata_json = excluded.metadata_json,
           updated_at = excluded.updated_at`)
            .run(input.nodeKey.trim(), input.pageId ?? null, input.entityKind, input.displayName.trim(), input.summary ?? "", input.entryPointTier ? 1 : 0, JSON.stringify(input.sliceTags ?? []), JSON.stringify(input.metadata ?? {}), now, now);
        return this.getNodeByKey(input.nodeKey.trim());
    }
    getNodeByKey(nodeKey) {
        const row = this.db
            .prepare(`SELECT gn.*, p.slug AS page_slug, p.full_title AS page_title, COALESCE(p.is_hidden, 0) AS page_hidden
         FROM graph_nodes gn LEFT JOIN pages p ON p.id = gn.page_id
         WHERE gn.node_key = ?`)
            .get(nodeKey);
        return row ? toNodeView(row) : null;
    }
    getNodeByPageId(pageId) {
        const row = this.db
            .prepare(`SELECT gn.*, p.slug AS page_slug, p.full_title AS page_title, COALESCE(p.is_hidden, 0) AS page_hidden
         FROM graph_nodes gn LEFT JOIN pages p ON p.id = gn.page_id
         WHERE gn.page_id = ? LIMIT 1`)
            .get(pageId);
        return row ? toNodeView(row) : null;
    }
    listNodes(opts = {}) {
        const conds = [];
        const params = [];
        if (opts.kind) {
            conds.push("gn.entity_kind = ?");
            params.push(opts.kind);
        }
        if (opts.tier !== undefined) {
            conds.push("gn.entry_point_tier = ?");
            params.push(opts.tier);
        }
        if (!opts.includeHidden) {
            conds.push("(p.id IS NULL OR COALESCE(p.is_hidden, 0) = 0)");
        }
        const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
        params.push(Math.min(Math.max(opts.limit ?? 500, 1), 1000));
        const rows = this.db
            .prepare(`SELECT gn.*, p.slug AS page_slug, p.full_title AS page_title, COALESCE(p.is_hidden, 0) AS page_hidden
         FROM graph_nodes gn LEFT JOIN pages p ON p.id = gn.page_id
         ${where}
         ORDER BY gn.entry_point_tier DESC, gn.display_name ASC LIMIT ?`)
            .all(...params);
        return rows.map(toNodeView);
    }
    addEdge(input) {
        const from = this.getNodeByKey(input.fromNodeKey);
        const to = this.getNodeByKey(input.toNodeKey);
        if (!from || !to)
            throw new Error(`Edge endpoints must exist (${input.fromNodeKey} -> ${input.toNodeKey})`);
        this.db
            .prepare(`INSERT INTO graph_edges (from_node_id, to_node_id, edge_type, root_eligible, directionality, label, weight)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(from_node_id, to_node_id, edge_type) DO UPDATE SET
           root_eligible = excluded.root_eligible,
           directionality = excluded.directionality,
           label = excluded.label,
           weight = excluded.weight`)
            .run(from.id, to.id, input.edgeType, input.rootEligible === false ? 0 : 1, input.directionality === "bidirectional" ? "bidirectional" : "directed", input.label ?? "", input.weight ?? 0);
    }
    listSlices() {
        const rows = this.db.prepare("SELECT * FROM slice_definitions ORDER BY sort_order ASC, name ASC").all();
        return rows.map((r) => ({
            id: Number(r.id),
            slug: String(r.slug),
            name: String(r.name),
            description: String(r.description),
            edge_types: parseJson(r.edge_types_json, []),
            root_kinds: parseJson(r.root_kinds_json, []),
            include_contextual: Boolean(r.include_contextual),
            sort_order: Number(r.sort_order),
        }));
    }
    upsertSlice(input) {
        const slug = input.slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
        if (!slug)
            throw new Error("Invalid slice slug");
        const name = input.name.trim();
        if (!name)
            throw new Error("Slice name is required");
        const edgeTypes = Array.from(new Set(input.edgeTypes.map((e) => e.trim()).filter(Boolean)));
        const rootKinds = Array.from(new Set(input.rootKinds.map((k) => k.trim()).filter(Boolean)));
        this.db
            .prepare(`INSERT INTO slice_definitions (slug, name, description, edge_types_json, root_kinds_json, include_contextual, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           description = excluded.description,
           edge_types_json = excluded.edge_types_json,
           root_kinds_json = excluded.root_kinds_json,
           include_contextual = excluded.include_contextual,
           sort_order = excluded.sort_order`)
            .run(slug, name, input.description?.trim() ?? "", JSON.stringify(edgeTypes), JSON.stringify(rootKinds), input.includeContextual ? 1 : 0, Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 10);
        return this.listSlices().find((s) => s.slug === slug);
    }
    deleteSlice(slug) {
        const info = this.db.prepare("DELETE FROM slice_definitions WHERE slug = ?").run(slug.trim().toLowerCase());
        return Number(info.changes || 0) > 0;
    }
    getSliceTree(sliceSlug) {
        const slices = this.listSlices();
        const slice = slices.find((s) => s.slug === sliceSlug);
        if (!slice)
            return null;
        const nodes = this.listNodes({ limit: 1000 });
        const nodeById = new Map();
        for (const n of nodes)
            nodeById.set(n.id, n);
        const allEdges = this.db.prepare("SELECT * FROM graph_edges ORDER BY weight DESC, id ASC").all();
        const allowedTypes = new Set(slice.edge_types);
        const activeEdges = [];
        let hiddenContextualEdgeCount = 0;
        for (const e of allEdges) {
            if (!allowedTypes.has(e.edge_type)) {
                if (!e.root_eligible)
                    hiddenContextualEdgeCount++;
                continue;
            }
            if (!slice.include_contextual && !e.root_eligible) {
                hiddenContextualEdgeCount++;
                continue;
            }
            activeEdges.push(e);
        }
        const outgoing = new Map();
        const hasParent = new Set();
        for (const e of activeEdges) {
            const list = outgoing.get(Number(e.from_node_id)) ?? [];
            list.push(e);
            outgoing.set(Number(e.from_node_id), list);
            hasParent.add(Number(e.to_node_id));
        }
        const rootKinds = new Set(slice.root_kinds);
        let rootCandidates = nodes.filter((n) => {
            if (n.entry_point_tier !== 1)
                return false;
            if (rootKinds.size > 0 && !rootKinds.has(n.entity_kind))
                return false;
            if (hasParent.has(n.id) && !slice.include_contextual)
                return false;
            return true;
        });
        if (rootCandidates.length === 0) {
            rootCandidates = nodes.filter((n) => n.entry_point_tier === 1 && (rootKinds.size === 0 || rootKinds.has(n.entity_kind)));
        }
        if (rootCandidates.length === 0) {
            rootCandidates = nodes.filter((n) => (rootKinds.size === 0 || rootKinds.has(n.entity_kind)) && outgoing.has(n.id) && !hasParent.has(n.id));
        }
        const seen = new Set();
        const build = (node, edgeType, edgeLabel, ancestors, depth) => {
            seen.add(node.id);
            const nextAnc = new Set(ancestors);
            nextAnc.add(node.id);
            const children = [];
            if (depth < 4) {
                for (const e of outgoing.get(node.id) ?? []) {
                    const toId = Number(e.to_node_id);
                    if (nextAnc.has(toId))
                        continue;
                    const target = nodeById.get(toId);
                    if (!target)
                        continue;
                    children.push(build(target, e.edge_type, String(e.label || ""), nextAnc, depth + 1));
                }
            }
            return { node, edge_type_from_parent: edgeType, edge_label: edgeLabel, children };
        };
        const roots = rootCandidates.map((n) => build(n, null, "", new Set(), 0));
        return {
            slice,
            roots,
            hiddenContextualEdgeCount,
            totalNodesInSlice: seen.size,
            totalEdgesInGraph: allEdges.length,
        };
    }
    getEgoGraph(nodeKey) {
        const focus = this.getNodeByKey(nodeKey);
        if (!focus || focus.page_hidden)
            return null;
        const nodes = this.listNodes({ limit: 1000 });
        const nodeById = new Map();
        for (const n of nodes)
            nodeById.set(n.id, n);
        const outRows = this.db
            .prepare("SELECT * FROM graph_edges WHERE from_node_id = ? ORDER BY edge_type ASC, weight DESC, id ASC")
            .all(focus.id);
        const inRows = this.db
            .prepare("SELECT * FROM graph_edges WHERE to_node_id = ? ORDER BY edge_type ASC, weight DESC, id ASC")
            .all(focus.id);
        const outbound = [];
        for (const e of outRows) {
            const neighbor = nodeById.get(Number(e.to_node_id));
            if (!neighbor)
                continue;
            outbound.push({
                edge_id: Number(e.id),
                edge_type: e.edge_type,
                direction: "outbound",
                directionality: e.directionality === "bidirectional" ? "bidirectional" : "directed",
                root_eligible: Boolean(e.root_eligible),
                label: String(e.label || ""),
                neighbor,
            });
        }
        const inbound = [];
        for (const e of inRows) {
            const neighbor = nodeById.get(Number(e.from_node_id));
            if (!neighbor)
                continue;
            inbound.push({
                edge_id: Number(e.id),
                edge_type: e.edge_type,
                direction: "inbound",
                directionality: e.directionality === "bidirectional" ? "bidirectional" : "directed",
                root_eligible: Boolean(e.root_eligible),
                label: String(e.label || ""),
                neighbor,
            });
        }
        const groupedByType = {};
        for (const item of [...outbound, ...inbound]) {
            groupedByType[item.edge_type] = groupedByType[item.edge_type] ?? [];
            groupedByType[item.edge_type].push(item);
        }
        const claims = this.listClaims({ nodeId: focus.id, pageId: focus.page_id ?? undefined });
        return { focus, outbound, inbound, groupedByType, claims };
    }
    addClaim(input) {
        const info = this.db
            .prepare(`INSERT INTO claim_provenance
         (page_id, node_id, claim_summary, scope_key, scope_label, verification_status, reproducible_snippet, source_url, author_name, author_tier, observed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(input.pageId ?? null, input.nodeId ?? null, input.claimSummary.trim(), input.scopeKey.trim(), input.scopeLabel ?? input.scopeKey.trim(), input.verificationStatus ?? "observed", input.reproducibleSnippet ?? "", input.sourceUrl ?? "", input.authorName ?? "Anonymous", input.authorTier ?? "community", input.observedAt ?? new Date().toISOString().slice(0, 10));
        return this.db.prepare("SELECT * FROM claim_provenance WHERE id = ?").get(Number(info.lastInsertRowid));
    }
    listClaims(filter = {}) {
        const conds = [];
        const params = [];
        if (filter.pageId && filter.nodeId) {
            conds.push("(page_id = ? OR node_id = ?)");
            params.push(filter.pageId, filter.nodeId);
        }
        else if (filter.pageId) {
            conds.push("page_id = ?");
            params.push(filter.pageId);
        }
        else if (filter.nodeId) {
            conds.push("node_id = ?");
            params.push(filter.nodeId);
        }
        if (filter.scopeKey) {
            conds.push("scope_key = ?");
            params.push(filter.scopeKey);
        }
        const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
        params.push(Math.min(Math.max(filter.limit ?? 100, 1), 500));
        return this.db
            .prepare(`SELECT * FROM claim_provenance ${where} ORDER BY observed_at DESC, id DESC LIMIT ?`)
            .all(...params);
    }
    listBadges() {
        return this.db
            .prepare("SELECT * FROM user_badges ORDER BY reputation_score DESC, author_name ASC")
            .all();
    }
}
