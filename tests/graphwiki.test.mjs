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
import { buildWikiSnapshot } from "../src/core/backups.ts";
import { DemoOverlayStore } from "../src/core/demo-overlay.ts";
import { renderWikiMarkup } from "../src/core/render.ts";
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
    baseConfig: { siteName: "Graph Wiki Demo", demoMode: true },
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
  const setCookie = startRes.headers.get("set-cookie") || "";
  const cookie = setCookie.split(";")[0];
  assert.ok(cookie.startsWith("gw_demo_session="));
  assert.ok(setCookie.includes("Max-Age=2592000"), `Expected 30-day Max-Age in cookie, got: ${setCookie}`);
  const startJson = await startRes.json();
  assert.equal(startJson.retentionDays, 30);
  assert.match(startJson.note, /30 days/);

  // 2. Customize branding + enabledFormats ONLY in Alice's demo overlay
  const putRes = await api(
    new Request("http://demo.test/api/v1/site/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        siteName: "Alice Custom Wiki",
        accentPrimary: "#1b5e20",
        iconPreset: "cube",
        enabledFormats: ["markdown", "wikitext"],
      }),
    })
  );
  assert.equal(putRes.status, 200);
  const putJson = await putRes.json();
  assert.equal(putJson.scope, "demo_overlay");
  assert.equal(putJson.config.siteName, "Alice Custom Wiki");
  assert.deepEqual(putJson.config.enabledFormats, ["markdown", "wikitext"]);

  // 3. Anonymous reader still sees untouched base config
  const anonCfg = await (await api(new Request("http://demo.test/api/v1/site/config"))).json();
  assert.equal(anonCfg.config.siteName, "Graph Wiki Demo");
  assert.deepEqual(anonCfg.config.enabledFormats, ["markdown"]);
  assert.equal(anonCfg.isDemoAdmin, false);

  // 4. Alice sees her customized overlay
  const aliceCfg = await (
    await api(new Request("http://demo.test/api/v1/site/config", { headers: { Cookie: cookie } }))
  ).json();
  assert.equal(aliceCfg.config.siteName, "Alice Custom Wiki");
  assert.deepEqual(aliceCfg.config.enabledFormats, ["markdown", "wikitext"]);
  assert.equal(aliceCfg.isDemoAdmin, true);
  assert.equal(aliceCfg.hasDemoOverlay, true);
  assert.equal(aliceCfg.demoRetentionDays, 30);
  assert.ok(aliceCfg.demoExpiresAt);

  // 4b. Persistence across server restart: a brand-new API instance + DemoOverlayStore reads the same SQLite row
  const restartedApi = createGraphWikiApi({
    db,
    baseConfig: { siteName: "Graph Wiki Demo", demoMode: true },
  });
  const afterRestartCfg = await (
    await restartedApi(new Request("http://demo.test/api/v1/site/config", { headers: { Cookie: cookie } }))
  ).json();
  assert.equal(afterRestartCfg.isDemoAdmin, true);
  assert.equal(afterRestartCfg.config.siteName, "Alice Custom Wiki");
  assert.deepEqual(afterRestartCfg.config.enabledFormats, ["markdown", "wikitext"]);
  assert.equal(afterRestartCfg.demoRetentionDays, 30);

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

  // 6. Reset overlay restores Graph Wiki Demo
  const resetRes = await api(
    new Request("http://demo.test/api/v1/demo/overlay", { method: "DELETE", headers: { Cookie: cookie } })
  );
  assert.equal(resetRes.status, 200);
  const afterReset = await (
    await api(new Request("http://demo.test/api/v1/site/config", { headers: { Cookie: cookie } }))
  ).json();
  assert.equal(afterReset.config.siteName, "Graph Wiki Demo");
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
  assert.equal(inspectRes.willImport.length, 4);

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
  assert.ok(reimported.demoExpiresAt);

  // 8. Expiry pruning removes sessions past the 30-day retention window
  const pruneStore = new DemoOverlayStore({ db, retentionDays: 30 });
  const rawSid = decodeURIComponent(cookie.split("=").slice(1).join("="));
  assert.ok(pruneStore.getSession(rawSid));
  pruneStore.prune(Date.now() + 31 * 24 * 60 * 60 * 1000);
  assert.equal(pruneStore.getSession(rawSid), null);
});

