import { FederationService } from "./federation.js";
import { GraphRepository } from "./graph.js";
import { renderWikiMarkup } from "./render.js";
const DEMO_PAGES = [
    {
        slug: "Pelagic_Ocean_Zones",
        title: "Pelagic Ocean Zones",
        summary: "Vertical stratification of the open ocean from sunlit epipelagic waters down to pitch-black abyssal plains.",
        categories: ["Ocean Zones", "Habitats"],
        nodeKey: "zone:pelagic",
        entityKind: "zone",
        entryPointTier: 1,
        sliceTags: ["overview", "habitats"],
        body: `## Overview
Marine biologists divide the open water column into five depth zones defined by sunlight penetration, hydrostatic pressure, and temperature gradients.

## Primary Zones
- **Epipelagic (0–200 m):** Sunlit surface layer sustaining photosynthesis, kelp forests, and [[Great_Barrier_Reef|coral reefs]].
- **Mesopelagic (200–1,000 m):** Dim twilight zone traversed nightly by migrating lanternfish and [[Giant_Squid|giant squid]].
- **Bathypelagic & Abyssal (1,000–6,000 m):** Cold, dark high-pressure realm anchored by [[Hydrothermal_Vent_Ecosystems|hydrothermal vents]].`,
    },
    {
        slug: "Marine_Cetaceans",
        title: "Marine Cetaceans",
        summary: "Fully aquatic marine mammals including baleen giants and echolocating toothed whales, dolphins, and porpoises.",
        categories: ["Marine Mammals", "Taxonomy"],
        nodeKey: "group:cetaceans",
        entityKind: "group",
        entryPointTier: 1,
        sliceTags: ["overview", "species"],
        body: `## Overview
Cetaceans evolved from terrestrial artiodactyl ancestors roughly 50 million years ago into streamlined ocean swimmers spanning polar pack ice to tropical trenches.

## Featured Species
- [[Blue_Whale|Blue Whale]] — filter-feeding baleen whale and the largest animal known to have lived.
- [[Orca|Orca]] — apex toothed cetacean with culturally transmitted vocal dialects and hunting strategies.`,
    },
    {
        slug: "Coral_Reef_Symbiosis",
        title: "Coral Reef Symbiosis",
        summary: "Mutualistic partnership between reef-building stony corals, photosynthetic zooxanthellae, and reef fauna.",
        categories: ["Ecology", "Habitats"],
        nodeKey: "group:reef-symbiosis",
        entityKind: "group",
        entryPointTier: 1,
        sliceTags: ["overview", "habitats"],
        body: `## Overview
Coral reefs thrive in nutrient-poor tropical seas because stony coral polyps shelter photosynthetic algae (*Symbiodiniaceae*) that supply up to 90% of the host's daily energy.

## Representative Reef
- [[Great_Barrier_Reef|Great Barrier Reef]] — world's largest interconnected coral reef system spanning over 2,300 km.`,
    },
    {
        slug: "Chemosynthetic_Deep_Sea",
        title: "Chemosynthetic Deep Sea",
        summary: "Sunlight-free food webs powered by bacteria oxidizing hydrogen sulfide and methane emerging from the seafloor.",
        categories: ["Deep Sea", "Ecology"],
        nodeKey: "group:chemosynthesis",
        entityKind: "group",
        entryPointTier: 1,
        sliceTags: ["overview", "habitats"],
        body: `## Overview
Far below the reach of sunlight, chemosynthetic microbes convert volcanic fluids and dissolved minerals into organic carbon that sustains dense oasis communities.

## Active Sites
- [[Hydrothermal_Vent_Ecosystems|Hydrothermal Vent Ecosystems]] — mineral chimneys colonized by giant tube worms and vent crabs.`,
    },
    {
        slug: "Blue_Whale",
        title: "Blue Whale",
        summary: "The largest animal on Earth, migrating thousands of kilometers annually between polar krill blooms and temperate calving grounds.",
        categories: ["Whales", "Marine Mammals"],
        nodeKey: "species:blue-whale",
        entityKind: "species",
        entryPointTier: 1,
        sliceTags: ["species"],
        body: `## Overview
The blue whale (*Balaenoptera musculus*) is a rorqual baleen whale capable of engulfing up to 90 metric tons of krill-laden water in a single lunge dive. Its low-frequency 14–20 Hz songs travel hundreds of kilometers through the deep sound channel.

![Blue whale gliding through sunlit pelagic ocean water](/media/blue-whale.jpg)

## Quick Facts
| Metric | Typical Range |
| --- | --- |
| Body Length | 24–30 m |
| Adult Mass | 100–170 metric tons |
| Routine Dive Depth | 100–200 m (max ~500 m) |
| Vocalization Level | 180–188 dB re 1 µPa |

> [!WARNING]
> Commercial vessel strikes and underwater shipping noise remain major conservation pressures along coastal migration corridors.

## Related Topics
- [[Marine_Cetaceans|Marine Cetaceans]] — evolutionary lineage and baleen filter feeding.
- [[Orca|Orca]] — the only natural predator known to target adult blue whales.
- [[Pelagic_Ocean_Zones|Pelagic Ocean Zones]] — epipelagic krill shelves and upwelling zones.`,
    },
    {
        slug: "Giant_Squid",
        title: "Giant Squid",
        summary: "Elusive deep-water cephalopod equipped with the largest eyes in the animal kingdom and serrated feeding tentacle clubs.",
        categories: ["Cephalopods", "Deep Sea"],
        nodeKey: "species:giant-squid",
        entityKind: "species",
        entryPointTier: 1,
        sliceTags: ["species"],
        body: `## Overview
The giant squid (*Architeuthis dux*) inhabits continental slopes and submarine canyons in the mesopelagic twilight zone, growing up to 12–13 meters from mantle tip to feeding tentacles.

![Giant squid drifting through the bioluminescent midnight zone](/media/giant-squid.jpg)

## Anatomy & Predation
- **Eyes:** Dinner-plate diameter (up to 27 cm) tuned to detect faint bioluminescent flashes from approaching sperm whales.
- **Habitat:** Linked closely to nutrient-rich [[Pelagic_Ocean_Zones|mesopelagic slopes]] between 300 and 1,000 meters.
- **Cataloging:** Documented via deep-towed ROV cameras in the [[Ocean_Field_Catalog|Ocean Field Catalog]].`,
    },
    {
        slug: "Orca",
        title: "Orca",
        summary: "Apex oceanic dolphin organized into matrilineal pods with distinct vocal dialects and specialized prey cultures.",
        categories: ["Whales", "Marine Mammals"],
        nodeKey: "species:orca",
        entityKind: "species",
        entryPointTier: 1,
        sliceTags: ["species"],
        body: `## Overview
Orcas (*Orcinus orca*) are the largest members of the dolphin family (*Delphinidae*) and occupy every ocean basin from Antarctic sea ice to warm equatorial currents.

## Pod Cultures
Different ecotypes rarely interbreed and maintain completely separate foraging traditions — from salmon-specialist resident pods to transient marine-mammal hunters that occasionally pursue [[Blue_Whale|blue whales]].`,
    },
    {
        slug: "Great_Barrier_Reef",
        title: "Great Barrier Reef",
        summary: "World's largest coral reef ecosystem spanning roughly 2,900 individual reefs off the coast of Queensland, Australia.",
        categories: ["Reefs", "Habitats"],
        nodeKey: "habitat:coral-reef",
        entityKind: "habitat",
        entryPointTier: 1,
        sliceTags: ["habitats"],
        body: `## Overview
Visible from low Earth orbit, the Great Barrier Reef supports over 1,500 fish species, 400 coral species, sea turtles, manta rays, and seasonal humpback nurseries in sunlit shallow lagoons.

![Tropical coral reef ecosystem with staghorn corals and clownfish](/media/coral-reef.jpg)

## Ecological Foundation
Its calcium carbonate architecture is built through [[Coral_Reef_Symbiosis|coral reef symbiosis]] inside the nutrient-clear upper shelf of the [[Pelagic_Ocean_Zones|epipelagic zone]].`,
    },
    {
        slug: "Hydrothermal_Vent_Ecosystems",
        title: "Hydrothermal Vent Ecosystems",
        summary: "Deep-sea volcanic oases where superheated mineral plumes support dense clusters of giant tube worms and vent crabs.",
        categories: ["Deep Sea", "Habitats"],
        nodeKey: "habitat:hydrothermal-vents",
        entityKind: "habitat",
        entryPointTier: 0,
        sliceTags: ["habitats"],
        body: `## Overview
Black smoker chimneys form along mid-ocean ridges where seawater percolates through hot basaltic crust, heats above 350 °C, and erupts back into near-freezing abyssal water rich in metal sulfides.

![Deep-sea black smoker hydrothermal vent surrounded by giant tube worms](/media/hydrothermal-vent.jpg)

## Oasis Life
Giant tube worms (*Riftia pachyptila*) lack mouths and digestive tracts, relying completely on internal [[Chemosynthetic_Deep_Sea|chemosynthetic bacteria]] to oxidize hydrogen sulfide.`,
    },
    {
        slug: "Ocean_Field_Catalog",
        title: "Ocean Field Catalog",
        summary: "Curated index of public oceanographic expeditions, acoustic whale surveys, and deep-sea ROV image archives.",
        categories: ["Sources"],
        nodeKey: "src:ocean-catalog",
        entityKind: "source",
        entryPointTier: 1,
        sliceTags: ["sources"],
        body: `## Primary Expeditions & Archives
- **NOAA Ocean Exploration:** Multibeam bathymetry and live ROV video streams across seamounts and vent fields.
- **MBARI Deep-Sea Guide:** Taxonomic records of mesopelagic cephalopods including [[Giant_Squid|Architeuthis dux]].
- **IWC Cetacean Assessments:** Long-term migration tracking and acoustic density surveys for [[Blue_Whale|blue whales]].`,
    },
];
const DEMO_EDGES = [
    ["group:cetaceans", "species:blue-whale", "includes", 1],
    ["group:cetaceans", "species:orca", "includes", 1],
    ["zone:pelagic", "species:giant-squid", "inhabits", 1],
    ["group:reef-symbiosis", "habitat:coral-reef", "symbiotic_with", 1],
    ["group:chemosynthesis", "habitat:hydrothermal-vents", "powered_by", 1],
    ["species:orca", "species:blue-whale", "preys_on", 0],
    ["species:giant-squid", "zone:pelagic", "depends_on", 0],
    ["habitat:hydrothermal-vents", "zone:pelagic", "depends_on", 0],
    ["src:ocean-catalog", "species:blue-whale", "documents", 1],
    ["src:ocean-catalog", "species:giant-squid", "documents", 1],
    ["src:ocean-catalog", "habitat:hydrothermal-vents", "documents", 1],
];
/** Idempotent marine-themed sample cross-wiki links showing Friend Wiki, Subscribed To, and Subscriber buckets. */
function seedDemoFederationConnections(db) {
    const subCount = db.prepare("SELECT COUNT(*) AS c FROM federation_subscriptions").get().c;
    const inboundCount = db.prepare("SELECT COUNT(*) AS c FROM federation_subscribers").get().c;
    if (subCount > 0 || inboundCount > 0)
        return;
    const now = new Date().toISOString();
    const insSub = db.prepare(`INSERT OR IGNORE INTO federation_subscriptions
     (slug, display_name, base_url, prefix, listing_kind, show_in_footer, capabilities_json, uuid_map_url, changes_url, feed_url, webhook_secret, webhook_registered, entry_count, last_synced_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'related', 1, '["uuid_map_crosslink","public_feed_watch","related_footer"]', ?, ?, ?, '', 0, ?, ?, ?, ?)`);
    insSub.run("deepsea", "Deep-Sea Ecology Atlas", "https://deepsea-atlas.example.org", "deepsea", "https://deepsea-atlas.example.org/api/v1/federation/uuid-map", "https://deepsea-atlas.example.org/api/v1/federation/uuid-map/changes", "https://deepsea-atlas.example.org/feeds/uuid-map.atom", 42, now, now, now);
    insSub.run("acoustics", "Pelagic Acoustics Index", "https://pelagic-acoustics.example.org", "acoustics", "https://pelagic-acoustics.example.org/api/v1/federation/uuid-map", "https://pelagic-acoustics.example.org/api/v1/federation/uuid-map/changes", "https://pelagic-acoustics.example.org/feeds/uuid-map.atom", 19, now, now, now);
    const insInbound = db.prepare(`INSERT OR IGNORE INTO federation_subscribers
     (base_url, display_name, prefix, descriptor_url, status, first_notified_at, last_notified_at)
     VALUES (?, ?, ?, ?, 'active', ?, ?)`);
    insInbound.run("https://deepsea-atlas.example.org", "Deep-Sea Ecology Atlas", "deepsea", "https://deepsea-atlas.example.org/.well-known/wiki-federation.json", now, now);
    insInbound.run("https://tidepool-notes.example.org", "Coastal Tidepool Notes", "tidepool", "https://tidepool-notes.example.org/.well-known/wiki-federation.json", now, now);
}
/** Idempotent marine-themed disambiguation page and species aliases for Ocean Wiki. */
function seedDemoDisambiguation(db) {
    const graph = new GraphRepository(db);
    const fed = new FederationService(db);
    const ensureAliases = (nodeKey, aliases) => {
        const existingNode = graph.getNodeByKey(nodeKey);
        if (!existingNode)
            return;
        const prevAliases = Array.isArray(existingNode.metadata?.aliases) ? existingNode.metadata.aliases : [];
        const merged = Array.from(new Set([...prevAliases, ...aliases]));
        if (merged.length !== prevAliases.length) {
            db.prepare("UPDATE graph_nodes SET metadata_json = ? WHERE id = ?").run(JSON.stringify({ ...existingNode.metadata, aliases: merged }), existingNode.id);
        }
    };
    ensureAliases("species:orca", ["Killer Whale", "Orcinus orca"]);
    ensureAliases("species:blue-whale", ["Balaenoptera musculus", "Sulphur-bottom whale"]);
    const existingWhale = db.prepare("SELECT id FROM pages WHERE slug = 'Whale' LIMIT 1").get();
    let whalePageId = existingWhale?.id;
    if (!whalePageId) {
        const body = `{{disambiguation}}

**Whale** may refer to several marine mammal groups and species in Ocean Wiki:

- [[Marine_Cetaceans|Marine Cetaceans]] — the broader aquatic mammal order covering both baleen and toothed whales.
- [[Blue_Whale|Blue Whale]] — the largest animal known to have lived, a baleen rorqual whale.
- [[Orca|Orca]] — an apex toothed dolphin commonly known as the killer whale.`;
        const summary = "Whale may refer to several marine mammal groups and species in Ocean Wiki.";
        const categories = ["Disambiguation", "Marine Mammals"];
        const rendered = renderWikiMarkup(body);
        const ins = db
            .prepare("INSERT INTO pages (title, full_title, slug, is_disambiguation, rendered_html, rendered_toc_json, plain_text, categories_json, summary) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)")
            .run("Whale (disambiguation)", "Whale (disambiguation)", "Whale", rendered.html, JSON.stringify(rendered.toc), rendered.plainText, JSON.stringify(categories), summary);
        whalePageId = Number(ins.lastInsertRowid);
        const rev = db
            .prepare("INSERT INTO revisions (page_id, raw_content, summary, author_name, source_kind, size_bytes, size_delta) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .run(whalePageId, body, "Initial Ocean Wiki disambiguation seed", "ocean-seed", "seed", Buffer.byteLength(body), Buffer.byteLength(body));
        db.prepare("UPDATE pages SET latest_rev_id = ? WHERE id = ?").run(rev.lastInsertRowid, whalePageId);
        db.prepare("INSERT INTO pages_fts (slug, title, categories, body) VALUES (?, ?, ?, ?)").run("Whale", "Whale (disambiguation)", JSON.stringify(categories), rendered.plainText);
        fed.ensurePageIdentity(whalePageId, "Whale");
    }
    graph.upsertNode({
        nodeKey: "disambig:whale",
        pageId: whalePageId,
        entityKind: "disambiguation",
        displayName: "Whale (disambiguation)",
        summary: "Whale may refer to several marine mammal groups and species in Ocean Wiki.",
        entryPointTier: 0,
        sliceTags: [],
    });
    const disambigTargets = [
        ["group:cetaceans", "Marine mammal order covering baleen and toothed whales"],
        ["species:blue-whale", "Largest known animal; baleen rorqual whale"],
        ["species:orca", "Apex toothed dolphin commonly called the killer whale"],
    ];
    for (const [toKey, label] of disambigTargets) {
        if (graph.getNodeByKey(toKey)) {
            graph.addEdge({
                fromNodeKey: "disambig:whale",
                toNodeKey: toKey,
                edgeType: "disambiguates",
                rootEligible: false,
                label,
            });
        }
    }
}
/** Idempotent marine-biology seed for the Ocean Wiki live demo instance. */
export function seedDemoDatabase(db) {
    const existing = db.prepare("SELECT COUNT(*) AS c FROM pages").get().c;
    if (existing > 0) {
        const hasOceanSeed = db.prepare("SELECT 1 FROM pages WHERE slug = 'Blue_Whale' LIMIT 1").get();
        if (hasOceanSeed) {
            seedDemoFederationConnections(db);
            seedDemoDisambiguation(db);
        }
        return;
    }
    const graph = new GraphRepository(db);
    const fed = new FederationService(db);
    for (const p of DEMO_PAGES) {
        const rendered = renderWikiMarkup(p.body);
        const ins = db
            .prepare("INSERT INTO pages (title, full_title, slug, rendered_html, rendered_toc_json, plain_text, categories_json, summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .run(p.title, p.title, p.slug, rendered.html, JSON.stringify(rendered.toc), rendered.plainText, JSON.stringify(p.categories), p.summary);
        const pageId = Number(ins.lastInsertRowid);
        const rev = db
            .prepare("INSERT INTO revisions (page_id, raw_content, summary, author_name, source_kind, size_bytes) VALUES (?, ?, ?, ?, ?, ?)")
            .run(pageId, p.body, "Initial Ocean Wiki seed", "ocean-seed", "seed", Buffer.byteLength(p.body));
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
    // Configure Ocean Wiki's own marine-biology relationship views in the database
    db.prepare("DELETE FROM slice_definitions").run();
    graph.upsertSlice({
        slug: "overview",
        name: "Ocean Overview",
        description: "Zones, groups, habitats, and major marine relationships.",
        edgeTypes: ["includes", "inhabits", "symbiotic_with", "powered_by"],
        rootKinds: ["zone", "group"],
        includeContextual: false,
        sortOrder: 1,
    });
    graph.upsertSlice({
        slug: "species",
        name: "Species & Life",
        description: "Marine taxa, groups, and predator-prey links.",
        edgeTypes: ["includes", "preys_on", "inhabits"],
        rootKinds: ["group", "species"],
        includeContextual: true,
        sortOrder: 2,
    });
    graph.upsertSlice({
        slug: "habitats",
        name: "Habitats",
        description: "Ocean zones, coral reefs, vents, and ecosystem dependencies.",
        edgeTypes: ["inhabits", "symbiotic_with", "powered_by", "depends_on"],
        rootKinds: ["zone", "habitat"],
        includeContextual: true,
        sortOrder: 3,
    });
    graph.upsertSlice({
        slug: "food_web",
        name: "Food Web",
        description: "Predation, symbiosis, energy sources, and habitat dependencies.",
        edgeTypes: ["preys_on", "depends_on", "symbiotic_with", "powered_by"],
        rootKinds: ["species", "habitat", "group", "zone"],
        includeContextual: true,
        sortOrder: 4,
    });
    graph.upsertSlice({
        slug: "sources",
        name: "Field Archives",
        description: "Oceanographic expeditions, surveys, and reference catalogs.",
        edgeTypes: ["documents", "observed_in"],
        rootKinds: ["source"],
        includeContextual: false,
        sortOrder: 5,
    });
    const whale = graph.getNodeByKey("species:blue-whale");
    const squid = graph.getNodeByKey("species:giant-squid");
    if (whale) {
        graph.addClaim({
            nodeId: whale.id,
            pageId: whale.page_id,
            scopeKey: "NOAA-SO-2026",
            scopeLabel: "Southern Ocean Acoustic Survey 2026",
            claimSummary: "Antarctic blue whale Z-call detections increased across late-autumn ice-edge hydrophones.",
            verificationStatus: "verified",
            authorName: "ocean-survey",
            authorTier: "maintainer",
        });
    }
    if (squid) {
        graph.addClaim({
            nodeId: squid.id,
            pageId: squid.page_id,
            scopeKey: "MBARI-ROV-2025",
            scopeLabel: "Monterey Canyon ROV Log 2025",
            claimSummary: "Submersible low-light cameras documented mesopelagic squid hovering motionless at 715 m depth.",
            verificationStatus: "observed",
            authorName: "deep-rov-team",
            authorTier: "community",
        });
    }
    seedDemoFederationConnections(db);
    seedDemoDisambiguation(db);
}
