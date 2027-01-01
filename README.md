# GraphWiki

**Brand-neutral, graph-powered federated wiki engine** with:

- **Switchable Graph Slices & Focus-Relative Ego-Graph:** Store entities once and project them across Abstraction, Implementation, Dependency, and Source trees.
- **Two UI Skins:**
  - `modern` — Clean, approachable SolidJS 2.0 Fluent UI with a Priority+ monotonic top bar, hamburger overflow menu, conjoined hero search bar, and gated `/admin` console.
  - `classic` — Vector 2022 skin metadata & preset tokens for compatibility with MediaWiki-style documentation sites (such as `antora-supplemental/antora-wiki`).
- **Multi-Backend Database Adapter (`@dev-centr/graphwiki/db-adapter`):** Uniform async interface for **Cloudflare D1**, **Turso / libSQL**, and local **Node 24 `node:sqlite`**.
- **Wiki Federation Protocol v1.1:** Permissionless UUID-map subscriptions (`ETag` / `304`), rename-safe `[[peer@uuid]]` links, WebSub HMAC webhooks, Atom/RSS feeds, and mutual-approval partner handshakes.
- **Ephemeral Demo Admin Overlay (`@dev-centr/graphwiki/demo-overlay`):** Let prospective admins sign in as a temporary `demo_admin`, customize branding (title, eyebrow, hero copy, icon/SVG, accent color, skin), and export their customizations without modifying the shared demo instance.
- **Version-Signed Config Digests (`@dev-centr/graphwiki/config-digest`):** Export customizations stamped with `engineVersion` + `schemaVersion` + SHA-256 content hash (+ optional HMAC instance signature). Import runs a dry-run compatibility diff that clearly alerts users to any unknown, incompatible, deprecated, or unsafe fields before applying compatible changes.
- **Extension Hooks (`@dev-centr/graphwiki/extensions`):** Optional integrations (such as Antora 3 bridge support) plug in via `GraphWikiExtension` without coupling core branding to any single ecosystem.

## Monorepo Apps

- `apps/demo` — Live **Demo Wiki** (*Atlas Systems Wiki*, `demoMode: true`) with ephemeral Demo Admin overlay & Config Digest import/export.
- `apps/marketing` — Product/marketing showcase site for GraphWiki linking directly to the Demo Wiki.

## Consuming `@dev-centr/graphwiki`

```json
{
  "dependencies": {
    "@dev-centr/graphwiki": "github:dev-centr/graphwiki"
  }
}
```

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

## Changelog

See [CHANGELOG.adoc](CHANGELOG.adoc).

## Documentation

- [Database Architecture](docs/DATABASE-ARCHITECTURE.md) — Why SQLite / Turso / D1 adjacency tables beat a dedicated graph database for typical wikis, the crossover thresholds where real graph engines pay off, and the connected dual-model strategy (`DbAdapter` + optional `GraphStore`).
- [Environment Variables](docs/ENV-VARIABLES.md) — Names-only environment variable registry.

## License

Source-available under **Brand Guardian License 1.0 — No Competing Use** — see [LICENSE](LICENSE) and [NOTICE](NOTICE). Incorporation into your own non-competing wiki or docs site is permitted; Competing Use and Branding misuse require prior written permission.