test("Core demo seed supports graph slices, ego-graph, and FTS5 search", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  const api = createGraphWikiApi({ db, baseConfig: { siteName: "Ocean Wiki" } });

  const ov = await (await api(new Request("http://demo.test/api/v1/overview"))).json();
  assert.ok(ov.stats.pages >= 10);
  assert.ok(ov.stats.edges >= 10);

  const slices = await (await api(new Request("http://demo.test/api/v1/graph/slices"))).json();
  assert.ok(slices.slices.some((s) => s.slug === "overview" && s.name === "Ocean Overview"));
  assert.ok(slices.slices.some((s) => s.slug === "habitats" && s.name === "Habitats"));

  const overviewSlice = await (await api(new Request("http://demo.test/api/v1/graph/slice/overview"))).json();
  assert.ok(overviewSlice.roots.length >= 3);

  const habitatsSlice = await (await api(new Request("http://demo.test/api/v1/graph/slice/habitats"))).json();
  assert.ok(habitatsSlice.roots.length >= 1);

  const ego = await (await api(new Request("http://demo.test/api/v1/graph/ego/species%3Ablue-whale"))).json();
  assert.equal(ego.focus.node_key, "species:blue-whale");

  const search = await (await api(new Request("http://demo.test/api/v1/search?q=Whale"))).json();
  assert.ok(search.results.some((r) => r.slug === "Blue_Whale"));

  const imgHtml = renderWikiMarkup("![Blue whale](/media/blue-whale.jpg)").html;
  assert.equal(
    imgHtml,
    '<figure class="wiki-figure"><img src="/media/blue-whale.jpg" alt="Blue whale" loading="lazy" /><figcaption>Blue whale</figcaption></figure>'
  );
  const unsafeHtml = renderWikiMarkup("![Bad](javascript:alert(1))").html;
  assert.ok(!unsafeHtml.includes("<img"));
});

test("enabledFormats defaults to markdown, enforces page save restrictions, and validates in Config Digest", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  process.env.GRAPHWIKI_API_TOKEN = "test-fmt-admin";
  try {
    const api = createGraphWikiApi({ db, baseConfig: { siteName: "Graph Wiki Demo" } });
    const headers = { Authorization: "Bearer test-fmt-admin", "Content-Type": "application/json" };

    // Default config exposes only markdown
    const cfg = await (await api(new Request("http://demo.test/api/v1/site/config"))).json();
    assert.deepEqual(cfg.config.enabledFormats, ["markdown"]);

    // Saving wikitext fails while disabled
    const blocked = await api(
      new Request("http://demo.test/api/v1/pages/Blue_Whale", {
        method: "PUT",
        headers,
        body: JSON.stringify({ title: "Blue Whale", content: "== Overview ==", contentModel: "wikitext" }),
      })
    );
    assert.equal(blocked.status, 400);

    // Enable markdown + wikitext via site config
    const enable = await api(
      new Request("http://demo.test/api/v1/site/config", {
        method: "PUT",
        headers,
        body: JSON.stringify({ enabledFormats: ["markdown", "wikitext"] }),
      })
    );
    assert.equal(enable.status, 200);
    assert.deepEqual((await enable.json()).config.enabledFormats, ["markdown", "wikitext"]);

    // Saving wikitext now succeeds
    const allowed = await api(
      new Request("http://demo.test/api/v1/pages/Blue_Whale", {
        method: "PUT",
        headers,
        body: JSON.stringify({ title: "Blue Whale", content: "== Overview ==", contentModel: "wikitext" }),
      })
    );
    assert.equal(allowed.status, 200);
    assert.equal((await allowed.json()).contentModel, "wikitext");

    // Empty enabledFormats is rejected by Config Digest compatibility checker
    const badDigest = signConfigDigest({ enabledFormats: [] });
    const badCheck = analyzeConfigDigestImport(badDigest, DEFAULT_SITE_CONFIG);
    assert.equal(badCheck.canApply, false);
    assert.ok(badCheck.willNotImport.some((i) => i.key === "enabledFormats" && i.reasonCode === "validation_failed"));
  } finally {
    delete process.env.GRAPHWIKI_API_TOKEN;
  }
});

test("Atomic OAuth signup creates zero partial users on callback, rolls back on conflict, and commits atomically", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  process.env.OAUTH_DEV_SIMULATION = "1";
  try {
    const api = createGraphWikiApi({ db, baseConfig: { siteName: "Graph Wiki Demo" } });

    // Pre-create a user to test username collision rollback
    const reg = await api(
      new Request("http://demo.test/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "taken_user", email: "taken@example.org", password: "password123" }),
      })
    );
    assert.equal(reg.status, 201);

    // Verify dev provider is exposed
    const providers = await (await api(new Request("http://demo.test/api/v1/auth/oauth/providers"))).json();
    assert.ok(providers.providers.some((p) => p.id === "dev"));

    // 1. Start OAuth flow
    const startRes = await api(new Request("http://demo.test/api/v1/auth/oauth/dev/start"));
    assert.equal(startRes.status, 302);
    const stateCookie = (startRes.headers.get("set-cookie") || "").split(";")[0];
    const locUrl = new URL(startRes.headers.get("location"));
    locUrl.searchParams.set("sub", "oidc-sub-42");
    locUrl.searchParams.set("email", "newuser@userdata.cloud");
    locUrl.searchParams.set("name", "New User");

    // 2. Callback creates pending token ONLY — zero new rows in users or oauth_identities
    const cbRes = await api(
      new Request(locUrl.toString(), {
        headers: { Cookie: stateCookie, Accept: "application/json" },
      })
    );
    assert.equal(cbRes.status, 202);
    const cbJson = await cbRes.json();
    assert.equal(cbJson.status, "pending_signup");
    assert.ok(cbJson.pendingToken);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM users").get().c, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM oauth_identities").get().c, 0);

    // 3. Conflicting username rolls back atomically — pending token stays usable
    const conflict = await api(
      new Request("http://demo.test/api/v1/auth/oauth/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: cbJson.pendingToken,
          username: "taken_user",
          password: "strongpassword123",
        }),
      })
    );
    assert.equal(conflict.status, 409);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM users").get().c, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM oauth_identities").get().c, 0);

    // 4. Unique username + password commits atomically and consumes token
    const complete = await api(
      new Request("http://demo.test/api/v1/auth/oauth/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: cbJson.pendingToken,
          username: "alice_oidc",
          password: "strongpassword123",
        }),
      })
    );
    assert.equal(complete.status, 201);
    const done = await complete.json();
    assert.equal(done.user.username, "alice_oidc");
    assert.ok((complete.headers.get("set-cookie") || "").includes("gw_session="));
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM users").get().c, 2);
    assert.equal(db.prepare("SELECT COUNT(*) AS c FROM oauth_identities").get().c, 1);

    // Replaying consumed token fails with 410
    const replay = await api(
      new Request("http://demo.test/api/v1/auth/oauth/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: cbJson.pendingToken,
          username: "alice_retry",
          password: "strongpassword123",
        }),
      })
    );
    assert.equal(replay.status, 410);

    // 5. Subsequent OAuth login for the same identity signs straight in
    const start2 = await api(new Request("http://demo.test/api/v1/auth/oauth/dev/start"));
    const stateCookie2 = (start2.headers.get("set-cookie") || "").split(";")[0];
    const loc2 = new URL(start2.headers.get("location"));
    loc2.searchParams.set("sub", "oidc-sub-42");
    const cb2 = await api(
      new Request(loc2.toString(), { headers: { Cookie: stateCookie2, Accept: "application/json" } })
    );
    assert.equal(cb2.status, 200);
    const cb2Json = await cb2.json();
    assert.equal(cb2Json.status, "logged_in");
    assert.equal(cb2Json.user.username, "alice_oidc");
  } finally {
    delete process.env.OAUTH_DEV_SIMULATION;
  }
});

