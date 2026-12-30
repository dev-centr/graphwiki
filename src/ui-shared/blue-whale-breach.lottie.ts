/**
 * Self-hosted Lottie v5.12.2 pure vector animation: a massive blue whale
 * erupting out of deep-ocean waves, soaring high across the full frame in a
 * dramatic breaching arc, crashing back down in a towering splash crown, and
 * following up with a giant crescent tail-slap before looping seamlessly.
 *
 * Strict alignment rules:
 * - Every static shape group uses `p: [0, 0], a: [0, 0]` so features never drift.
 * - Lottie `parent` links keep tail fluke and pectoral fin anchored to the body.
 * - Shape groups are ordered front-to-back (first item in front, last behind).
 * - Layers are ordered front-to-back (lower `ind` in front, higher `ind` behind).
 * - Pure vector primitives only (compatible with `lottie_light`, zero external assets).
 */

const rgb = (hex: string): [number, number, number, number] => {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(4)), Number(g.toFixed(4)), Number(b.toFixed(4)), 1];
};

const staticProp = (k: any) => ({ a: 0, k });

const kf = (t: number, s: number[], isPos = false) => ({
  t,
  s,
  i: isPos ? { x: 0.42, y: 1 } : { x: [0.42], y: [1] },
  o: isPos ? { x: 0.58, y: 0 } : { x: [0.58], y: [0] },
  ...(isPos ? { to: [0, 0, 0], ti: [0, 0, 0] } : {}),
});

const kfEnd = (t: number, s: number[]) => ({ t, s });

const shapeTransform = (
  p: [number, number] = [0, 0],
  a: [number, number] = [0, 0],
  s: [number, number] = [100, 100],
  r = 0,
  o = 100
) => ({
  ty: "tr",
  p: staticProp(p),
  a: staticProp(a),
  s: staticProp(s),
  r: staticProp(r),
  o: staticProp(o),
  sk: staticProp(0),
  sa: staticProp(0),
  nm: "Transform",
});

const layerKs = (opts: { p?: any; a?: any; s?: any; r?: any; o?: any }) => ({
  o: opts.o ?? staticProp(100),
  r: opts.r ?? staticProp(0),
  p: opts.p ?? staticProp([0, 0, 0]),
  a: opts.a ?? staticProp([0, 0, 0]),
  s: opts.s ?? staticProp([100, 100, 100]),
});

const fill = (hex: string, o = 100) => ({
  ty: "fl",
  c: staticProp(rgb(hex)),
  o: staticProp(o),
  r: 1,
  bm: 0,
  nm: "Fill",
});

const stroke = (hex: string, w = 2, o = 100) => ({
  ty: "st",
  c: staticProp(rgb(hex)),
  o: staticProp(o),
  w: staticProp(w),
  lc: 2,
  lj: 2,
  ml: 4,
  bm: 0,
  nm: "Stroke",
});

const ellipse = (w: number, h: number, p: [number, number] = [0, 0], nm = "Ellipse") => ({
  ty: "el",
  s: staticProp([w, h]),
  p: staticProp(p),
  d: 1,
  nm,
});

const rect = (w: number, h: number, r = 0, p: [number, number] = [0, 0], nm = "Rect") => ({
  ty: "rc",
  d: 1,
  s: staticProp([w, h]),
  p: staticProp(p),
  r: staticProp(r),
  nm,
});

const path = (
  v: Array<[number, number]>,
  closed = false,
  i?: Array<[number, number]>,
  o?: Array<[number, number]>,
  nm = "Path"
) => ({
  ty: "sh",
  d: 1,
  ks: staticProp({
    c: closed,
    v,
    i: i ?? v.map(() => [0, 0]),
    o: o ?? v.map(() => [0, 0]),
  }),
  nm,
});

const group = (nm: string, items: any[], tr = shapeTransform()) => ({
  ty: "gr",
  nm,
  it: [...items, tr],
});

