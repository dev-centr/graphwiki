/**
 * Self-hosted Lottie v5.12.2 animation: a cartoon caveman frantically
 * rummaging through a stack of wiki documents and a prehistoric stone tablet
 * with a magnifying glass while a comic "?" bobs overhead.
 *
 * Pure vector primitives (no expressions, external images, or font layers) so
 * `lottie-web/build/player/lottie_light` renders it identically across browsers
 * on both light and dark surfaces.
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

const layerKs = (opts: {
  p?: any;
  a?: any;
  s?: any;
  r?: any;
  o?: any;
}) => ({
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
  op: 120,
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
          ...(endFrame < 120 ? [kfEnd(120, [endPos[0], endPos[1], 0])] : []),
        ],
      },
      r: {
        a: 1,
        k: [
          kf(0, [startRot]),
          ...(startFrame > 0 ? [kf(startFrame, [startRot])] : []),
          kf(endFrame, [endRot]),
          ...(endFrame < 120 ? [kfEnd(120, [endRot])] : []),
        ],
      },
      o: {
        a: 1,
        k: [
          kf(0, [0]),
          ...(startFrame > 0 ? [kf(startFrame, [0])] : []),
          kf(startFrame + 6, [100]),
          kf(endFrame - 10, [100]),
          kf(endFrame, [0]),
          ...(endFrame < 120 ? [kfEnd(120, [0])] : []),
        ],
      },
    }),
    [
      group("TitleBar", [rect(14, 3, 1.5, [0, -7.5]), fill(accentHex)]),
      group("Line1", [rect(14, 1.8, 0.9, [0, -2]), fill("#94A3B8")]),
      group("Line2", [rect(11, 1.8, 0.9, [-1.5, 2.5]), fill("#CBD5E1")]),
      group("Line3", [rect(13, 1.8, 0.9, [-0.5, 7]), fill("#CBD5E1")]),
      group("Paper", [
        rect(22, 27, 2.5),
        fill("#FFFFFF"),
        stroke("#64748B", 1.3),
      ]),
    ]
  );

export const CAVEMAN_SEARCH_LOTTIE: Record<string, unknown> = {
  v: "5.12.2",
  fr: 60,
  ip: 0,
  op: 120,
  w: 220,
  h: 140,
  nm: "caveman-searching-documents",
  ddd: 0,
  assets: [],
  layers: [
    // Layer 1: Comic Question Mark bobbing above caveman
    makeLayer(
      1,
      "QuestionMark",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [96, 22, 0], true),
            kf(30, [98, 16, 0], true),
            kf(60, [95, 23, 0], true),
            kf(90, [98, 15, 0], true),
            kfEnd(120, [96, 22, 0]),
          ],
        },
        r: {
          a: 1,
          k: [kf(0, [6]), kf(30, [-10]), kf(60, [8]), kf(90, [-8]), kfEnd(120, [6])],
        },
        o: {
          a: 1,
          k: [kf(0, [95]), kf(30, [100]), kf(55, [65]), kf(85, [100]), kfEnd(120, [95])],
        },
      }),
      [
        group("QCurve", [
          path(
            [
              [-4.5, -5.5],
              [0, -10],
              [5, -5.5],
              [0.5, -0.5],
              [0, 3],
            ],
            false,
            [
              [0, 0],
              [-3, 0],
              [0, -3],
              [2.8, -1.5],
              [0, -1.5],
            ],
            [
              [0, -3],
              [3, 0],
              [0, 2.5],
              [-1, 1],
              [0, 0],
            ]
          ),
          stroke("#0078D4", 3),
        ]),
        group("QDot", [ellipse(3.6, 3.6, [0, 8.5]), fill("#0078D4")]),
      ]
    ),

    // Layer 2: Tiny sparkle glint near question mark
    makeLayer(
      2,
      "Sparkle",
      layerKs({
        p: staticProp([114, 18, 0]),
        s: {
          a: 1,
          k: [kf(0, [30, 30, 100]), kf(30, [110, 110, 100]), kf(60, [40, 40, 100]), kf(90, [105, 105, 100]), kfEnd(120, [30, 30, 100])],
        },
        o: {
          a: 1,
          k: [kf(0, [40]), kf(30, [100]), kf(60, [45]), kf(90, [95]), kfEnd(120, [40])],
        },
      }),
      [
        group("Star", [
          path(
            [
              [0, -5],
              [1.4, -1.4],
              [5, 0],
              [1.4, 1.4],
              [0, 5],
              [-1.4, 1.4],
              [-5, 0],
              [-1.4, -1.4],
            ],
            true
          ),
          fill("#FFB900"),
        ]),
      ]
    ),

    // Layer 3-5: Staggered flying documents tossed out of the pile
    flyingDoc(3, "FlyingDoc1", 0, 24, 52, [142, 92], [116, 36], [192, 18], -10, 44, "#0078D4"),
    flyingDoc(4, "FlyingDoc2", 32, 62, 94, [146, 94], [176, 32], [122, 14], 8, -38, "#10B981"),
    flyingDoc(5, "FlyingDoc3", 68, 92, 118, [144, 92], [196, 48], [156, 16], -4, 34, "#F59E0B"),

    // Layer 6: Sweeping Magnifying Glass + Caveman Right Hand
    makeLayer(
      6,
      "MagnifyingGlass",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [118, 76, 0], true),
            kf(30, [148, 86, 0], true),
            kf(60, [168, 72, 0], true),
            kf(90, [132, 66, 0], true),
            kfEnd(120, [118, 76, 0]),
          ],
        },
        r: {
          a: 1,
          k: [kf(0, [-14]), kf(30, [8]), kf(60, [18]), kf(90, [-8]), kfEnd(120, [-14])],
        },
      }),
      [
        // Rim & glint on top of translucent lens, handle & hand behind
        group("InnerRim", [ellipse(25, 25), stroke("#60A5FA", 1.2, 80)]),
        group("Rim", [ellipse(28, 28), stroke("#1E40AF", 4)]),
        group("Glint", [
          path(
            [
              [-7, -5],
              [-4, -8],
              [0, -9],
            ],
            false
          ),
          stroke("#FFFFFF", 2.4, 88),
        ]),
        group("Lens", [ellipse(26, 26), fill("#7DD3FC", 40)]),
        group("GripHand", [
          ellipse(12, 10, [-15, 16]),
          fill("#F0BE96"),
          stroke("#8C5530", 1.3),
        ]),
        group(
          "Handle",
          [rect(6, 22, 3), fill("#7C4A22"), stroke("#452710", 1.4)],
          shapeTransform([-14, 15], [0, 0], [100, 100], 42)
        ),
      ]
    ),

    // Layer 7: Caveman Head (bobbing & scanning)
    makeLayer(
      7,
      "CavemanHead",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [68, 56, 0], true),
            kf(30, [71, 53, 0], true),
            kf(60, [69, 57, 0], true),
            kf(90, [72, 53, 0], true),
            kfEnd(120, [68, 56, 0]),
          ],
        },
        r: {
          a: 1,
          k: [kf(0, [-4]), kf(30, [6]), kf(60, [-2]), kf(90, [7]), kfEnd(120, [-4])],
        },
      }),
      [
        // Lottie renders shape group items top-to-bottom (first item in front, last behind)
        // Top hair fringe tuft
        group("HairFringe", [
          ellipse(24, 10, [-2, -16]),
          fill("#4A2E1B"),
          ellipse(12, 8, [10, -15]),
          fill("#4A2E1B"),
        ]),
        // Thick furrowed animated unibrow
        group(
          "Unibrow",
          [
            path(
              [
                [-5, -11.5],
                [6.5, -9.2],
                [17.5, -11.8],
              ],
              false
            ),
            stroke("#3B1F11", 4.2),
          ],
          {
            ty: "tr",
            p: {
              a: 1,
              k: [
                kf(0, [0, 0], false),
                kf(30, [0, -1.6], false),
                kf(60, [0, 0.8], false),
                kf(90, [0, -1.8], false),
                kfEnd(120, [0, 0]),
              ],
            },
            a: staticProp([6, -10]),
            s: staticProp([100, 100]),
            r: {
              a: 1,
              k: [kf(0, [-3]), kf(30, [5]), kf(60, [-4]), kf(90, [6]), kfEnd(120, [-3])],
            },
            o: staticProp(100),
            sk: staticProp(0),
            sa: staticProp(0),
            nm: "Transform",
          }
        ),
        // Darting pupils tracking documents
        group(
          "Pupils",
          [
            ellipse(1.5, 1.5, [4.3, -4.1]),
            fill("#FFFFFF"),
            ellipse(1.4, 1.4, [13.8, -4.1]),
            fill("#FFFFFF"),
            ellipse(4.2, 4.2, [3.5, -3.2]),
            fill("#0F172A"),
            ellipse(4.0, 4.0, [13, -3.2]),
            fill("#0F172A"),
          ],
          {
            ty: "tr",
            p: {
              a: 1,
              k: [
                kf(0, [-1, 0], false),
                kf(30, [2, 1.2], false),
                kf(60, [2.2, -0.5], false),
                kf(90, [-0.5, -1], false),
                kfEnd(120, [-1, 0]),
              ],
            },
            a: staticProp([0, 0]),
            s: staticProp([100, 100]),
            r: staticProp(0),
            o: staticProp(100),
            sk: staticProp(0),
            sa: staticProp(0),
            nm: "Transform",
          }
        ),
        // White eyes
        group("EyesWhite", [
          ellipse(10, 10.5, [2, -3.5]),
          fill("#FFFFFF"),
          stroke("#3B1F11", 1.2),
          ellipse(9.5, 10, [11.5, -3.5]),
          fill("#FFFFFF"),
          stroke("#3B1F11", 1.2),
        ]),
        // Round cartoon nose
        group("Nose", [ellipse(9, 7.5, [11, 3]), fill("#E3A67C"), stroke("#8C5530", 1.1)]),
        // Open curious mouth
        group("Mouth", [ellipse(9, 7, [7, 12]), fill("#3B1F11")]),
        // Bushy beard around chin
        group("Beard", [
          ellipse(34, 17, [4, 14]),
          fill("#4A2E1B"),
          ellipse(14, 12, [-8, 12]),
          fill("#4A2E1B"),
          ellipse(14, 12, [15, 11]),
          fill("#4A2E1B"),
        ]),
        // Face ellipse
        group("Face", [ellipse(34, 32, [3, 2]), fill("#F0BE96"), stroke("#8C5530", 1.3)]),
        // Left ear
        group("Ear", [ellipse(9, 11, [-17, 1]), fill("#E5AE84"), stroke("#8C5530", 1.2)]),
        // Shaggy hair silhouette behind head
        group("BackHair", [
          ellipse(46, 40, [-2, -6]),
          fill("#4A2E1B"),
          ellipse(18, 16, [-19, 1]),
          fill("#4A2E1B"),
          ellipse(17, 15, [15, -13]),
          fill("#4A2E1B"),
          ellipse(16, 15, [-14, -18]),
          fill("#4A2E1B"),
          ellipse(18, 13, [4, -22]),
          fill("#4A2E1B"),
        ]),
        // Bone hairpin sticking out left-top of hair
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
          shapeTransform([-18, -19], [0, 0], [100, 100], 32)
        ),
      ]
    ),

    // Layer 8: Rummaging Arm reaching into the paper stack
    makeLayer(
      8,
      "DiggingArm",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [86, 86, 0], true),
            kf(20, [92, 92, 0], true),
            kf(40, [88, 82, 0], true),
            kf(60, [94, 93, 0], true),
            kf(80, [88, 83, 0], true),
            kf(100, [93, 91, 0], true),
            kfEnd(120, [86, 86, 0]),
          ],
        },
        r: {
          a: 1,
          k: [
            kf(0, [14]),
            kf(20, [34]),
            kf(40, [6]),
            kf(60, [32]),
            kf(80, [8]),
            kf(100, [28]),
            kfEnd(120, [14]),
          ],
        },
      }),
      [
        group("Arm", [rect(34, 9.5, 4.7, [14, 0]), fill("#E8B38B"), stroke("#8C5530", 1.2)]),
        group("Hand", [ellipse(11, 9, [31, 0]), fill("#F0BE96"), stroke("#8C5530", 1.2)]),
      ]
    ),

    // Layer 9: Caveman Body & Spotted Tunic
    makeLayer(
      9,
      "CavemanBody",
      layerKs({
        p: {
          a: 1,
          k: [
            kf(0, [68, 98, 0], true),
            kf(30, [69, 97, 0], true),
            kf(60, [68, 98.5, 0], true),
            kf(90, [69, 97, 0], true),
            kfEnd(120, [68, 98, 0]),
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
        // One-shoulder orange-ochre tunic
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
        // Legs & feet
        group("LeftLeg", [rect(10, 18, 4, [-10, 22]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
        group("RightLeg", [rect(10, 18, 4, [10, 22]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
        group("LeftFoot", [ellipse(15, 7, [-11, 30]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
        group("RightFoot", [ellipse(15, 7, [12, 30]), fill("#E3A67C"), stroke("#8C5530", 1.2)]),
      ]
    ),

    // Layer 10: Foreground Document Stack
    makeLayer(
      10,
      "DocumentStack",
      layerKs({
        p: staticProp([144, 108, 0]),
      }),
      [
        group("DocBaseLines", [
          rect(24, 2.2, 1, [0, -6]),
          fill("#0078D4", 75),
          rect(28, 2, 1, [-1, 1]),
          fill("#94A3B8", 80),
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

    // Layer 11: Prehistoric Stone Tablet leaning right
    makeLayer(
      11,
      "StoneTablet",
      layerKs({
        p: staticProp([178, 94, 0]),
        r: staticProp(11),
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
          path(
            [
              [-18, -4],
              [-10, -2],
              [-7, 4],
            ],
            false
          ),
          stroke("#475569", 1.6),
        ]),
        group("Slab", [
          path(
            [
              [-18, -26],
              [12, -28],
              [19, -20],
              [18, 26],
              [-19, 26],
              [-17, -4],
            ],
            true
          ),
          fill("#94A3B8"),
          stroke("#475569", 1.8),
        ]),
      ]
    ),

    // Layer 12: Subtle Ground Shadow
    makeLayer(
      12,
      "GroundShadow",
      layerKs({
        p: staticProp([118, 128, 0]),
      }),
      [group("Shadow", [ellipse(158, 13), fill("#0F172A", 16)])]
    ),
  ],
};