test("getArticleOfTheDay persists daily selection and rotates across consecutive days", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  const api = createGraphWikiApi({ db, baseConfig: { siteName: "Graph Wiki Demo" } });

  const day1a = await (await api(new Request("http://demo.test/api/v1/overview?date=2026-12-29"))).json();
  const day1b = await (await api(new Request("http://demo.test/api/v1/overview?date=2026-12-29"))).json();
  const day2 = await (await api(new Request("http://demo.test/api/v1/overview?date=2026-12-30"))).json();

  assert.ok(day1a.articleOfTheDay);
  assert.equal(day1a.articleOfTheDay.featured_date, "2026-12-29");
  assert.ok(typeof day1a.articleOfTheDay.rendered_html === "string" && day1a.articleOfTheDay.rendered_html.length > 0);
  assert.equal(day1a.articleOfTheDay.slug, day1b.articleOfTheDay.slug);
  assert.equal(day2.articleOfTheDay.featured_date, "2026-12-30");
  assert.notEqual(day1a.articleOfTheDay.slug, day2.articleOfTheDay.slug);

  const persisted = db.prepare("SELECT COUNT(*) AS c FROM daily_featured_articles").get().c;
  assert.equal(persisted, 2);
});

test("Two-direction subscriptions notify remote subscribers, promote mutual Friend Wikis, and downgrade on unsubscribe", async () => {
  const dbA = openGraphWikiDb(":memory:");
  const dbB = openGraphWikiDb(":memory:");
  seedDemoDatabase(dbA);
  seedDemoDatabase(dbB);

  // Clear demo seed connections on test DBs so counts are deterministic
  dbA.exec("DELETE FROM federation_subscriptions; DELETE FROM federation_subscribers;");
  dbB.exec("DELETE FROM federation_subscriptions; DELETE FROM federation_subscribers;");

  process.env.GRAPHWIKI_API_TOKEN = "test-fed-admin";
  try {
    const authHeaders = { Authorization: "Bearer test-fed-admin", "Content-Type": "application/json" };
    const routeFetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.url;
      const req = new Request(url, init);
      if (url.startsWith("http://wiki-a.test")) {
        return apiA(req);
      }
      if (url.startsWith("http://wiki-b.test")) {
        return apiB(req);
      }
      throw new Error(`Unexpected URL in test: ${url}`);
    };

    const apiA = createGraphWikiApi({ db: dbA, baseConfig: { siteName: "Wiki A" }, fetchImpl: routeFetch });
    const apiB = createGraphWikiApi({ db: dbB, baseConfig: { siteName: "Wiki B" }, fetchImpl: routeFetch });

    // 1. Discovery descriptor exposes subscriberNotify endpoint
    const disc = await (await routeFetch("http://wiki-a.test/.well-known/wiki-federation.json")).json();
    assert.equal(disc.publicEndpoints.subscriberNotify, "http://wiki-a.test/api/v1/federation/subscribers/notify");

    // 2. Wiki B subscribes to Wiki A -> Wiki A automatically records Wiki B in subscribers
    const subBtoA = await routeFetch("http://wiki-b.test/api/v1/federation/subscriptions", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        baseUrl: "http://wiki-a.test",
        prefix: "wikia",
        displayName: "Wiki A",
      }),
    });
    assert.equal(subBtoA.status, 201);
    const subBtoAJson = await subBtoA.json();
    assert.equal(subBtoAJson.subscriberNotified, true);
    assert.equal(subBtoAJson.isFriendWiki, false);

    const peersA1 = await (await routeFetch("http://wiki-a.test/api/v1/federation/peers")).json();
    assert.equal(peersA1.subscribers.length, 1);
    assert.equal(peersA1.subscribers[0].base_url, "http://wiki-b.test");
    assert.equal(peersA1.subscribedTo.length, 0);
    assert.equal(peersA1.friends.length, 0);

    const peersB1 = await (await routeFetch("http://wiki-b.test/api/v1/federation/peers")).json();
    assert.equal(peersB1.subscribedTo.length, 1);
    assert.equal(peersB1.subscribedTo[0].base_url, "http://wiki-a.test");
    assert.equal(peersB1.subscribers.length, 0);
    assert.equal(peersB1.friends.length, 0);

    // 3. Wiki A reciprocally subscribes to Wiki B -> BOTH promote to Friend Wikis (no duplicates)
    const subAtoB = await routeFetch("http://wiki-a.test/api/v1/federation/subscriptions", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        baseUrl: "http://wiki-b.test",
        prefix: "wikib",
        displayName: "Wiki B",
      }),
    });
    assert.equal(subAtoB.status, 201);
    const subAtoBJson = await subAtoB.json();
    assert.equal(subAtoBJson.subscriberNotified, true);
    assert.equal(subAtoBJson.isFriendWiki, true);

    const peersA2 = await (await routeFetch("http://wiki-a.test/api/v1/federation/peers")).json();
    assert.equal(peersA2.friends.length, 1);
    assert.equal(peersA2.friends[0].base_url, "http://wiki-b.test");
    assert.equal(peersA2.subscribedTo.length, 0);
    assert.equal(peersA2.subscribers.length, 0);

    const peersB2 = await (await routeFetch("http://wiki-b.test/api/v1/federation/peers")).json();
    assert.equal(peersB2.friends.length, 1);
    assert.equal(peersB2.friends[0].base_url, "http://wiki-a.test");
    assert.equal(peersB2.subscribedTo.length, 0);
    assert.equal(peersB2.subscribers.length, 0);

    // 4. Wiki B unsubscribes -> Wiki A receives unsubscribe notify & drops back to one-way subscribedTo
    const delRes = await routeFetch("http://wiki-b.test/api/v1/federation/subscriptions/wikia", {
      method: "DELETE",
      headers: authHeaders,
    });
    assert.equal(delRes.status, 200);

    const peersA3 = await (await routeFetch("http://wiki-a.test/api/v1/federation/peers")).json();
    assert.equal(peersA3.friends.length, 0);
    assert.equal(peersA3.subscribers.length, 0);
    assert.equal(peersA3.subscribedTo.length, 1);
    assert.equal(peersA3.subscribedTo[0].base_url, "http://wiki-b.test");

    const peersB3 = await (await routeFetch("http://wiki-b.test/api/v1/federation/peers")).json();
    assert.equal(peersB3.friends.length, 0);
    assert.equal(peersB3.subscribedTo.length, 0);
    assert.equal(peersB3.subscribers.length, 1);
    assert.equal(peersB3.subscribers[0].base_url, "http://wiki-a.test");
  } finally {
    delete process.env.GRAPHWIKI_API_TOKEN;
  }
});