const makeLayer = (ind: number, nm: string, ks: any, shapes: any[], parent?: number) => ({
  ddd: 0,
  ind,
  ty: 4,
  nm,
  sr: 1,
  ...(parent !== undefined ? { parent } : {}),
  ks,
  ao: 0,
  shapes,
  ip: 0,
  op: 90,
  st: 0,
  bm: 0,
});

/** Helper to build a stylized multi-lobe wave crest spanning wider than the 760px canvas for horizontal drift. */
function makeWaveStrip(
  baseY: number,
  amp: number,
  color: string,
  crestColor?: string,
  crestWidth = 3,
  crestOpacity = 70
) {
  const step = 120;
  const startX = -140;
  const count = 9; // spans -140..940
  const topV: Array<[number, number]> = [];
  const topI: Array<[number, number]> = [];
  const topO: Array<[number, number]> = [];

  for (let idx = 0; idx <= count; idx++) {
    const x = startX + idx * step;
    const y = baseY + (idx % 2 === 0 ? -amp : amp);
    topV.push([x, y]);
    topI.push([-step * 0.36, 0]);
    topO.push([step * 0.36, 0]);
  }

  const fillV: Array<[number, number]> = [...topV, [940, 340], [-140, 340]];
  const fillI: Array<[number, number]> = [...topI, [0, 0], [0, 0]];
  const fillO: Array<[number, number]> = [...topO, [0, 0], [0, 0]];

  const items: any[] = [];
  if (crestColor) {
    items.push(group("WaveCrest", [path(topV, false, topI, topO, "CrestCurve"), stroke(crestColor, crestWidth, crestOpacity)]));
  }
  items.push(group("WaveBody", [path(fillV, true, fillI, fillO, "WaveFill"), fill(color)]));
  return items;
}

/** Helper to create a compact splash-crown spray burst anchored at [0, 0] waterline. */
function makeSplashPlume(scaleFactor = 1, tint = "#e6f6ff", accent = "#8fd3ff") {
  const s = scaleFactor;
  return [
    // Flying droplets
    group("Drop1", [ellipse(11 * s, 16 * s, [-68 * s, -96 * s]), fill(tint, 95)]),
    group("Drop2", [ellipse(13 * s, 19 * s, [-26 * s, -126 * s]), fill(tint, 95)]),
    group("Drop3", [ellipse(12 * s, 17 * s, [28 * s, -122 * s]), fill(tint, 95)]),
    group("Drop4", [ellipse(10 * s, 14 * s, [72 * s, -90 * s]), fill(tint, 90)]),
    group("Drop5", [ellipse(8 * s, 11 * s, [-96 * s, -58 * s]), fill(accent, 90)]),
    group("Drop6", [ellipse(9 * s, 12 * s, [96 * s, -60 * s]), fill(accent, 90)]),
    // Central billowing crown
    group("CrownCore", [
      path(
        [
          [-102 * s, 4 * s],
          [-84 * s, -54 * s],
          [-56 * s, -28 * s],
          [-34 * s, -92 * s],
          [-10 * s, -48 * s],
          [8 * s, -108 * s],
          [32 * s, -54 * s],
          [56 * s, -84 * s],
          [76 * s, -36 * s],
          [102 * s, 4 * s],
        ],
        true,
        [
          [0, 0],
          [-10 * s, 20 * s],
          [-10 * s, 8 * s],
          [-8 * s, 24 * s],
          [-6 * s, 8 * s],
          [-8 * s, 28 * s],
          [-6 * s, 8 * s],
          [-6 * s, 20 * s],
          [-8 * s, 8 * s],
          [0, 0],
        ],
        [
          [0, 0],
          [12 * s, -14 * s],
          [8 * s, -10 * s],
          [10 * s, -20 * s],
          [8 * s, -12 * s],
          [10 * s, -22 * s],
          [10 * s, -12 * s],
          [10 * s, -16 * s],
          [10 * s, 12 * s],
          [0, 0],
        ],
        "SplashCrown"
      ),
      fill(tint, 94),
    ]),
    // Inner cyan-aqua splash skirt for depth
    group("CrownSkirt", [
      path(
        [
          [-118 * s, 6 * s],
          [-78 * s, -36 * s],
          [-34 * s, -56 * s],
          [6 * s, -62 * s],
          [46 * s, -48 * s],
          [86 * s, -32 * s],
          [122 * s, 6 * s],
        ],
        true,
        [
          [0, 0],
          [-16 * s, 14 * s],
          [-16 * s, 10 * s],
          [-16 * s, 8 * s],
          [-14 * s, 6 * s],
          [-16 * s, 8 * s],
          [0, 0],
        ],
        [
          [0, 0],
          [16 * s, -10 * s],
          [16 * s, -8 * s],
          [14 * s, -8 * s],
          [14 * s, -6 * s],
          [14 * s, 12 * s],
          [0, 0],
        ],
        "SplashSkirt"
      ),
      fill(accent, 68),
    ]),
  ];
}

