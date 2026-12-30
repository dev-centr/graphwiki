/**
 * Self-hosted Lottie v5.12.2 animation: a furious cartoon caveman angrily
 * whacking a stack of wiki documents and a prehistoric stone tablet with a
 * giant wooden club because he can't read.
 *
 * Strict alignment rules:
 * - Every static shape group uses `p: [0, 0], a: [0, 0]` so features never drift.
 * - Shape groups are ordered front-to-back (first item in front, last behind).
 * - Pure vector primitives only (no expressions, fonts, or external assets).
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

const makeLayer = (ind: number, nm: string, ks: any, shapes: any[]) => ({
  ddd: 0,
  ind,
  ty: 4,
  nm,
  sr: 1,
  ks,
  ao: 0,
  shapes,
  ip: 0,
  op: 90,
  st: 0,
  bm: 0,
});

const flyingDoc = (
  ind: number,
  nm: string,
  startFrame: number,
  midFrame: number,
  endFrame: number,
  startPos: [number, number],
  apexPos: [number, number],
  endPos: [number, number],
  startRot: number,
  endRot: number,
  accentHex: string
) =>
  makeLayer(
    ind,
    nm,
    layerKs({
      p: {
        a: 1,
        k: [
          kf(0, [startPos[0], startPos[1], 0], true),
          ...(startFrame > 0 ? [kf(startFrame, [startPos[0], startPos[1], 0], true)] : []),
          kf(midFrame, [apexPos[0], apexPos[1], 0], true),
          kf(endFrame, [endPos[0], endPos[1], 0], true),
          ...(endFrame < 90 ? [kfEnd(90, [endPos[0], endPos[1], 0])] : []),
        ],
      },
      r: {
        a: 1,
        k: [
          kf(0, [startRot]),
          ...(startFrame > 0 ? [kf(startFrame, [startRot])] : []),
          kf(endFrame, [endRot]),
          ...(endFrame < 90 ? [kfEnd(90, [endRot])] : []),
        ],
      },
      o: {
        a: 1,
        k: [
          kf(0, [0]),
          ...(startFrame > 0 ? [kf(startFrame, [0])] : []),
          kf(startFrame + 3, [100]),
          kf(endFrame - 6, [100]),
          kf(endFrame, [0]),
          ...(endFrame < 90 ? [kfEnd(90, [0])] : []),
        ],
      },
    }),
    [
      // Front-to-back: title bar & lines on top of crisp white sheet
      group("TitleBar", [rect(13, 3, 1.2, [0, -7]), fill(accentHex)]),
      group("Line1", [rect(13, 1.7, 0.8, [0, -2]), fill("#94A3B8")]),
      group("Line2", [rect(10, 1.7, 0.8, [-1.5, 2.5]), fill("#CBD5E1")]),
      group("Line3", [rect(12, 1.7, 0.8, [-0.5, 6.8]), fill("#CBD5E1")]),
      group("Paper", [rect(20, 25, 2.5), fill("#FFFFFF"), stroke("#64748B", 1.3)]),
    ]
  );

export const CAVEMAN_SEARCH_LOTTIE: Record<string, unknown> = {
  v: "5.12.2",
  fr: 60,
  ip: 0,
  op: 90,
  w: 220,
  h: 140,
  nm: "caveman-clubbing-documents",
  ddd: 0,
  assets: [],
  layers: [
    // Layer 1: Comic Anger Cross-Vein pulsing above caveman's head
    makeLayer(
      1,
      "AngerMark",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [96, 26, 0], true),
            kf(20, [93, 21, 0], true),
            kf(28, [100, 25, 0], true),
            kf(58, [94, 21, 0], true),
            kf(68, [101, 25, 0], true),
            kfEnd(90, [96, 26, 0]),
          ],
        },
        s: {
          a: 1,
          k: [
            kf(0, [85, 85, 100]),
            kf(20, [118, 118, 100]),
            kf(28, [128, 128, 100]),
            kf(42, [82, 82, 100]),
            kf(58, [115, 115, 100]),
            kf(68, [130, 130, 100]),
            kfEnd(90, [85, 85, 100]),
          ],
        },
        r: {
          a: 1,
          k: [kf(0, [-8]), kf(28, [10]), kf(58, [-10]), kf(68, [12]), kfEnd(90, [-8])],
        },
      }),
      [
        // Classic anime/comic anger mark (4 outward curved corners)
        group("Vein1", [path([[-2, -8], [-2, -2], [-8, -2]]), stroke("#EF4444", 2.6)]),
        group("Vein2", [path([[2, -8], [2, -2], [8, -2]]), stroke("#EF4444", 2.6)]),
        group("Vein3", [path([[-8, 2], [-2, 2], [-2, 8]]), stroke("#EF4444", 2.6)]),
        group("Vein4", [path([[8, 2], [2, 2], [2, 8]]), stroke("#EF4444", 2.6)]),
      ]
    ),

    // Layer 2: Spiky Comic Impact Burst right where the club smashes the documents
    makeLayer(
      2,
      "ImpactBurst",
      layerKs({
        p: staticProp([144, 92, 0]),
        s: {
          a: 1,
          k: [
            kf(0, [0, 0, 100]),
            kf(26, [0, 0, 100]),
            kf(29, [118, 118, 100]),
            kf(36, [145, 145, 100]),
            kf(38, [0, 0, 100]),
            kf(66, [0, 0, 100]),
            kf(69, [125, 125, 100]),
            kf(76, [150, 150, 100]),
            kfEnd(90, [0, 0, 100]),
          ],
        },
        o: {
          a: 1,
          k: [
            kf(0, [0]),
            kf(26, [0]),
            kf(28, [100]),
            kf(36, [0]),
            kf(66, [0]),
            kf(68, [100]),
            kf(76, [0]),
            kfEnd(90, [0]),
          ],
        },
      }),
      [
        group("InnerStar", [
          path(
            [
              [0, -13], [4, -5], [13, -6], [6, 1], [11, 10],
              [2, 6], [-4, 13], [-5, 4], [-14, 2], [-6, -4], [-10, -11], [-2, -6],
            ],
            true
          ),
          fill("#FEF08A"),
        ]),
        group("OuterStar", [
          path(
            [
              [0, -21], [6, -7], [21, -10], [9, 1], [18, 15],
              [3, 9], [-6, 21], [-8, 7], [-22, 3], [-10, -6], [-16, -18], [-3, -10],
            ],
            true
          ),
          fill("#F97316"),
          stroke("#B45309", 1.2),
        ]),
      ]
    ),

    // Layer 3-5: Flying wiki pages blasted upward by each club whack
    flyingDoc(3, "FlyingDoc1", 27, 42, 62, [142, 92], [118, 30], [188, 16], -8, 62, "#0078D4"),
    flyingDoc(4, "FlyingDoc2", 29, 48, 70, [148, 94], [184, 34], [210, 58], 10, 118, "#10B981"),
    flyingDoc(5, "FlyingDoc3", 67, 78, 90, [145, 92], [166, 26], [198, 14], -6, -54, "#F59E0B"),

    // Layer 6: Swinging Right Arm + Giant Knobby Wooden Club pivoted at shoulder (82, 82)
    makeLayer(
      6,
      "ClubArm",
      layerKs({
        p: staticProp([82, 82, 0]),
        a: staticProp([0, 0, 0]),
        r: {
          a: 1,
          k: [
            kf(0, [-108]),
            kf(20, [-134]), // angry wind-up #1
            kf(28, [12]),   // WHACK #1 straight onto document pile!
            kf(36, [-28]),  // comic rebound
            kf(58, [-130]), // angry wind-up #2
            kf(68, [14]),   // WHACK #2!
            kf(76, [-34]),  // rebound
            kfEnd(90, [-108]),
          ],
        },
      }),
      [
        // Front-to-back: Fist & thumb gripping handle -> Wood grain/knots -> Club -> Arm
        group("GripKnuckles", [
          ellipse(12, 10.5, [25, 0]),
          fill("#F0BE96"),
          stroke("#8C5530", 1.3),
        ]),
        group("ClubKnots", [
          ellipse(5, 3.8, [56, -5]),
          fill("#5A3214"),
          ellipse(4, 3.2, [65, 3]),
          fill("#5A3214"),
          ellipse(3.6, 2.8, [48, 4]),
          fill("#5A3214"),
        ]),
        group("ClubWood", [
          path(
            [
              [17, -3.5],
              [34, -4.5],
              [52, -10.5],
              [67, -12.5],
              [74, -5],
              [75, 4],
              [67, 12],
              [50, 9.5],
              [34, 4.5],
              [17, 3.5],
            ],
            true,
            undefined,
            undefined,
            "ClubSilhouette"
          ),
          fill("#7C4A22"),
          stroke("#452710", 1.8),
        ]),
        group("Arm", [
          rect(28, 9.5, 4.7, [12, 0]),
          fill("#E8B38B"),
          stroke("#8C5530", 1.3),
        ]),
      ]
    ),

    // Layer 7: Caveman Head (every child group uses a:[0,0], p:[0,0] so face aligns 100%)
    makeLayer(
      7,
      "CavemanHead",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [68, 56, 0], true),
            kf(20, [62, 54, 0], true),  // lean back on wind-up
            kf(28, [74, 59, 0], true),  // lunge forward on WHACK!
            kf(36, [70, 57, 0], true),
            kf(58, [63, 54, 0], true),  // lean back #2
            kf(68, [75, 59, 0], true),  // lunge forward #2
            kf(76, [70, 57, 0], true),
            kfEnd(90, [68, 56, 0]),
          ],
        },
        r: {
          a: 1,
          k: [
            kf(0, [-4]),
            kf(20, [-11]),
            kf(28, [10]),
            kf(36, [3]),
            kf(58, [-10]),
            kf(68, [11]),
            kf(76, [2]),
            kfEnd(90, [-4]),
          ],
        },
      }),
      [
        // 1. Hair fringe tufts cleanly at the top of the forehead (above eyebrows)
        group("HairFringe", [
          ellipse(24, 9.5, [-2, -16]),
          fill("#4A2E1B"),
          ellipse(12, 7.5, [10, -15]),
          fill("#4A2E1B"),
        ]),
        // 2. Angry V-shaped furrowed eyebrows (strictly centered above eyes, a:[0,0], p:[0,0])
        group("AngryBrows", [
          path([[-2.5, -10.5], [5.8, -7.2]]),
          stroke("#3B1F11", 3.1),
          path([[16.5, -10.5], [9.2, -7.2]]),
          stroke("#3B1F11", 3.1),
        ]),
        // 3. Focused glaring pupils + white catchlights (on top of eye whites)
        group("Pupils", [
          ellipse(1.5, 1.5, [5.6, -3.4]),
          fill("#FFFFFF"),
          ellipse(1.4, 1.4, [14.6, -3.4]),
          fill("#FFFFFF"),
          ellipse(4.1, 4.1, [4.8, -2.5]),
          fill("#0F172A"),
          ellipse(3.9, 3.9, [13.8, -2.5]),
          fill("#0F172A"),
        ]),
        // 4. White cartoon eyes
        group("EyesWhite", [
          ellipse(9.5, 9.5, [3, -2.5]),
          fill("#FFFFFF"),
          stroke("#3B1F11", 1.2),
          ellipse(9, 9, [12.2, -2.5]),
          fill("#FFFFFF"),
          stroke("#3B1F11", 1.2),
        ]),
        // 5. Round nose
        group("Nose", [
          ellipse(8.5, 7, [10.5, 3]),
          fill("#E3A67C"),
          stroke("#8C5530", 1.1),
        ]),
        // 6. Crisp white top teeth inside yelling mouth
        group("Teeth", [
          rect(7.2, 2.4, 0.8, [7.6, 8.2]),
          fill("#FFFFFF"),
        ]),
        // 7. Open yelling angry mouth
        group("Mouth", [
          ellipse(10.5, 7.6, [7.6, 10.6]),
          fill("#7F1D1D"),
          stroke("#3B1F11", 1.1),
        ]),
        // 8. Bushy beard framing chin & behind mouth
        group("Beard", [
          ellipse(32, 16, [4, 13.5]),
          fill("#4A2E1B"),
          ellipse(13, 11, [-7.5, 11.5]),
          fill("#4A2E1B"),
          ellipse(13, 11, [14.5, 10.5]),
          fill("#4A2E1B"),
        ]),
        // 9. Warm peach face
        group("Face", [
          ellipse(32, 30, [3, 1]),
          fill("#F0BE96"),
          stroke("#8C5530", 1.3),
        ]),
        // 10. Left ear
        group("Ear", [
          ellipse(8.5, 10.5, [-14.5, 1]),
          fill("#E5AE84"),
          stroke("#8C5530", 1.2),
        ]),
        // 11. Shaggy hair cloud behind head
        group("BackHair", [
          ellipse(44, 38, [-2, -6]),
          fill("#4A2E1B"),
          ellipse(17, 15, [-18, 1]),
          fill("#4A2E1B"),
          ellipse(16, 14, [14, -12.5]),
          fill("#4A2E1B"),
          ellipse(15, 14, [-13, -17.5]),
          fill("#4A2E1B"),
          ellipse(17, 12.5, [4, -21]),
          fill("#4A2E1B"),
        ]),
        // 12. White bone hairpin sticking out top-left of hair
        group(
          "BoneHairpin",
          [
            rect(22, 4.5, 2),
            fill("#F8FAFC"),
            stroke("#64748B", 1.2),
            ellipse(5.5, 5.5, [-11, -2.5]),
            fill("#F8FAFC"),
            stroke("#64748B", 1.2),
            ellipse(5.5, 5.5, [-11, 2.5]),
            fill("#F8FAFC"),
            stroke("#64748B", 1.2),
          ],
          shapeTransform([-18, -18], [0, 0], [100, 100], 32)
        ),
      ]
    ),

    // Layer 8: Left clenched balance arm pumping opposite the club swing
    makeLayer(
      8,
      "BalanceArm",
      layerKs({
        p: staticProp([54, 88, 0]),
        a: staticProp([0, 0, 0]),
        r: {
          a: 1,
          k: [
            kf(0, [135]),
            kf(20, [110]),
            kf(28, [168]),
            kf(58, [112]),
            kf(68, [166]),
            kfEnd(90, [135]),
          ],
        },
      }),
      [
        group("Fist", [ellipse(10.5, 9, [22, 0]), fill("#F0BE96"), stroke("#8C5530", 1.2)]),
        group("Arm", [rect(24, 9, 4.5, [10, 0]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
      ]
    ),

    // Layer 9: Caveman Torso, Spotted Orange Tunic & Feet
    makeLayer(
      9,
      "CavemanBody",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [68, 98, 0], true),
            kf(20, [65, 98, 0], true),
            kf(28, [72, 99, 0], true),
            kf(58, [66, 98, 0], true),
            kf(68, [72, 99, 0], true),
            kfEnd(90, [68, 98, 0]),
          ],
        },
        r: {
          a: 1,
          k: [
            kf(0, [-2]),
            kf(20, [-7]),
            kf(28, [8]),
            kf(36, [2]),
            kf(58, [-6]),
            kf(68, [9]),
            kfEnd(90, [-2]),
          ],
        },
      }),
      [
        // Leopard spots on top of tunic, legs & feet behind
        group("Spots", [
          ellipse(5.5, 4.5, [-10, -4]),
          fill("#5A2C0E"),
          ellipse(4.8, 3.8, [2, 2]),
          fill("#5A2C0E"),
          ellipse(5.2, 4.2, [-8, 10]),
          fill("#5A2C0E"),
          ellipse(4.2, 3.5, [11, 10]),
          fill("#5A2C0E"),
          ellipse(4, 3.5, [7, -4]),
          fill("#5A2C0E"),
        ]),
        group("Tunic", [
          path(
            [
              [-20, -18],
              [14, -12],
              [22, 18],
              [14, 22],
              [7, 17],
              [0, 23],
              [-8, 17],
              [-15, 22],
              [-23, 16],
            ],
            true
          ),
          fill("#E07A2F"),
          stroke("#7C2D12", 1.5),
        ]),
        group("LeftLeg", [rect(10, 18, 4, [-10, 22]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
        group("RightLeg", [rect(10, 18, 4, [10, 22]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
        group("LeftFoot", [ellipse(15, 7, [-11, 30]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
        group("RightFoot", [ellipse(15, 7, [12, 30]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
      ]
    ),

    // Layer 10: Squashing Document Stack
    makeLayer(
      10,
      "DocumentStack",
      layerKs({
        p: staticProp([146, 114, 0]),
        a: staticProp([0, 8, 0]),
        s: {
          a: 1,
          k: [
            kf(0, [100, 100, 100]),
            kf(26, [100, 100, 100]),
            kf(29, [114, 78, 100]),  // SQUASH!
            kf(36, [97, 105, 100]),
            kf(42, [100, 100, 100]),
            kf(66, [100, 100, 100]),
            kf(69, [116, 76, 100]),  // SQUASH #2!
            kf(76, [97, 104, 100]),
            kfEnd(90, [100, 100, 100]),
          ],
        },
      }),
      [
        group("DocBaseLines", [
          rect(24, 2.2, 1, [0, -6]),
          fill("#0078D4", 80),
          rect(28, 2, 1, [-1, 1]),
          fill("#94A3B8", 85),
        ]),
        group(
          "DocBase3",
          [rect(42, 12, 2, [2, -6]), fill("#FFFFFF"), stroke("#64748B", 1.2)],
          shapeTransform([0, 0], [0, 0], [100, 100], 3)
        ),
        group(
          "DocBase2",
          [rect(44, 12, 2, [-2, 1]), fill("#F8FAFC"), stroke("#64748B", 1.2)],
          shapeTransform([0, 0], [0, 0], [100, 100], -4)
        ),
        group("DocBase1", [rect(44, 12, 2, [0, 8]), fill("#E2E8F0"), stroke("#64748B", 1.2)]),
      ]
    ),

    // Layer 11: Cracked Prehistoric Stone Tablet jolting on each whack
    makeLayer(
      11,
      "StoneTablet",
      layerKs({
        p: staticProp([182, 96, 0]),
        a: staticProp([0, 0, 0]),
        r: {
          a: 1,
          k: [
            kf(0, [11]),
            kf(27, [11]),
            kf(30, [19]),
            kf(38, [10]),
            kf(44, [11]),
            kf(67, [11]),
            kf(70, [20]),
            kf(78, [10]),
            kfEnd(90, [11]),
          ],
        },
      }),
      [
        group("Carvings", [
          rect(18, 2.6, 1, [0, -14]),
          fill("#475569", 75),
          rect(22, 2.2, 1, [0, -6]),
          fill("#475569", 65),
          rect(16, 2.2, 1, [-3, 2]),
          fill("#475569", 65),
          rect(20, 2.2, 1, [0, 10]),
          fill("#475569", 65),
        ]),
        group("TabletCrack", [
          path([[-18, -4], [-10, -2], [-7, 4]]),
          stroke("#475569", 1.6),
        ]),
        group("Slab", [
          path([[-18, -26], [12, -28], [19, -20], [18, 26], [-19, 26], [-17, -4]], true),
          fill("#94A3B8"),
          stroke("#475569", 1.8),
        ]),
      ]
    ),

    // Layer 12: Ground Shadow
    makeLayer(
      12,
      "GroundShadow",
      layerKs({ p: staticProp([120, 128, 0]) }),
      [group("Shadow", [ellipse(162, 13), fill("#0F172A", 16)])]
    ),
  ],
};