test("seedDemoDatabase populates Ocean Wiki sample Friend Wiki, Subscribed To, and Subscriber buckets", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  const api = createGraphWikiApi({ db, baseConfig: { siteName: "Ocean Wiki" } });
  const peers = await (await api(new Request("http://ocean.test/api/v1/federation/peers"))).json();
  assert.equal(peers.friends.length, 1);
  assert.equal(peers.subscribedTo.length, 1);
  assert.equal(peers.subscribers.length, 1);
  assert.equal(peers.friends[0].prefix, "deepsea");
  assert.equal(peers.subscribedTo[0].prefix, "acoustics");
  assert.equal(peers.subscribers[0].prefix, "tidepool");
});

test("Admins can define custom relationship views in slice_definitions via API", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  process.env.GRAPHWIKI_API_TOKEN = "test-slice-admin";
  try {
    const api = createGraphWikiApi({ db, baseConfig: { siteName: "Ocean Wiki" } });
    const headers = { Authorization: "Bearer test-slice-admin", "Content-Type": "application/json" };

    // Unauthenticated rejected
    const denied = await api(
      new Request("http://ocean.test/api/v1/graph/slices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: "predation",
          name: "Predation",
          edgeTypes: ["preys_on"],
          rootKinds: ["species"],
        }),
      })
    );
    assert.equal(denied.status, 403);

    // Admin creates custom view
    const createRes = await api(
      new Request("http://ocean.test/api/v1/graph/slices", {
        method: "POST",
        headers,
        body: JSON.stringify({
          slug: "predation",
          name: "Predation",
          description: "Apex predator relationships.",
          edgeTypes: ["preys_on"],
          rootKinds: ["species"],
          includeContextual: true,
          sortOrder: 9,
        }),
      })
    );
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.slice.slug, "predation");

    const tree = await (await api(new Request("http://ocean.test/api/v1/graph/slice/predation"))).json();
    assert.equal(tree.slice.name, "Predation");
    assert.ok(tree.roots.some((r) => r.node.node_key === "species:orca"));

    // Clean delete
    const delRes = await api(new Request("http://ocean.test/api/v1/graph/slices/predation", { method: "DELETE", headers }));
    assert.equal(delRes.status, 200);
    const afterDel = await api(new Request("http://ocean.test/api/v1/graph/slice/predation"));
    assert.equal(afterDel.status, 404);
  } finally {
    delete process.env.GRAPHWIKI_API_TOKEN;
  }
});

