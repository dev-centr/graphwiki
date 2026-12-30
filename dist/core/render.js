import { normalizePageMetadata, parseAuthorCredit, parseKeywords, } from "./metadata.js";
export function escapeHtml(raw) {
    return raw
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function headingId(text) {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "section";
}
function sanitizeSafeUrl(url) {
    const t = url.trim();
    if (/^(https?:\/\/|\/|#)/i.test(t))
        return t;
    return "";
}
function parseSimpleYamlFrontmatter(block) {
    const meta = {};
    const categories = new Set();
    const lines = block.replace(/\r\n/g, "\n").split("\n");
    const unquote = (v) => {
        const t = v.trim();
        if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
            return t.slice(1, -1).replace(/\\(["'\\])/g, "$1").trim();
        }
        return t;
    };
    const parseListVal = (raw) => {
        const t = raw.trim();
        if (t.startsWith("[") && t.endsWith("]")) {
            return t.slice(1, -1).split(",").map(unquote).filter(Boolean);
        }
        return t.split(",").map(unquote).filter(Boolean);
    };
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim() || line.trim().startsWith("#"))
            continue;
        const m = line.match(/^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/);
        if (!m)
            continue;
        const key = m[1].toLowerCase();
        const val = m[2].trim();
        let listItems = null;
        if (!val) {
            listItems = [];
            while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) {
                i++;
                listItems.push(unquote(lines[i].replace(/^\s*-\s+/, "")));
            }
            if (!listItems.length)
                listItems = null;
        }
        const cleanVal = unquote(val);
        switch (key) {
            case "description":
                meta.description = cleanVal;
                break;
            case "audience":
            case "page-audience":
                meta.audience = cleanVal;
                break;
            case "usage_context":
            case "usagecontext":
            case "page-usage-context":
                meta.usageContext = cleanVal;
                break;
            case "status":
            case "page-status":
                meta.status = cleanVal;
                break;
            case "diataxis":
            case "page-diataxis":
                meta.diataxis = cleanVal;
                break;
            case "doc_type":
            case "doctype":
            case "page-doc-type":
                meta.docType = cleanVal;
                break;
            case "keywords":
            case "tags":
            case "page-keywords":
                meta.keywords = parseKeywords([...(meta.keywords || []), ...(listItems ?? parseListVal(val))]);
                break;
            case "categories":
            case "category":
            case "page-categories":
                for (const c of listItems ?? parseListVal(val))
                    categories.add(c);
                break;
            case "orig_author":
            case "origauthor":
            case "page-orig-author":
            case "author": {
                const c = parseAuthorCredit(cleanVal);
                if (c)
                    meta.origAuthor = c;
                break;
            }
            case "last_author":
            case "lastauthor":
            case "page-last-author": {
                const c = parseAuthorCredit(cleanVal);
                if (c)
                    meta.lastAuthor = c;
                break;
            }
            case "created":
            case "orig_created_at":
            case "page-created":
                meta.origCreatedAt = cleanVal;
                break;
            case "last_edited":
            case "page-last-edited":
                meta.lastEditedAt = cleanVal;
                break;
            case "canonical_docs_url":
            case "canonicaldocsurl":
            case "page-canonical-docs-url":
                meta.canonicalDocsUrl = cleanVal;
                break;
            default: break;
        }
    }
    return { metadata: normalizePageMetadata(meta), categories: Array.from(categories) };
}
function parseSdlProps(raw) {
    const out = {};
    const re = /([A-Za-z_][A-Za-z0-9_-]*)\s*(?:=\s*|\s+)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^\s\],]+)/g;
    let m;
    while ((m = re.exec(raw))) {
        let val = m[2];
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1).replace(/\\(["'\\])/g, "$1");
        }
        out[m[1]] = val;
    }
    return out;
}
function parseSdlList(raw) {
    const items = [];
    const re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^,\s]+)/g;
    let m;
    while ((m = re.exec(raw))) {
        const val = (m[1] ?? m[2] ?? m[3] ?? "").trim();
        if (val)
            items.push(val);
    }
    return items;
}
function parseSdlFrontmatter(block) {
    const meta = {};
    const categories = new Set();
    const vars = new Map();
    const lines = block.replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//"))
            continue;
        const blk = trimmed.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s*\{\s*(.*)$/);
        if (blk) {
            const key = blk[1].toLowerCase();
            let body = blk[2];
            if (!body.includes("}")) {
                const parts = [body];
                i++;
                while (i < lines.length && !lines[i].includes("}")) {
                    parts.push(lines[i]);
                    i++;
                }
                if (i < lines.length)
                    parts.push(lines[i].slice(0, lines[i].indexOf("}")));
                body = parts.join(" ");
            }
            else {
                body = body.slice(0, body.indexOf("}"));
            }
            const props = parseSdlProps(body);
            if (key === "author" || key === "orig_author" || key === "orig-author") {
                const c = parseAuthorCredit({ name: props.name || "", harness: props.harness, model: props.model });
                if (c)
                    meta.origAuthor = c;
            }
            else if (key === "last_author" || key === "last-author") {
                const c = parseAuthorCredit({ name: props.name || "", harness: props.harness, model: props.model });
                if (c)
                    meta.lastAuthor = c;
            }
            continue;
        }
        const kv = trimmed.match(/^([A-Za-z_][A-Za-z0-9_-]*)\s+(.*)$/);
        if (!kv)
            continue;
        const key = kv[1].toLowerCase();
        const rest = kv[2].trim();
        const unquote = (s) => (s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))
            ? s.slice(1, -1).replace(/\\(["'\\])/g, "$1")
            : s;
        const val = unquote(rest);
        vars.set(kv[1], val);
        switch (key) {
            case "description":
                meta.description = val;
                break;
            case "audience":
            case "page-audience":
                meta.audience = val;
                break;
            case "usage_context":
            case "usage-context":
            case "page-usage-context":
                meta.usageContext = val;
                break;
            case "status":
            case "page-status":
                meta.status = val;
                break;
            case "diataxis":
            case "page-diataxis":
                meta.diataxis = val;
                break;
            case "doc_type":
            case "doc-type":
            case "page-doc-type":
                meta.docType = val;
                break;
            case "date":
            case "created":
            case "orig_created_at":
            case "page-created":
                meta.origCreatedAt = val;
                break;
            case "last_edited":
            case "last-edited":
            case "page-last-edited":
                meta.lastEditedAt = val;
                break;
            case "canonical_docs_url":
            case "canonical-docs-url":
            case "page-canonical-docs-url":
                meta.canonicalDocsUrl = val;
                break;
            case "orig_author":
            case "orig-author":
            case "page-orig-author": {
                const c = parseAuthorCredit(val);
                if (c)
                    meta.origAuthor = c;
                break;
            }
            case "last_author":
            case "last-author":
            case "page-last-author": {
                const c = parseAuthorCredit(val);
                if (c)
                    meta.lastAuthor = c;
                break;
            }
            case "tags":
            case "keywords":
            case "page-keywords":
                meta.keywords = parseKeywords([...(meta.keywords || []), ...parseSdlList(rest)]);
                break;
            case "categories":
            case "category":
            case "page-categories":
                for (const cat of parseSdlList(rest))
                    categories.add(cat);
                break;
            default: break;
        }
    }
    return { metadata: normalizePageMetadata(meta), categories: Array.from(categories), vars };
}
function extractPageMetaTag(src) {
    const meta = {};
    const cleaned = src.replace(/\{\{\s*Page_meta\s*\|([\s\S]*?)\}\}/gi, (_m, body) => {
        for (const part of body.split("|")) {
            const eq = part.indexOf("=");
            if (eq <= 0)
                continue;
            const key = part.slice(0, eq).trim().toLowerCase().replace(/-/g, "_");
            const val = part.slice(eq + 1).trim();
            if (!val)
                continue;
            if (key === "description")
                meta.description = val;
            else if (key === "audience")
                meta.audience = val;
            else if (key === "usage_context")
                meta.usageContext = val;
            else if (key === "status")
                meta.status = val;
            else if (key === "diataxis")
                meta.diataxis = val;
            else if (key === "doc_type")
                meta.docType = val;
            else if (key === "keywords" || key === "tags")
                meta.keywords = parseKeywords(val);
            else if (key === "orig_author") {
                const c = parseAuthorCredit(val);
                if (c)
                    meta.origAuthor = c;
            }
            else if (key === "last_author") {
                const c = parseAuthorCredit(val);
                if (c)
                    meta.lastAuthor = c;
            }
            else if (key === "created" || key === "orig_created_at")
                meta.origCreatedAt = val;
            else if (key === "last_edited")
                meta.lastEditedAt = val;
            else if (key === "canonical_docs_url")
                meta.canonicalDocsUrl = val;
        }
        return "";
    });
    return { source: cleaned, metadata: normalizePageMetadata(meta) };
}
/**
 * Multi-format, safe wiki markup renderer shared across GraphWiki skins.
 * Never allows raw script/style HTML injection; supports:
 *   - markdown (with optional YAML frontmatter)
 *   - wikitext (with optional {{Page_meta|...}})
 *   - centrmark (.cmk SDL frontmatter, ((...)) quotes, ::: directives, :: toc, @badge/@mention, [[semantic]] links)
 *   - asciidoc (:description:/:page-*:, == headings, |=== tables, [source,lang] ---- blocks)
 *   - plaintext
 * Plus federated [[Internal_Slug|Label]], [[peer:Remote_Slug|Label]], and rename-safe [[peer@uuid|Label]] links.
 */
export function renderWikiMarkup(raw, opts) {
    const model = String(opts?.contentModel || "markdown").trim().toLowerCase();
    const normalized = (raw || "").replace(/\r\n/g, "\n");
    if (model === "plaintext") {
        const html = `<pre class="wiki-plaintext"><code>${escapeHtml(normalized)}</code></pre>`;
        return {
            html,
            toc: [],
            plainText: normalized.trim(),
            internalLinks: [],
            peerLinks: [],
            isDisambiguation: false,
            hatnotes: [],
            metadata: {},
            categories: [],
        };
    }
    const toc = [];
    const internalLinks = new Set();
    const peerLinks = [];
    const categories = new Set();
    const hatnotes = [];
    let isDisambiguation = /\{\{\s*(?:disambiguation|disambig)\s*(?:\|[^}]*)?\}\}/i.test(normalized) ||
        /<!--\s*disambiguation\s*-->/i.test(normalized) ||
        /^>\s*\[!DISAMBIGUATION\]/im.test(normalized);
    let metadata = {};
    const vars = new Map();
    const renderInline = (text) => {
        const codeSpans = [];
        let safe = text.replace(/`([^`]+)`/g, (_, code) => {
            const idx = codeSpans.push(`<code>${escapeHtml(code)}</code>`) - 1;
            return `\u0000CODE${idx}\u0000`;
        });
        if (vars.size > 0) {
            safe = safe.replace(/\$\{([A-Za-z_][A-Za-z0-9_-]*)\}/g, (m, name) => vars.get(name) ?? m);
        }
        safe = escapeHtml(safe);
        // Wiki / Semantic Links: [[Target|Label]], [[peer:Slug|Label]], [[peer@uuid|Label]], [[https://...|Label]]
        safe = safe.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, rawTarget, rawLabel) => {
            const target = rawTarget.trim();
            const label = (rawLabel || target.replace(/_/g, " ")).trim();
            if (/^https?:\/\//i.test(target)) {
                const cleanUrl = sanitizeSafeUrl(target);
                return cleanUrl
                    ? `<a class="cmk-semantic-link external" href="${escapeHtml(cleanUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ↗</a>`
                    : escapeHtml(label);
            }
            if (/^Category:/i.test(target)) {
                categories.add(target.replace(/^Category:/i, "").trim());
                return "";
            }
            const atMatch = target.match(/^([a-zA-Z0-9_-]+)@([0-9a-fA-F-]{8,})$/);
            if (atMatch) {
                const prefix = atMatch[1].toLowerCase();
                const uuid = atMatch[2];
                peerLinks.push({ prefix, slug: uuid });
                const resolved = opts?.resolveRemote?.(prefix, uuid);
                if (resolved?.remoteUrl) {
                    const textLabel = rawLabel ? rawLabel.trim() : resolved.remoteTitle || uuid;
                    return `<a class="${resolved.drifted ? "wikilink-red" : "wikilink-peer"}" href="${escapeHtml(resolved.remoteUrl)}" target="_blank" rel="noopener noreferrer" title="UUID-resolved interwiki link (${escapeHtml(prefix)}@${escapeHtml(uuid)})">${escapeHtml(textLabel)} ↗</a>`;
                }
                return `<a class="wikilink-red" href="/federation" title="Unsubscribed UUID prefix ${escapeHtml(prefix)}">${escapeHtml(label)}</a>`;
            }
            const colonIdx = target.indexOf(":");
            if (colonIdx > 0 && !target.startsWith("http")) {
                const prefix = target.slice(0, colonIdx).toLowerCase();
                const remoteSlug = target.slice(colonIdx + 1).replace(/\s+/g, "_");
                peerLinks.push({ prefix, slug: remoteSlug });
                const resolved = opts?.resolveRemote?.(prefix, remoteSlug);
                if (resolved?.remoteUrl) {
                    return `<a class="${resolved.drifted ? "wikilink-red" : "wikilink-peer"}" href="${escapeHtml(resolved.remoteUrl)}" target="_blank" rel="noopener noreferrer" title="Subscribed interwiki link ${escapeHtml(prefix)}">${escapeHtml(label)} ↗</a>`;
                }
                const peerBase = opts?.peerMap?.get(prefix);
                if (peerBase) {
                    return `<a class="wikilink-peer" href="${escapeHtml(peerBase.replace(/\/$/, ""))}/wiki/${encodeURIComponent(remoteSlug)}" target="_blank" rel="noopener noreferrer" title="Interwiki link ${escapeHtml(prefix)}">${escapeHtml(label)} ↗</a>`;
                }
                return `<a class="wikilink-red" href="/federation" title="Unsubscribed prefix ${escapeHtml(prefix)}">${escapeHtml(prefix)}:${escapeHtml(label)}</a>`;
            }
            const slug = target.replace(/\s+/g, "_");
            internalLinks.add(slug);
            const exists = !opts?.knownSlugs || opts.knownSlugs.has(slug);
            return `<a class="${exists ? "" : "wikilink-red"}" href="/wiki/${encodeURIComponent(slug)}">${escapeHtml(label)}</a>`;
        });
        if (model === "centrmark") {
            safe = safe.replace(/@([A-Za-z][A-Za-z0-9_-]*)(?:\[([^\]]*)\])?(?:\(([^)]*)\))?/g, (full, name, propsRaw, body) => {
                const lower = name.toLowerCase();
                if (!propsRaw && body === undefined)
                    return full;
                const props = propsRaw ? parseSdlProps(propsRaw.replace(/&quot;/g, '"').replace(/&#39;/g, "'")) : {};
                if (lower === "badge") {
                    const color = props.color ? ` data-color="${escapeHtml(props.color)}"` : "";
                    return `<span class="cmk-badge"${color}>${body || props.label || ""}</span>`;
                }
                if (lower === "mention") {
                    const user = props.user || body || name;
                    return `<span class="cmk-mention">@${escapeHtml(user)}</span>`;
                }
                return `<span class="cmk-inline-directive" data-directive="${escapeHtml(lower)}">${body || props.label || escapeHtml(name)}</span>`;
            });
        }
        if (model === "asciidoc") {
            safe = safe.replace(/(?:link:)?(https?:\/\/[^\s\[]+)\[([^\]]*)\]/g, (_m, url, label) => {
                const cleanUrl = sanitizeSafeUrl(url);
                return cleanUrl
                    ? `<a href="${escapeHtml(cleanUrl)}" target="_blank" rel="noopener noreferrer">${label || escapeHtml(url)}</a>`
                    : label;
            });
        }
        safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, (_, label, url) => {
            const external = url.startsWith("http");
            return `<a href="${escapeHtml(url)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
        });
        safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        safe = safe.replace(/\*([^*]+)\*/g, "<em>$1</em>");
        safe = safe.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)] ?? "");
        return safe;
    };
    if (model === "centrmark") {
        let source = normalized;
        const fmMatch = source.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
        if (fmMatch) {
            const fm = parseSdlFrontmatter(fmMatch[1]);
            metadata = fm.metadata;
            for (const c of fm.categories)
                categories.add(c);
            for (const [k, v] of fm.vars.entries())
                vars.set(k, v);
            source = source.slice(fmMatch[0].length);
        }
        const ADMONITIONS = new Set(["note", "tip", "info", "warning", "caution", "important", "danger"]);
        const renderCmkBlocks = (lines, nested = false) => {
            const out = [];
            let i = 0;
            while (i < lines.length) {
                const trimmed = lines[i].trim();
                if (!trimmed) {
                    i++;
                    continue;
                }
                const fence = trimmed.match(/^(`{3,})\s*([^\s`]*)\s*$/);
                if (fence) {
                    const lang = fence[2] || "text";
                    const codeLines = [];
                    i++;
                    while (i < lines.length && lines[i].trim() !== fence[1]) {
                        codeLines.push(lines[i]);
                        i++;
                    }
                    i++;
                    out.push(`<pre data-lang="${escapeHtml(lang)}"><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
                    continue;
                }
                if (trimmed === "((") {
                    let depth = 1;
                    const inner = [];
                    i++;
                    while (i < lines.length && depth > 0) {
                        const t = lines[i].trim();
                        if (t === "((") {
                            depth++;
                            inner.push(lines[i]);
                        }
                        else if (t === "))") {
                            depth--;
                            if (depth > 0)
                                inner.push(lines[i]);
                        }
                        else
                            inner.push(lines[i]);
                        i++;
                    }
                    out.push(`<blockquote class="cmk-blockquote">${renderCmkBlocks(inner, true)}</blockquote>`);
                    continue;
                }
                const voidDir = trimmed.match(/^(:{2,})\s*([A-Za-z][A-Za-z0-9_-]*)(?:\s+(.*))?$/);
                if (voidDir && (voidDir[1].length === 2 || voidDir[2].toLowerCase() === "include" || voidDir[2].toLowerCase() === "set")) {
                    const name = voidDir[2].toLowerCase();
                    const tail = (voidDir[3] || "").trim();
                    const propsRaw = tail.startsWith("[") && tail.endsWith("]") ? tail.slice(1, -1) : tail;
                    const props = parseSdlProps(propsRaw);
                    if (name === "set") {
                        for (const [k, v] of Object.entries(props))
                            vars.set(k, v);
                    }
                    else if (name === "toc") {
                        out.push("\u0000CMK_TOC\u0000");
                    }
                    else if (name === "include") {
                        out.push(`<div class="cmk-include">Include: <code>${escapeHtml(props.file || tail || "partial")}</code></div>`);
                    }
                    i++;
                    continue;
                }
                const blkDir = trimmed.match(/^(:{3,})\s*([A-Za-z][A-Za-z0-9_-]*)(?:\s+(.*))?$/);
                if (blkDir) {
                    const colonFence = blkDir[1];
                    const name = blkDir[2].toLowerCase();
                    const tail = (blkDir[3] || "").trim();
                    const inner = [];
                    i++;
                    while (i < lines.length && lines[i].trim() !== colonFence) {
                        inner.push(lines[i]);
                        i++;
                    }
                    i++;
                    if (name === "lang") {
                        const lm = tail.match(/^([A-Za-z0-9_-]+)/);
                        out.push(`<pre class="cmk-lang-island" data-lang="${escapeHtml(lm ? lm[1] : "text")}"><code>${escapeHtml(inner.join("\n"))}</code></pre>`);
                        continue;
                    }
                    const pm = tail.match(/\[([^\]]*)\]/);
                    const props = pm ? parseSdlProps(pm[1]) : parseSdlProps(tail);
                    if (ADMONITIONS.has(name)) {
                        const warn = name === "warning" || name === "caution" || name === "danger" || name === "important";
                        const title = props.title || name.charAt(0).toUpperCase() + name.slice(1);
                        out.push(`<aside class="wiki-callout${warn ? " wiki-callout-warn" : ""} cmk-admonition cmk-admonition-${escapeHtml(name)}"><div class="cmk-admonition-title"><strong>${escapeHtml(title)}</strong></div>${renderCmkBlocks(inner, true)}</aside>`);
                    }
                    else if (name === "tabs") {
                        out.push(`<div class="cmk-tabs">${renderCmkBlocks(inner, true)}</div>`);
                    }
                    else if (name === "tab") {
                        const label = props.label || "Tab";
                        out.push(`<section class="cmk-tab" data-label="${escapeHtml(label)}"><h4 class="cmk-tab-label">${escapeHtml(label)}</h4>${renderCmkBlocks(inner, true)}</section>`);
                    }
                    else if (name === "checklist") {
                        const items = inner.map((l) => l.trim()).filter(Boolean).map((l) => {
                            const cm = l.match(/^\[([ xX\-/])\]\s+(.*)$/);
                            if (!cm)
                                return `<li>${renderInline(l)}</li>`;
                            const mark = cm[1].toLowerCase();
                            const state = mark === "x" ? "done" : mark === "-" ? "blocked" : mark === "/" ? "in-progress" : "unchecked";
                            return `<li class="cmk-check-${state}"><input type="checkbox" disabled${mark === "x" ? " checked" : ""} /> ${renderInline(cm[2])}</li>`;
                        });
                        out.push(`<ul class="cmk-checklist">${items.join("")}</ul>`);
                    }
                    else if (name === "diagram") {
                        out.push(`<figure class="cmk-diagram" data-format="${escapeHtml(props.format || "text")}"><pre><code>${escapeHtml(inner.join("\n"))}</code></pre></figure>`);
                    }
                    else {
                        out.push(`<div class="cmk-directive cmk-directive-${escapeHtml(name)}">${renderCmkBlocks(inner, true)}</div>`);
                    }
                    continue;
                }
                const hm = trimmed.match(/^(#{1,6})\s+(.+)$/);
                if (hm) {
                    const level = hm[1].length;
                    const text = hm[2].trim();
                    const id = headingId(text);
                    if (!nested && level >= 2 && level <= 4)
                        toc.push({ id, text, level });
                    out.push(`<h${level} id="${escapeHtml(id)}">${renderInline(text)}</h${level}>`);
                    i++;
                    continue;
                }
                if (/^(?:[-*+]|\d+\.)\s+/.test(trimmed)) {
                    const ordered = /^\d+\./.test(trimmed);
                    const tag = ordered ? "ol" : "ul";
                    const items = [];
                    while (i < lines.length && (ordered ? /^\d+\.\s+/.test(lines[i].trim()) : /^[-*+]\s+/.test(lines[i].trim()))) {
                        let itemHtml = renderInline(lines[i].trim().replace(/^(?:[-*+]|\d+\.)\s+/, ""));
                        i++;
                        while (i < lines.length && lines[i].trim() === "+") {
                            i++;
                            const cont = [];
                            while (i < lines.length && lines[i].trim() && lines[i].trim() !== "+" && !/^(?:[-*+]|\d+\.)\s+/.test(lines[i].trim())) {
                                cont.push(lines[i]);
                                i++;
                            }
                            if (cont.length)
                                itemHtml += `<div class="cmk-list-continuation">${renderCmkBlocks(cont, true)}</div>`;
                        }
                        items.push(`<li>${itemHtml}</li>`);
                    }
                    out.push(`<${tag}>${items.join("")}</${tag}>`);
                    continue;
                }
                if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:\-|]+\|[\s:\-|]*$/.test(lines[i + 1])) {
                    const splitRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
                    const headers = splitRow(trimmed);
                    i += 2;
                    const rows = [];
                    while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
                        rows.push(splitRow(lines[i]));
                        i++;
                    }
                    out.push(`<div class="wiki-table-wrap"><table><thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
                    continue;
                }
                const para = [];
                while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|`{3,}|\(\(|::|:::|[-*+]\s|\d+\.\s)/.test(lines[i].trim())) {
                    para.push(lines[i].trim());
                    i++;
                }
                if (para.length)
                    out.push(`<p>${renderInline(para.join(" "))}</p>`);
                else
                    i++;
            }
            return out.join("\n");
        };
        let html = renderCmkBlocks(source.split("\n"));
        if (html.includes("\u0000CMK_TOC\u0000")) {
            const tocHtml = toc.length
                ? `<nav class="cmk-toc" aria-label="Table of contents"><strong>Contents</strong><ul>${toc.map((t) => `<li><a href="#${escapeHtml(t.id)}">${escapeHtml(t.text)}</a></li>`).join("")}</ul></nav>`
                : "";
            html = html.replace("\u0000CMK_TOC\u0000", tocHtml);
        }
        const plainText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        return { html, toc, plainText, internalLinks: Array.from(internalLinks), peerLinks, isDisambiguation, hatnotes, metadata, categories: Array.from(categories) };
    }
    if (model === "asciidoc") {
        const attrs = new Map();
        const lines = normalized.split("\n");
        const out = [];
        let i = 0;
        let pendingLang = "text";
        while (i < lines.length) {
            const trimmed = lines[i].trim();
            if (!trimmed || trimmed.startsWith("//")) {
                i++;
                continue;
            }
            const am = trimmed.match(/^:([a-zA-Z0-9_-]+):\s*(.*)$/);
            if (am) {
                attrs.set(am[1], am[2]);
                i++;
                continue;
            }
            const sm = trimmed.match(/^\[source(?:\s*,\s*([^\],]+))?\]$/i);
            if (sm) {
                pendingLang = (sm[1] || "text").trim();
                i++;
                continue;
            }
            if (trimmed === "----") {
                const codeLines = [];
                i++;
                while (i < lines.length && lines[i].trim() !== "----") {
                    codeLines.push(lines[i]);
                    i++;
                }
                i++;
                out.push(`<pre data-lang="${escapeHtml(pendingLang)}"><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
                pendingLang = "text";
                continue;
            }
            const hm = trimmed.match(/^(=+)\s+(.+)$/);
            if (hm) {
                const level = Math.min(6, hm[1].length);
                const text = hm[2].trim();
                if (level === 1 && out.length === 0) {
                    i++;
                    continue;
                }
                const id = headingId(text);
                if (level >= 2 && level <= 4)
                    toc.push({ id, text, level });
                out.push(`<h${level} id="${escapeHtml(id)}">${renderInline(text)}</h${level}>`);
                i++;
                continue;
            }
            const adm = trimmed.match(/^(NOTE|TIP|WARNING|IMPORTANT|CAUTION):\s*(.+)$/);
            if (adm) {
                const warn = adm[1] === "WARNING" || adm[1] === "CAUTION" || adm[1] === "IMPORTANT";
                out.push(`<div class="wiki-callout${warn ? " wiki-callout-warn" : ""}"><strong>${adm[1]}:</strong> ${renderInline(adm[2])}</div>`);
                i++;
                continue;
            }
            if (/^\*+\s+/.test(trimmed)) {
                const items = [];
                while (i < lines.length && /^\*+\s+/.test(lines[i].trim())) {
                    const itemText = lines[i].trim().replace(/^\*+\s+/, "");
                    const catMatch = itemText.match(/^Categories:\s*(.+)$/i);
                    if (catMatch)
                        for (const c of parseKeywords(catMatch[1]))
                            categories.add(c);
                    items.push(`<li>${renderInline(itemText)}</li>`);
                    i++;
                }
                out.push(`<ul>${items.join("")}</ul>`);
                continue;
            }
            if (trimmed === "|===") {
                const rows = [];
                i++;
                while (i < lines.length && lines[i].trim() !== "|===") {
                    const tl = lines[i].trim();
                    if (tl.startsWith("|"))
                        rows.push(tl.slice(1).split("|").map((c) => c.trim()));
                    i++;
                }
                i++;
                if (rows.length) {
                    const thead = `<thead><tr>${rows[0].map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
                    const tbody = `<tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`).join("")}</tbody>`;
                    out.push(`<div class="wiki-table-wrap"><table>${thead}${tbody}</table></div>`);
                }
                continue;
            }
            const para = [];
            while (i < lines.length && lines[i].trim() && !/^(=+\s|\*+\s|----|\[source|\|===|:[\w-]+:|NOTE:|TIP:|WARNING:|IMPORTANT:|CAUTION:)/.test(lines[i].trim())) {
                para.push(lines[i].trim());
                i++;
            }
            if (para.length)
                out.push(`<p>${renderInline(para.join(" "))}</p>`);
            else
                i++;
        }
        const attrCats = attrs.get("page-categories") || attrs.get("page-category") || attrs.get("categories");
        if (attrCats)
            for (const c of parseKeywords(attrCats))
                categories.add(c);
        metadata = normalizePageMetadata({
            description: attrs.get("description"),
            audience: attrs.get("page-audience"),
            usageContext: attrs.get("page-usage-context"),
            status: attrs.get("page-status"),
            diataxis: attrs.get("page-diataxis"),
            docType: attrs.get("page-doc-type"),
            keywords: parseKeywords(attrs.get("page-keywords") || attrs.get("page-tags") || attrs.get("keywords")),
            origAuthor: parseAuthorCredit(attrs.get("page-orig-author")) ?? undefined,
            lastAuthor: parseAuthorCredit(attrs.get("page-last-author")) ?? undefined,
            origCreatedAt: attrs.get("page-created"),
            lastEditedAt: attrs.get("page-last-edited"),
            canonicalDocsUrl: attrs.get("page-canonical-docs-url") || attrs.get("page-source-url"),
        });
        const html = out.join("\n");
        const plainText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        return { html, toc, plainText, internalLinks: Array.from(internalLinks), peerLinks, isDisambiguation, hatnotes, metadata, categories: Array.from(categories) };
    }
    // Default: Markdown / Wikitext
    let source = normalized;
    if (model === "wikitext") {
        const extracted = extractPageMetaTag(source);
        source = extracted.source;
        metadata = extracted.metadata;
    }
    else {
        const fmMatch = source.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
        if (fmMatch) {
            const fm = parseSimpleYamlFrontmatter(fmMatch[1]);
            metadata = fm.metadata;
            for (const c of fm.categories)
                categories.add(c);
            source = source.slice(fmMatch[0].length);
        }
    }
    const lines = source.split("\n");
    const out = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        const fence = line.match(/^```(\w*)\s*$/);
        if (fence) {
            const lang = fence[1] || "text";
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].match(/^```\s*$/)) {
                codeLines.push(lines[i]);
                i++;
            }
            i++;
            out.push(`<pre data-lang="${escapeHtml(lang)}"><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
            continue;
        }
        if (!line.trim()) {
            i++;
            continue;
        }
        // Strip standalone disambiguation markers (flag is already set)
        if (/^\s*\{\{\s*(?:disambiguation|disambig)\s*(?:\|[^}]*)?\}\}\s*$/i.test(line) ||
            /^\s*<!--\s*disambiguation\s*-->\s*$/i.test(line)) {
            isDisambiguation = true;
            i++;
            continue;
        }
        // Safe standalone hatnote templates
        const tplMatch = line.trim().match(/^\{\{\s*(hatnote|distinguish|main|see_also)\s*\|([^}]*)\}\}$/i);
        if (tplMatch) {
            const kind = tplMatch[1].toLowerCase();
            const parts = tplMatch[2].split("|").map((p) => p.trim()).filter(Boolean);
            let rawNote = "";
            if (kind === "hatnote") {
                rawNote = parts.join(" | ");
            }
            else if (kind === "distinguish" && parts[0]) {
                const target = parts[1] ? `[[${parts[0]}|${parts[1]}]]` : `[[${parts[0]}]]`;
                rawNote = `Not to be confused with ${target}.`;
            }
            else if (kind === "main" && parts[0]) {
                const target = parts[1] ? `[[${parts[0]}|${parts[1]}]]` : `[[${parts[0]}]]`;
                rawNote = `Main article: ${target}`;
            }
            else if (kind === "see_also" && parts[0]) {
                const links = parts.slice(0, 2).map((p) => `[[${p}]]`);
                rawNote = `See also: ${links.join(" and ")}`;
            }
            if (rawNote) {
                const noteHtml = renderInline(rawNote);
                hatnotes.push(rawNote);
                out.push(`<div class="wiki-hatnote">${noteHtml}</div>`);
            }
            i++;
            continue;
        }
        const mdHeading = line.match(/^(#{2,4})\s+(.+)$/);
        const wikiHeading = line.match(/^(={2,4})\s*(.+?)\s*\1\s*$/);
        if (mdHeading || wikiHeading) {
            const level = mdHeading ? mdHeading[1].length : wikiHeading[1].length;
            const text = (mdHeading ? mdHeading[2] : wikiHeading[2]).trim();
            const id = headingId(text);
            toc.push({ id, text, level });
            out.push(`<h${level} id="${escapeHtml(id)}">${renderInline(text)}</h${level}>`);
            i++;
            continue;
        }
        if (line.startsWith(">")) {
            const quoteLines = [];
            while (i < lines.length && lines[i].startsWith(">")) {
                quoteLines.push(lines[i].replace(/^>\s?/, ""));
                i++;
            }
            const first = quoteLines[0] || "";
            const isDisambigCallout = /^\[!DISAMBIGUATION\]/i.test(first);
            if (isDisambigCallout)
                isDisambiguation = true;
            const isWarn = /^\[!(WARNING|CAUTION|IMPORTANT)\]/i.test(first);
            const body = quoteLines
                .filter((l, idx) => !(idx === 0 && /^\[![A-Z]+\]/i.test(l)))
                .map((l) => renderInline(l))
                .join("<br />");
            out.push(`<div class="wiki-callout${isWarn ? " wiki-callout-warn" : isDisambigCallout ? " wiki-callout-disambig" : ""}">${body}</div>`);
            continue;
        }
        if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:\-|]+\|[\s:\-|]*$/.test(lines[i + 1])) {
            const splitRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
            const headers = splitRow(line);
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
                rows.push(splitRow(lines[i]));
                i++;
            }
            const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
            const tbody = `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`).join("")}</tbody>`;
            out.push(`<div class="wiki-table-wrap"><table>${thead}${tbody}</table></div>`);
            continue;
        }
        if (/^\s*[-*]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
                items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`);
                i++;
            }
            out.push(`<ul>${items.join("")}</ul>`);
            continue;
        }
        if (/^\s*\d+\.\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
                items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
                i++;
            }
            out.push(`<ol>${items.join("")}</ol>`);
            continue;
        }
        const imgMatch = line.trim().match(/^!\[([^\]]*)\]\(((?:\/|https:\/\/)[^\s)]+)\)$/);
        if (imgMatch) {
            const alt = imgMatch[1].trim();
            const src = imgMatch[2].trim();
            out.push(`<figure class="wiki-figure"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />${alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : ""}</figure>`);
            i++;
            continue;
        }
        const para = [];
        while (i < lines.length &&
            lines[i].trim() &&
            !lines[i].startsWith("```") &&
            !lines[i].startsWith(">") &&
            !/^\s*\{\{\s*(?:disambiguation|disambig|hatnote|distinguish|main|see_also)\b/i.test(lines[i]) &&
            !/^\s*<!--\s*disambiguation\s*-->\s*$/i.test(lines[i]) &&
            !/^#{2,4}\s+/.test(lines[i]) &&
            !/^={2,4}\s/.test(lines[i]) &&
            !/^\s*[-*]\s+/.test(lines[i]) &&
            !/^\s*\d+\.\s+/.test(lines[i]) &&
            !/^!\[[^\]]*\]\((?:\/|https:\/\/)[^\s)]+\)$/.test(lines[i].trim())) {
            para.push(lines[i]);
            i++;
        }
        out.push(`<p>${renderInline(para.join(" "))}</p>`);
    }
    const html = out.join("\n");
    const plainText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return { html, toc, plainText, internalLinks: Array.from(internalLinks), peerLinks, isDisambiguation, hatnotes, metadata, categories: Array.from(categories) };
}
