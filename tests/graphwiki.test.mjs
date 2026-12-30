import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analyzeConfigDigestImport,
  CONFIG_SCHEMA_VERSION,
  ENGINE_VERSION,
  signConfigDigest,
  verifyConfigDigest,
} from "../src/core/config-digest.ts";
import { DEFAULT_SITE_CONFIG } from "../src/core/site-config.ts";
import { createGraphWikiApi } from "../src/core/api.ts";
import { openGraphWikiDb } from "../src/core/schema.ts";
import { seedDemoDatabase } from "../src/core/seed-demo.ts";

test("signConfigDigest and verifyConfigDigest validate integrity and reject tampered versions/payloads", () => {
  const secret = "unit-test-hmac-secret";
  const digest = signConfigDigest({ siteName: "My Custom Wiki", accentPrimary: "#1b5e20" }, { signingSecret: secret });
  assert.equal(digest.engineVersion, ENGINE_VERSION);
  assert.equal(digest.schemaVersion, CONFIG_SCHEMA_VERSION);

  const localCheck = verifyConfigDigest(digest, { signingSecret: secret });
  assert.equal(localCheck.valid, true);
  assert.equal(localCheck.status, "verified_local");

  const portableCheck = verifyConfigDigest(digest);
  assert.equal(portableCheck.valid, true);
  assert.equal(portableCheck.status, "verified_portable");

  // Tampering with schemaVersion must invalidate hash
  const tamperedVersion = { ...digest, schemaVersion: "2.0.0" };
  const badVersion = verifyConfigDigest(tamperedVersion, { signingSecret: secret });
  assert.equal(badVersion.valid, false);
  assert.equal(badVersion.status, "invalid_tampered");

  // Tampering with overrides must invalidate hash
  const tamperedPayload = { ...digest, overrides: { ...digest.overrides, siteName: "Hacked" } };
  const badPayload = verifyConfigDigest(tamperedPayload, { signingSecret: secret });
  assert.equal(badPayload.valid, false);
  assert.equal(badPayload.status, "invalid_tampered");
});

test("analyzeConfigDigestImport previews compatible fields and alerts on unknown, unsafe SVG, and major mismatches", () => {
  const digest = signConfigDigest({
    siteName: "Valid Wiki",
    accentPrimary: "#0f766e",
    unknownFutureKey: "ignored-value",
    customIconSvg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  });
  const res = analyzeConfigDigestImport(digest, DEFAULT_SITE_CONFIG);
  assert.equal(res.canApply, true);
  assert.equal(res.willImport.length, 2);
  assert.equal(res.willNotImport.length, 2);
  assert.ok(res.willNotImport.some((i) => i.key === "unknownFutureKey" && i.reasonCode === "unknown_key"));
  assert.ok(res.willNotImport.some((i) => i.key === "customIconSvg" && i.reasonCode === "validation_failed"));

  // Major version mismatch blocks entire import
  const majorMismatch = signConfigDigest({ siteName: "V2 Wiki" }, { schemaVersion: "2.0.0" });
  const badMajor = analyzeConfigDigestImport(majorMismatch, DEFAULT_SITE_CONFIG);
  assert.equal(badMajor.versionCompatibility, "major_mismatch");
  assert.equal(badMajor.canApply, false);
  assert.equal(badMajor.willImport.length, 0);
  assert.equal(badMajor.willNotImport.length, 1);
});

test("Demo Admin overlay isolates customizations per session and exports/imports signed digests", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  const api = createGraphWikiApi({
    db,
    baseConfig: { siteName: "Atlas Wiki", demoMode: true },
  });

  // 1. Start demo admin session
  const startRes = await api(
    new Request("http://demo.test/api/v1/demo/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: "alice" }),
    })
  );
  assert.equal(startRes.status, 201);
  const cookie = (startRes.headers.get("set-cookie") || "").split(";")[0];
  assert.ok(cookie.startsWith("gw_demo_session="));

  // 2. Customize branding ONLY in Alice's demo overlay
  const putRes = await api(
    new Request("http://demo.test/api/v1/site/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ siteName: "Alice Custom Wiki", accentPrimary: "#1b5e20", iconPreset: "cube" }),
    })
  );
  assert.equal(putRes.status, 200);
  const putJson = await putRes.json();
  assert.equal(putJson.scope, "demo_overlay");
  assert.equal(putJson.config.siteName, "Alice Custom Wiki");

  // 3. Anonymous reader still sees untouched base config
  const anonCfg = await (await api(new Request("http://demo.test/api/v1/site/config"))).json();
  assert.equal(anonCfg.config.siteName, "Atlas Wiki");
  assert.equal(anonCfg.isDemoAdmin, false);

  // 4. Alice sees her customized overlay
  const aliceCfg = await (
    await api(new Request("http://demo.test/api/v1/site/config", { headers: { Cookie: cookie } }))
  ).json();
  assert.equal(aliceCfg.config.siteName, "Alice Custom Wiki");
  assert.equal(aliceCfg.isDemoAdmin, true);
  assert.equal(aliceCfg.hasDemoOverlay, true);

  // 5. Export signed digest
  const expRes = await api(
    new Request("http://demo.test/api/v1/config/digest/export", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({}),
    })
  );
  assert.equal(expRes.status, 200);
  const { digest } = await expRes.json();
  assert.equal(digest.overrides.siteName, "Alice Custom Wiki");

  // 6. Reset overlay restores Atlas Wiki
  const resetRes = await api(
    new Request("http://demo.test/api/v1/demo/overlay", { method: "DELETE", headers: { Cookie: cookie } })
  );
  assert.equal(resetRes.status, 200);
  const afterReset = await (
    await api(new Request("http://demo.test/api/v1/site/config", { headers: { Cookie: cookie } }))
  ).json();
  assert.equal(afterReset.config.siteName, "Atlas Wiki");
  assert.equal(afterReset.hasDemoOverlay, false);

  // 7. Re-import digest via dry-run inspect then apply
  const inspectRes = await (
    await api(
      new Request("http://demo.test/api/v1/config/digest/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ digest }),
      })
    )
  ).json();
  assert.equal(inspectRes.canApply, true);
  assert.equal(inspectRes.willImport.length, 3);

  const applyRes = await api(
    new Request("http://demo.test/api/v1/config/digest/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ digest }),
    })
  );
  assert.equal(applyRes.status, 200);
  const reimported = await applyRes.json();
  assert.equal(reimported.config.siteName, "Alice Custom Wiki");
});

test("Core demo seed supports graph slices, ego-graph, and FTS5 search", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  const api = createGraphWikiApi({ db, baseConfig: { siteName: "Atlas Wiki" } });

  const ov = await (await api(new Request("http://demo.test/api/v1/overview"))).json();
  assert.ok(ov.stats.pages >= 10);
  assert.ok(ov.stats.edges >= 10);

  const abs = await (await api(new Request("http://demo.test/api/v1/graph/slice/abstraction"))).json();
  assert.ok(abs.roots.length >= 3);

  const ego = await (await api(new Request("http://demo.test/api/v1/graph/ego/impl%3Araft"))).json();
  assert.equal(ego.focus.node_key, "impl:raft");

  const search = await (await api(new Request("http://demo.test/api/v1/search?q=Raft"))).json();
  assert.ok(search.results.some((r) => r.slug === "Raft_Protocol"));
});