test("Multi-provider backups expose all 9 providers, reject raw secrets, build destinations, and run uploads/snapshots", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  process.env.GRAPHWIKI_API_TOKEN = "test-backup-admin";
  process.env.BACKUP_DROPBOX_ACCESS_TOKEN = "mock-dropbox-token";
  process.env.BACKUP_BOX_ACCESS_TOKEN = "mock-box-token";
  process.env.BACKUP_GDRIVE_ACCESS_TOKEN = "mock-gdrive-token";

  const uploadedUrls = [];
  const mockFetch = async (input) => {
    uploadedUrls.push(typeof input === "string" ? input : input.url);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const api = createGraphWikiApi({ db, baseConfig: { siteName: "Ocean Wiki" }, fetchImpl: mockFetch });
    const headers = { Authorization: "Bearer test-backup-admin", "Content-Type": "application/json" };

    // 1. Provider catalog includes all 9 required providers
    const provRes = await (await api(new Request("http://ocean.test/api/v1/backups/providers"))).json();
    const ids = provRes.providers.map((p) => p.id);
    for (const reqId of ["github", "gitlab", "bitbucket", "forgejo", "custom_vcs", "aws_ec2", "google_drive", "dropbox", "box"]) {
      assert.ok(ids.includes(reqId), `Missing provider ${reqId}`);
    }

    // 2. Reject raw secret pasted into credentialEnvVar
    const badSecret = await api(
      new Request("http://ocean.test/api/v1/backups/targets", {
        method: "POST",
        headers,
        body: JSON.stringify({
          provider: "github",
          config: { owner: "my-org", repo: "wiki-backup" },
          credentialEnvVar: "ghp_superSecretToken12345",
        }),
      })
    );
    assert.equal(badSecret.status, 400);

    // 3. GitHub, Forgejo, EC2, Google Drive, Dropbox, Box.com targets auto-build destinations
    const cases = [
      { provider: "github", slug: "gh-main", config: { owner: "dev-centr", repo: "ocean-backup", branch: "main" }, expectDest: "https://github.com/dev-centr/ocean-backup.git" },
      { provider: "forgejo", slug: "fj-main", config: { host: "codeberg.org", owner: "ryan", repo: "ocean-mirror" }, expectDest: "https://codeberg.org/ryan/ocean-mirror.git" },
      { provider: "aws_ec2", slug: "ec2-main", config: { host: "ec2.example.org", sshUser: "ubuntu", remotePath: "/backups/wiki" }, expectDest: "ubuntu@ec2.example.org:/backups/wiki" },
      { provider: "google_drive", slug: "gd-main", config: { folderId: "folder123" }, expectDest: "gdrive://folder/folder123" },
      { provider: "dropbox", slug: "dbx-main", config: { remotePath: "/Apps/GraphWiki/backups" }, expectDest: "dropbox:///Apps/GraphWiki/backups" },
      { provider: "box", slug: "box-main", config: { folderId: "9988" }, expectDest: "box://folder/9988" },
    ];
    for (const c of cases) {
      const res = await api(
        new Request("http://ocean.test/api/v1/backups/targets", {
          method: "POST",
          headers,
          body: JSON.stringify({ provider: c.provider, slug: c.slug, config: c.config }),
        })
      );
      assert.equal(res.status, 201, `Failed saving ${c.provider}`);
      const json = await res.json();
      assert.equal(json.target.destination, c.expectDest);
    }

    // 4. Dry-run snapshot verifies all Ocean Wiki articles, revisions, and SHA-256
    const dryRun = await (
      await api(
        new Request("http://ocean.test/api/v1/backups/targets/gh-main/run", {
          method: "POST",
          headers,
          body: JSON.stringify({ dryRun: true }),
        })
      )
    ).json();
    assert.equal(dryRun.run.status, "dry_run");
    assert.ok(dryRun.run.fileCount >= 25);
    assert.match(dryRun.run.checksumSha256, /^[a-f0-9]{64}$/);

    // 5. Live mocked uploads succeed for Dropbox, Box.com, and Google Drive
    for (const slug of ["dbx-main", "box-main", "gd-main"]) {
      const runRes = await (
        await api(
          new Request(`http://ocean.test/api/v1/backups/targets/${slug}/run`, {
            method: "POST",
            headers,
            body: JSON.stringify({ dryRun: false }),
          })
        )
      ).json();
      assert.equal(runRes.run.status, "ok", `Expected ok for ${slug}: ${runRes.run.message}`);
    }
    assert.ok(uploadedUrls.some((u) => u.includes("dropboxapi.com")));
    assert.ok(uploadedUrls.some((u) => u.includes("upload.box.com")));
    assert.ok(uploadedUrls.some((u) => u.includes("googleapis.com/upload/drive")));

    // 6. Snapshot exports schema DDL, declarative model, key-based relationships, and joined article frontmatter
    const snapJson = await (await api(new Request("http://ocean.test/api/v1/backups/snapshot", { headers }))).json();
    const byPath = new Map(snapJson.snapshot.files.map((f) => [f.path, f.content]));

    assert.ok(byPath.has("schema/schema.sql"));
    const schemaSql = byPath.get("schema/schema.sql");
    assert.ok(schemaSql.includes("CREATE TABLE pages"));
    assert.ok(schemaSql.includes("CREATE TABLE graph_nodes"));
    assert.ok(schemaSql.includes("CREATE TABLE graph_edges"));
    assert.ok(schemaSql.includes("CREATE TABLE slice_definitions"));
    assert.ok(schemaSql.includes("CREATE TABLE backup_targets"));

    assert.ok(byPath.has("schema/model.json"));
    const model = JSON.parse(byPath.get("schema/model.json"));
    assert.ok(model.entityKinds.includes("species"));
    assert.ok(model.relationshipTypes.includes("preys_on"));
    assert.ok(model.relationshipTypes.includes("symbiotic_with"));
    assert.ok(model.slices.some((s) => s.slug === "food_web"));

    assert.ok(byPath.has("graph/relationships.json"));
    const rels = JSON.parse(byPath.get("graph/relationships.json"));
    assert.ok(
      rels.some(
        (r) =>
          r.fromNodeKey === "species:orca" &&
          r.type === "preys_on" &&
          r.toNodeKey === "species:blue-whale"
      )
    );

    const whaleMd = byPath.get("articles/Blue_Whale.md");
    assert.ok(whaleMd);
    assert.ok(whaleMd.includes('nodeKey: "species:blue-whale"'));
    assert.ok(whaleMd.includes("relationships:"));
    assert.ok(whaleMd.includes('targetNodeKey: "species:orca"'));
    assert.ok(whaleMd.includes('type: "preys_on"'));

    const manifest = JSON.parse(byPath.get("manifest.json"));
    assert.equal(manifest.includesSchema, true);
    assert.equal(manifest.relationshipCount, rels.length);

    // 7. Remove target cleanly
    const delRes = await api(new Request("http://ocean.test/api/v1/backups/targets/gh-main", { method: "DELETE", headers }));
    assert.equal(delRes.status, 200);
  } finally {
    delete process.env.GRAPHWIKI_API_TOKEN;
    delete process.env.BACKUP_DROPBOX_ACCESS_TOKEN;
    delete process.env.BACKUP_BOX_ACCESS_TOKEN;
    delete process.env.BACKUP_GDRIVE_ACCESS_TOKEN;
  }
});