// --- Foreground & Midground Waves (ind 2 & ind 8) ---

const foregroundWaves = makeLayer(
  2,
  "ForegroundWaves",
  layerKs({
    p: {
      a: 1,
      k: [kf(0, [0, 0, 0], true), kf(45, [-60, 4, 0], true), kfEnd(90, [0, 0, 0])],
    },
  }),
  [
    ...makeWaveStrip(206, 10, "#092746", "#8fd3ff", 3.5, 80),
    // Extra deep subtle trough highlight below waterline
    group("SubFoam", [
      path(
        [
          [-40, 232],
          [180, 224],
          [410, 238],
          [650, 226],
          [860, 236],
        ],
        false,
        [
          [0, 0],
          [-60, 0],
          [-60, 0],
          [-60, 0],
          [-60, 0],
        ],
        [
          [60, 0],
          [60, 0],
          [60, 0],
          [60, 0],
          [0, 0],
        ]
      ),
      stroke("#3c8bc4", 2.2, 34),
    ]),
  ]
);

const midgroundWaves = makeLayer(
  8,
  "MidgroundWaves",
  layerKs({
    p: {
      a: 1,
      k: [kf(0, [-40, 0, 0], true), kf(45, [20, -4, 0], true), kfEnd(90, [-40, 0, 0])],
    },
  }),
  makeWaveStrip(190, 8, "#124273", "#64b2e6", 2.2, 52)
);

// --- Splash Bursts & Shockwave Rings (ind 3) ---

const launchSplash = makeLayer(
  3,
  "LaunchSplash",
  layerKs({
    p: staticProp([182, 198, 0]),
    s: {
      a: 1,
      k: [
        kf(0, [35, 25, 100]),
        kf(8, [92, 108, 100]),
        kf(20, [122, 62, 100]),
        kfEnd(28, [132, 18, 100]),
      ],
    },
    o: {
      a: 1,
      k: [kf(0, [95]), kf(10, [100]), kf(22, [40]), kfEnd(29, [0])],
    },
  }),
  makeSplashPlume(0.72)
);

const impactSplash = makeLayer(
  10,
  "ImpactSplash",
  layerKs({
    p: staticProp([562, 198, 0]),
    s: {
      a: 1,
      k: [
        kf(0, [10, 10, 100]),
        kf(42, [10, 10, 100]),
        kf(48, [118, 134, 100]),
        kf(60, [145, 96, 100]),
        kfEnd(74, [158, 22, 100]),
      ],
    },
    o: {
      a: 1,
      k: [
        kf(0, [0]),
        kf(42, [0]),
        kf(46, [100]),
        kf(58, [92]),
        kf(69, [38]),
        kfEnd(75, [0]),
      ],
    },
  }),
  makeSplashPlume(1.02)
);