test("CentrMark rendering, page-context metadata parity, origAuthor immutability, and .cmk backups", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  process.env.GRAPHWIKI_API_TOKEN = "test-cmk-admin";
  try {
    const api = createGraphWikiApi({ db, baseConfig: { siteName: "Graph Wiki Demo" } });
    const headers = { Authorization: "Bearer test-cmk-admin", "Content-Type": "application/json" };

    // Enable centrmark alongside markdown (markdown stays preferred at index 0)
    const cfgRes = await api(
      new Request("http://demo.test/api/v1/site/config", {
        method: "PUT",
        headers,
        body: JSON.stringify({ enabledFormats: ["markdown", "centrmark"] }),
      })
    );
    assert.equal(cfgRes.status, 200);
    assert.deepEqual((await cfgRes.json()).config.enabledFormats, ["markdown", "centrmark"]);

    const cmkSrc = `---
description "CentrMark parity article"
audience "Wiki maintainers"
usage_context "Verifying shared GraphWiki metadata"
status "living"
keywords "cmk-parity", "centrmark"
author {
  name "Ryan Johnson"
  harness "antigravity"
  model "gemini-3.5"
}
---
::: warning [title="Note"]
Keep metadata format-agnostic.
:::

Hello @badge[color="green"](v1) and [[Blue_Whale | Blue Whale]].`;

    const put1 = await api(
      new Request("http://demo.test/api/v1/pages/CMK_Parity_Test", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          title: "CMK Parity Test",
          content: cmkSrc,
          contentModel: "centrmark",
          harness: "antigravity",
          model: "gemini-3.5",
        }),
      })
    );
    assert.equal(put1.status, 201);

    // Second edit attempts to overwrite origAuthor -> preserved!
    const put2 = await api(
      new Request("http://demo.test/api/v1/pages/CMK_Parity_Test", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          title: "CMK Parity Test",
          content: cmkSrc + "\n\nUpdated line.",
          contentModel: "centrmark",
          harness: "cursor",
          model: "claude-4.5",
          metadata: { origAuthor: { name: "Someone Else" } },
        }),
      })
    );
    assert.equal(put2.status, 200);

    const got = await (await api(new Request("http://demo.test/api/v1/pages/CMK_Parity_Test"))).json();
    assert.equal(got.page.content_model, "centrmark");
    assert.equal(got.metadata.audience, "Wiki maintainers");
    assert.equal(got.metadata.origAuthor.name, "Ryan Johnson");
    assert.equal(got.metadata.origAuthor.harness, "antigravity");
    assert.equal(got.latestAuthor.harness, "cursor");
    assert.equal(got.latestAuthor.model, "claude-4.5");
    assert.ok(got.page.rendered_html.includes("cmk-admonition-warning"));
    assert.ok(got.page.rendered_html.includes("cmk-badge"));

    // Keyword FTS5 search hit
    const search = await (await api(new Request("http://demo.test/api/v1/search?q=cmk-parity"))).json();
    assert.ok(search.results.some((r) => r.slug === "CMK_Parity_Test"));

    // Backup snapshot uses .cmk extension and preserves metadata in frontmatter
    const snap = buildWikiSnapshot(db, { siteName: "Graph Wiki Demo" });
    const cmkFile = snap.files.find((f) => f.path === "articles/CMK_Parity_Test.cmk");
    assert.ok(cmkFile);
    assert.ok(cmkFile.content.includes('audience: "Wiki maintainers"'));
  } finally {
    delete process.env.GRAPHWIKI_API_TOKEN;
  }
});

test("Disambiguation pages, inbound hatnotes, dynamic lookup, aliases, and AotD exclusion", async () => {
  const db = openGraphWikiDb(":memory:");
  seedDemoDatabase(db);
  process.env.GRAPHWIKI_API_TOKEN = "test-disambig-admin";
  try {
    const api = createGraphWikiApi({ db, baseConfig: { siteName: "Ocean Wiki" } });
    const headers = { Authorization: "Bearer test-disambig-admin", "Content-Type": "application/json" };

    // 1. Seeded Whale disambiguation page
    const whale = await (await api(new Request("http://ocean.test/api/v1/pages/Whale"))).json();
    assert.equal(whale.page.is_disambiguation, true);
    assert.ok(whale.disambiguation);
    assert.equal(whale.disambiguation.term, "Whale");
    const entrySlugs = whale.disambiguation.entries.map((e) => e.slug);
    assert.ok(entrySlugs.includes("Marine_Cetaceans"));
    assert.ok(entrySlugs.includes("Blue_Whale"));
    assert.ok(entrySlugs.includes("Orca"));

    // 2. Inbound hatnotes on disambiguated targets
    const blueWhale = await (await api(new Request("http://ocean.test/api/v1/pages/Blue_Whale"))).json();
    assert.ok(Array.isArray(blueWhale.disambiguatedBy));
    assert.ok(blueWhale.disambiguatedBy.some((r) => r.slug === "Whale"));
    const orca = await (await api(new Request("http://ocean.test/api/v1/pages/Orca"))).json();
    assert.ok(orca.disambiguatedBy.some((r) => r.slug === "Whale"));

    // 3. Index + explicit + dynamic + alias disambiguation endpoints
    const idx = await (await api(new Request("http://ocean.test/api/v1/disambiguation"))).json();
    assert.ok(idx.pages.some((p) => p.slug === "Whale" && p.entry_count >= 3));

    const whaleRes = await (await api(new Request("http://ocean.test/api/v1/disambiguation/Whale"))).json();
    assert.equal(whaleRes.isExplicit, true);
    assert.ok(whaleRes.entries.some((e) => e.slug === "Blue_Whale"));

    const reefRes = await (await api(new Request("http://ocean.test/api/v1/disambiguation/reef"))).json();
    assert.equal(reefRes.isExplicit, false);
    const reefSlugs = reefRes.entries.map((e) => e.slug);
    assert.ok(reefSlugs.includes("Great_Barrier_Reef"));
    assert.ok(reefSlugs.includes("Coral_Reef_Symbiosis"));

    const aliasRes = await (await api(new Request("http://ocean.test/api/v1/disambiguation/Killer_Whale"))).json();
    assert.equal(aliasRes.isExplicit, false);
    assert.ok(aliasRes.entries.some((e) => e.slug === "Orca" && e.source === "alias"));

    // 4. Markup hatnotes and {{disambiguation}} detection without raw HTML injection
    const rendered = renderWikiMarkup(
      `{{disambiguation}}\n{{hatnote|See [[Blue_Whale|Blue Whale]] for the baleen species.}}\n{{distinguish|Orca|Killer Whale}}\n<script>alert(1)</script>`
    );
    assert.equal(rendered.isDisambiguation, true);
    assert.ok(!rendered.html.includes("{{disambiguation}}"));
    assert.ok(rendered.html.includes('class="wiki-hatnote"'));
    assert.ok(rendered.html.includes("Not to be confused with"));
    assert.ok(!rendered.html.includes("<script>"));

    // 5. Creating/editing disambiguation page persists flag & computes size_delta
    const body1 = "{{disambiguation}}\n\n- [[Blue_Whale|Blue Whale]]\n";
    const createRes = await api(
      new Request("http://ocean.test/api/v1/pages/Ray", {
        method: "PUT",
        headers,
        body: JSON.stringify({ title: "Ray (disambiguation)", content: body1, summary: "Create Ray disambig" }),
      })
    );
    assert.equal(createRes.status, 201);
    assert.equal((await createRes.json()).isDisambiguation, true);

    const body2 = `${body1}- [[Orca|Orca]]\n`;
    const editRes = await api(
      new Request("http://ocean.test/api/v1/pages/Ray", {
        method: "PUT",
        headers,
        body: JSON.stringify({ title: "Ray (disambiguation)", content: body2, isDisambiguation: true, summary: "Add Orca" }),
      })
    );
    assert.equal(editRes.status, 200);

    const hist = await (await api(new Request("http://ocean.test/api/v1/pages/Ray/history"))).json();
    assert.equal(hist.revisions.length, 2);
    assert.equal(hist.revisions[0].size_delta, Buffer.byteLength(body2) - Buffer.byteLength(body1));

    // 6. Search exposes is_disambiguation flag
    const search = await (await api(new Request("http://ocean.test/api/v1/search?q=Whale"))).json();
    const whaleHit = search.results.find((r) => r.slug === "Whale");
    assert.ok(whaleHit);
    assert.equal(whaleHit.is_disambiguation, true);

    // 7. POST /api/v1/provenance/claims requires auth and records a claim
    const anonClaim = await api(
      new Request("http://ocean.test/api/v1/provenance/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claimSummary: "Anon note", scopeKey: "v1" }),
      })
    );
    assert.equal(anonClaim.status, 403);

    const okClaim = await api(
      new Request("http://ocean.test/api/v1/provenance/claims", {
        method: "POST",
        headers,
        body: JSON.stringify({
          pageId: blueWhale.page.id,
          nodeId: blueWhale.node.id,
          claimSummary: "Verified dive profile observation.",
          scopeKey: "Survey-2026",
          verificationStatus: "verified",
        }),
      })
    );
    assert.equal(okClaim.status, 201);
    const createdClaim = await okClaim.json();
    assert.equal(createdClaim.claim.verification_status, "verified");

    // Unlisted pages stay readable by direct link and stay out of public indexes
    const hiddenPut = await api(
      new Request("http://ocean.test/api/v1/pages/Shelter_Intake_Notes", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          title: "Shelter Intake Notes",
          content: "Call the shelter desk before sharing this page.",
          isHidden: true,
          summary: "Unlisted resource",
        }),
      })
    );
    assert.equal(hiddenPut.status, 201);
    assert.equal((await hiddenPut.json()).isHidden, true);

    const hiddenGet = await api(new Request("http://ocean.test/api/v1/pages/Shelter_Intake_Notes"));
    assert.equal(hiddenGet.status, 200);
    assert.equal(hiddenGet.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const hiddenPage = await hiddenGet.json();
    assert.equal(hiddenPage.page.is_hidden, true);
    assert.match(hiddenPage.page.raw_content, /shelter desk/);

    const publicSearch = await (await api(new Request("http://ocean.test/api/v1/search?q=Shelter"))).json();
    assert.equal(publicSearch.results.some((r) => r.slug === "Shelter_Intake_Notes"), false);

    const editorSearch = await (
      await api(new Request("http://ocean.test/api/v1/search?q=Shelter", { headers }))
    ).json();
    assert.equal(editorSearch.results.some((r) => r.slug === "Shelter_Intake_Notes"), true);

    const publicList = await (await api(new Request("http://ocean.test/api/v1/pages"))).json();
    assert.equal(publicList.pages.some((p) => p.slug === "Shelter_Intake_Notes"), false);

    const editorList = await (await api(new Request("http://ocean.test/api/v1/pages", { headers }))).json();
    assert.equal(editorList.pages.some((p) => p.slug === "Shelter_Intake_Notes" && p.is_hidden), true);

    const sitemap = await (await api(new Request("http://ocean.test/sitemap.xml"))).text();
    assert.equal(sitemap.includes("Shelter_Intake_Notes"), false);
    assert.equal(sitemap.includes("/wiki/Blue_Whale"), true);

    const publicChanges = await (await api(new Request("http://ocean.test/api/v1/federation/uuid-map/changes?since=0"))).json();
    assert.equal(publicChanges.changes.some((ev) => ev.slug === "Shelter_Intake_Notes"), false);

    const rss = await (await api(new Request("http://ocean.test/feeds/changes.rss"))).text();
    assert.equal(rss.includes("Shelter_Intake_Notes"), false);

    const uuidMap = await (await api(new Request("http://ocean.test/api/v1/federation/uuid-map"))).json();
    assert.equal((uuidMap.map?.entries || []).some((p) => p.slug === "Shelter_Intake_Notes"), false);

    const graphNodes = await (await api(new Request("http://ocean.test/api/v1/graph/nodes"))).json();
    assert.equal((graphNodes.nodes || []).some((n) => n.page_slug === "Shelter_Intake_Notes"), false);

    // 8. Article of the Day never picks a disambiguation page across 30 days
    for (let day = 1; day <= 30; day++) {
      const dateStr = `2026-11-${String(day).padStart(2, "0")}`;
      const ov = await (await api(new Request(`http://ocean.test/api/v1/overview?date=${dateStr}`))).json();
      assert.ok(ov.articleOfTheDay);
      assert.notEqual(ov.articleOfTheDay.slug, "Whale");
      assert.notEqual(ov.articleOfTheDay.slug, "Ray");
    }
  } finally {
    delete process.env.GRAPHWIKI_API_TOKEN;
  }
});