const impactFoamRing = makeLayer(
  11,
  "ImpactFoamRing",
  layerKs({
    p: staticProp([562, 206, 0]),
    s: {
      a: 1,
      k: [
        kf(0, [18, 30, 100]),
        kf(44, [24, 38, 100]),
        kf(58, [132, 95, 100]),
        kfEnd(76, [225, 115, 100]),
      ],
    },
    o: {
      a: 1,
      k: [kf(0, [0]), kf(44, [0]), kf(49, [92]), kf(64, [45]), kfEnd(76, [0])],
    },
  }),
  [
    group("RingInner", [ellipse(150, 22, [0, 0]), stroke("#e6f6ff", 4, 92)]),
    group("RingOuter", [ellipse(210, 30, [0, 0]), stroke("#7ec4f2", 2.8, 70)]),
  ]
);

const tailSlapSplash = makeLayer(
  12,
  "TailSlapSplash",
  layerKs({
    p: staticProp([562, 198, 0]),
    s: {
      a: 1,
      k: [
        kf(0, [10, 10, 100]),
        kf(68, [10, 10, 100]),
        kf(74, [96, 102, 100]),
        kfEnd(88, [128, 16, 100]),
      ],
    },
    o: {
      a: 1,
      k: [kf(0, [0]), kf(68, [0]), kf(72, [98]), kf(82, [45]), kfEnd(89, [0])],
    },
  }),
  makeSplashPlume(0.68)
);

// --- Secondary Giant Tail-Slap (ind 4, emerges after the whale plunges) ---

const tailSlapFluke = makeLayer(
  4,
  "TailSlapFluke",
  layerKs({
    p: {
      a: 1,
      k: [
        kf(0, [562, 290, 0], true),
        kf(52, [562, 286, 0], true),
        kf(62, [562, 188, 0], true),
        kf(67, [562, 184, 0], true),
        kf(73, [562, 250, 0], true),
        kfEnd(80, [562, 292, 0]),
      ],
    },
    r: {
      a: 1,
      k: [kf(0, [0]), kf(52, [-14]), kf(62, [-8]), kf(67, [-2]), kf(73, [14]), kfEnd(80, [18])],
    },
    o: {
      a: 1,
      k: [kf(0, [0]), kf(51, [0]), kf(55, [100]), kf(74, [100]), kfEnd(80, [0])],
    },
  }),
  [
    // Subtle sunlit highlight across fluke ridge
    group("FlukeRidge", [
      path(
        [
          [-68, -68],
          [-26, -54],
          [0, -42],
          [28, -56],
          [72, -70],
        ],
        false,
        [
          [0, 0],
          [-16, -2],
          [-10, 4],
          [-12, -2],
          [-16, 4],
        ],
        [
          [16, 4],
          [12, 2],
          [10, 4],
          [16, -2],
          [0, 0],
        ]
      ),
      stroke("#7ec4f2", 2.6, 80),
    ]),
    // Giant crescent fluke + stock
    group("FlukeBody", [
      path(
        [
          [-20, 48],
          [-12, -16],
          [-22, -38],
          [-86, -68],
          [-46, -74],
          [-14, -56],
          [0, -46],
          [14, -56],
          [48, -74],
          [88, -68],
          [22, -38],
          [12, -16],
          [20, 48],
        ],
        true,
        [
          [0, 0],
          [0, 20],
          [4, 12],
          [22, 16],
          [-14, 2],
          [-10, -8],
          [0, 0],
          [10, -8],
          [14, 2],
          [-22, 16],
          [-4, 12],
          [0, 20],
          [0, 0],
        ],
        [
          [0, -20],
          [-2, -10],
          [-20, -14],
          [12, -10],
          [16, 2],
          [6, 6],
          [0, 0],
          [-6, 6],
          [-16, 2],
          [-12, -10],
          [20, -14],
          [2, -10],
          [0, 0],
        ]
      ),
      fill("#1e64a3"),
      stroke("#0f3961", 2.4),
    ]),
  ]
);

// --- Massive Blue Whale Rig (ind 6 = Body, ind 7 = Tail Fluke, ind 5 = Pectoral Fin) ---

const whaleBody = makeLayer(
  6,
  "WhaleBody",
  layerKs({
    p: {
      a: 1,
      k: [
        kf(0, [146, 266, 0], true),
        kf(13, [274, 128, 0], true),
        kf(24, [388, 92, 0], true),
        kf(36, [498, 146, 0], true),
        kf(48, [576, 268, 0], true),
        kf(58, [646, 355, 0], true),
        kfEnd(90, [646, 355, 0]),
      ],
    },
    r: {
      a: 1,
      k: [
        kf(0, [-40]),
        kf(13, [-20]),
        kf(24, [2]),
        kf(36, [28]),
        kf(48, [44]),
        kf(58, [52]),
        kfEnd(90, [52]),
      ],
    },
    o: {
      a: 1,
      k: [kf(0, [100]), kf(50, [100]), kf(56, [0]), kfEnd(90, [0])],
    },
  }),
  [
    // 1. Eye glint
    group("EyeGlint", [ellipse(3.6, 3.6, [123, -6]), fill("#ffffff", 95)]),
    // 2. Expressive dark eye
    group("Eye", [ellipse(8.5, 8.5, [125, -4]), fill("#081d33")]),
    // 3. Gentle curved mouthline
    group("MouthLine", [
      path(
        [
          [174, 8],
          [134, 14],
          [88, 16],
        ],
        false,
        [
          [0, 0],
          [14, -2],
          [18, 2],
        ],
        [
          [-16, 4],
          [-18, 2],
          [0, 0],
        ]
      ),
      stroke("#0f3961", 2.4, 92),
    ]),
    // 4. Blowhole ridge detail
    group("Blowhole", [
      path(
        [
          [90, -34],
          [104, -36],
        ],
        false
      ),
      stroke("#0f3961", 2.2, 68),
    ]),
    // 5. Iconic rorqual pleated throat grooves
    group("ThroatGrooves", [
      path([[156, 20], [92, 27], [14, 29]], false, [[0, 0], [22, -2], [26, 1]], [[-22, 2], [-26, 1], [0, 0]]),
      path([[148, 27], [84, 34], [6, 36]], false, [[0, 0], [22, -2], [26, 1]], [[-22, 2], [-26, 1], [0, 0]]),
      path([[136, 34], [74, 41], [-2, 42]], false, [[0, 0], [20, -2], [24, 1]], [[-20, 2], [-24, 1], [0, 0]]),
      path([[122, 41], [62, 47], [-14, 47]], false, [[0, 0], [18, -2], [24, 1]], [[-18, 2], [-24, 1], [0, 0]]),
      path([[102, 47], [46, 51], [-24, 49]], false, [[0, 0], [16, -1], [22, 1]], [[-16, 1], [-22, 1], [0, 0]]),
      stroke("#5c9ed6", 1.8, 76),
    ]),
    // 6. Pale-ice ventral throat/belly
    group("VentralBelly", [
      path(
        [
          [173, 10],
          [138, 35],
          [66, 52],
          [-26, 48],
          [-104, 32],
          [-162, 18],
          [-148, 12],
          [-64, 20],
          [32, 20],
          [122, 15],
        ],
        true,
        [
          [0, 0],
          [18, -8],
          [30, 0],
          [34, 4],
          [26, 8],
          [18, 4],
          [0, 0],
          [-32, 0],
          [-36, 2],
          [-32, 2],
        ],
        [
          [-10, 14],
          [-24, 12],
          [-34, 0],
          [-30, -4],
          [-22, -6],
          [0, 0],
          [30, 2],
          [34, 2],
          [32, 0],
          [20, -2],
        ]
      ),
      fill("#d9f0ff"),
    ]),
    // 7. Sunlit dorsal highlight ribbon
    group("DorsalHighlight", [
      path(
        [
          [158, -14],
          [94, -36],
          [-8, -44],
          [-92, -32],
          [-156, -14],
        ],
        false,
        [
          [0, 0],
          [24, 4],
          [36, 0],
          [30, -4],
          [22, -6],
        ],
        [
          [-22, -10],
          [-34, -4],
          [-34, 2],
          [-24, 6],
          [0, 0],
        ]
      ),
      stroke("#7ec4f2", 5.5, 62),
    ]),
    // 8. Upper flank blue sheen
    group("FlankSheen", [
      path(
        [
          [152, -2],
          [66, -14],
          [-36, -14],
          [-132, -4],
          [-158, 12],
          [-64, 20],
          [42, 20],
          [134, 12],
        ],
        true,
        [
          [0, 0],
          [34, 0],
          [38, 0],
          [34, -2],
          [0, 0],
          [-32, 0],
          [-36, 0],
          [-32, 2],
        ],
        [
          [-30, -8],
          [-34, -2],
          [-36, 2],
          [-10, 6],
          [30, 2],
          [36, 0],
          [32, 0],
          [12, -4],
        ]
      ),
      fill("#3485c9", 72),
    ]),
    // 9. Main Blue Whale body silhouette + small hooked dorsal fin
    group("BodySilhouette", [
      path(
        [
          [178, -2],
          [136, -30],
          [52, -48],
          [-50, -42],
          [-78, -38],
          [-92, -62],
          [-104, -38],
          [-118, -32],
          [-174, -14],
          [-196, -8],
          [-196, 12],
          [-170, 20],
          [-98, 36],
          [-18, 48],
          [68, 52],
          [142, 34],
          [174, 8],
        ],
        true,
        [
          [2, -8],
          [22, 8],
          [38, 0],
          [38, -2],
          [12, -2],
          [8, 6],
          [-2, -10],
          [6, -2],
          [22, -6],
          [10, -2],
          [0, -8],
          [-10, -4],
          [-26, -6],
          [-32, -2],
          [-34, 0],
          [-26, 12],
          [-6, 12],
        ],
        [
          [-14, -16],
          [-30, -14],
          [-38, 0],
          [-10, 0],
          [-10, -10],
          [-6, 6],
          [-4, 4],
          [-22, 6],
          [-12, 2],
          [0, 8],
          [12, 4],
          [26, 6],
          [30, 6],
          [34, 2],
          [30, 0],
          [20, -12],
          [4, -4],
        ]
      ),
      fill("#1e64a3"),
      stroke("#0f3961", 2.4),
    ]),
  ]
);

const whaleTailFluke = makeLayer(
  7,
  "WhaleTailFluke",
  layerKs({
    p: staticProp([-190, 2, 0]),
    r: {
      a: 1,
      k: [
        kf(0, [-24]),
        kf(13, [18]),
        kf(24, [-14]),
        kf(36, [22]),
        kf(48, [-20]),
        kfEnd(90, [-20]),
      ],
    },
  }),
  [
    group("TailFlukeHighlight", [
      path(
        [
          [-6, -4],
          [-42, -26],
          [-64, -42],
        ],
        false,
        [
          [0, 0],
          [12, 6],
          [10, 6],
        ],
        [
          [-14, -6],
          [-12, -6],
          [0, 0],
        ]
      ),
      stroke("#7ec4f2", 2.4, 72),
    ]),
    group("TailFlukeShape", [
      path(
        [
          [4, -10],
          [-32, -20],
          [-66, -46],
          [-58, -14],
          [-36, 2],
          [-58, 18],
          [-64, 48],
          [-30, 22],
          [4, 12],
        ],
        true,
        [
          [0, 0],
          [16, 2],
          [12, 16],
          [-6, -12],
          [0, 0],
          [-6, -10],
          [12, -16],
          [14, -4],
          [0, 0],
        ],
        [
          [-16, -2],
          [-14, -6],
          [12, 12],
          [8, 8],
          [8, 8],
          [8, 12],
          [12, -14],
          [16, -4],
          [0, 0],
        ]
      ),
      fill("#1e64a3"),
      stroke("#0f3961", 2.2),
    ]),
  ],
  6 // parent: WhaleBody
);

const whalePectoralFin = makeLayer(
  5,
  "WhalePectoralFin",
  layerKs({
    p: staticProp([48, 28, 0]),
    r: {
      a: 1,
      k: [
        kf(0, [18]),
        kf(13, [-24]),
        kf(24, [24]),
        kf(36, [-12]),
        kf(48, [16]),
        kfEnd(90, [16]),
      ],
    },
  }),
  [
    group("FinHighlight", [
      path(
        [
          [-6, 8],
          [-44, 30],
          [-70, 50],
        ],
        false
      ),
      stroke("#7ec4f2", 2.2, 66),
    ]),
    group("FinShape", [
      path(
        [
          [4, -4],
          [-36, 12],
          [-78, 56],
          [-42, 46],
          [-8, 22],
          [14, 4],
        ],
        true,
        [
          [0, 0],
          [16, -8],
          [16, -18],
          [-14, 8],
          [-14, 10],
          [-6, 6],
        ],
        [
          [-16, 4],
          [-16, 12],
          [18, 2],
          [16, -8],
          [10, -8],
          [0, 0],
        ]
      ),
      fill("#2672b5"),
      stroke("#0f3961", 2.2),
    ]),
  ],
  6 // parent: WhaleBody
);

// --- Deep-Ocean Twilight Backdrop (ind 9) ---

const oceanBackdrop = makeLayer(
  9,
  "OceanBackdrop",
  layerKs({}),
  [
    // Rising ambient underwater bubbles near surface
    group("BubbleDrift", [
      ellipse(7, 7, [108, 214]),
      ellipse(5, 5, [316, 222]),
      ellipse(8, 8, [642, 216]),
      fill("#8fd3ff", 48),
    ]),
    // Soft diagonal sky/horizon light rays behind the whale apex
    group("Sunbeams", [
      path(
        [
          [210, 0],
          [340, 0],
          [470, 200],
          [290, 200],
        ],
        true
      ),
      fill("#4ca7e6", 16),
    ]),
    group("SunbeamTwo", [
      path(
        [
          [450, 0],
          [545, 0],
          [660, 200],
          [520, 200],
        ],
        true
      ),
      fill("#7ec4f2", 12),
    ]),
    // Distant soft horizon mist clouds
    group("MistClouds", [
      ellipse(220, 48, [130, 86]),
      ellipse(180, 40, [630, 74]),
      ellipse(260, 56, [395, 168]),
      fill("#3482bd", 22),
    ]),
    // Horizon luminous band
    group("HorizonGlow", [rect(780, 88, 0, [380, 174]), fill("#1f679e", 72)]),
    // Deep ocean base below horizon
    group("DeepWater", [rect(780, 130, 0, [380, 246]), fill("#0a2544")]),
    // Twilight atmospheric sky base
    group("SkyBackdrop", [rect(780, 200, 0, [380, 96]), fill("#0d2f54")]),
  ]
);

/**
 * Full-area breaching Blue Whale Lottie v5.12.2 payload (`760×300`, 30 fps, 3s loop).
 */
export const BLUE_WHALE_BREACH_LOTTIE: Record<string, unknown> = {
  v: "5.12.2",
  fr: 30,
  ip: 0,
  op: 90,
  w: 760,
  h: 300,
  nm: "BlueWhaleBreach",
  ddd: 0,
  assets: [],
  layers: [
    foregroundWaves,
    tailSlapSplash,
    impactFoamRing,
    impactSplash,
    launchSplash,
    tailSlapFluke,
    whalePectoralFin,
    whaleBody,
    whaleTailFluke,
    midgroundWaves,
    oceanBackdrop,
  ],
};
