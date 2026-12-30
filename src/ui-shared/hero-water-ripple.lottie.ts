/**
 * Self-hosted Lottie v5.12.2 pure vector animation: a single atmospheric
 * water-drop impact radiating 4 staggered concentric elliptical ripples
 * across a wide perspective surface (`900×420`, 30 fps, ~3.67s cascade).
 *
 * Pure vector primitives only (`lottie_light` compatible, zero external assets).
 */

const rgb = (hex: string): [number, number, number, number] => {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(4)), Number(g.toFixed(4)), Number(b.toFixed(4)), 1];
};

const staticProp = (k: any) => ({ a: 0, k });

const kf = (t: number, s: number[]) => ({
  t,
  s,
  i: { x: [0.2], y: [1] },
  o: { x: [0.35], y: [0] },
});

const kfEnd = (t: number, s: number[]) => ({ t, s });

const shapeTransform = () => ({
  ty: "tr",
  p: staticProp([0, 0]),
  a: staticProp([0, 0]),
  s: staticProp([100, 100]),
  r: staticProp(0),
  o: staticProp(100),
  sk: staticProp(0),
  sa: staticProp(0),
  nm: "Transform",
});

function makeRippleLayer(
  ind: number,
  name: string,
  startFrame: number,
  duration: number,
  endRx: number,
  strokeHex: string,
  strokeWidthStart: number,
  strokeWidthEnd: number,
  peakOpacity: number
) {
  const endRy = Math.round(endRx / 1.45);
  const peakFrame = Math.min(startFrame + Math.round(duration * 0.14), startFrame + duration - 2);
  const fadeStartFrame = Math.min(startFrame + Math.round(duration * 0.36), startFrame + duration - 2);
  const endFrame = Math.min(startFrame + duration, 110);

  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: name,
    sr: 1,
    ks: {
      o: {
        a: 1,
        k: [
          kf(0, [0]),
          ...(startFrame > 0 ? [kf(startFrame, [0])] : []),
          kf(peakFrame, [peakOpacity]),
          kf(fadeStartFrame, [Math.round(peakOpacity * 0.72)]),
          kfEnd(endFrame, [0]),
        ],
      },
      r: staticProp(0),
      p: staticProp([450, 185, 0]),
      a: staticProp([0, 0, 0]),
      s: staticProp([100, 100, 100]),
    },
    ao: 0,
    shapes: [
      {
        ty: "gr",
        nm: `${name}Group`,
        it: [
          {
            ty: "el",
            d: 1,
            p: staticProp([0, 0]),
            s: {
              a: 1,
              k: [
                kf(startFrame, [16, 11]),
                kf(Math.round(startFrame + duration * 0.45), [Math.round(endRx * 0.62), Math.round(endRy * 0.62)]),
                kfEnd(endFrame, [endRx, endRy]),
              ],
            },
            nm: "RippleEllipse",
          },
          {
            ty: "st",
            c: staticProp(rgb(strokeHex)),
            o: staticProp(100),
            w: {
              a: 1,
              k: [kf(startFrame, [strokeWidthStart]), kfEnd(endFrame, [strokeWidthEnd])],
            },
            lc: 2,
            lj: 2,
            ml: 4,
            bm: 0,
            nm: "RippleStroke",
          },
          shapeTransform(),
        ],
      },
    ],
    ip: 0,
    op: 110,
    st: 0,
    bm: 0,
  };
}

/** Delicate center impact dimple + falling droplet crown right as the drop hits at [450, 185]. */
const impactDimple = {
  ddd: 0,
  ind: 1,
  ty: 4,
  nm: "ImpactDimple",
  sr: 1,
  ks: {
    o: {
      a: 1,
      k: [kf(0, [95]), kf(6, [85]), kf(18, [28]), kfEnd(24, [0])],
    },
    r: staticProp(0),
    p: staticProp([450, 185, 0]),
    a: staticProp([0, 0, 0]),
    s: staticProp([100, 100, 100]),
  },
  ao: 0,
  shapes: [
    {
      ty: "gr",
      nm: "ImpactGroup",
      it: [
        {
          ty: "el",
          d: 1,
          p: staticProp([0, 0]),
          s: {
            a: 1,
            k: [kf(0, [14, 10]), kf(10, [46, 32]), kfEnd(24, [82, 56])],
          },
          nm: "DimpleRing",
        },
        {
          ty: "fl",
          c: staticProp(rgb("#8fd3ff")),
          o: {
            a: 1,
            k: [kf(0, [45]), kf(8, [20]), kfEnd(22, [0])],
          },
          r: 1,
          bm: 0,
          nm: "DimpleFill",
        },
        {
          ty: "st",
          c: staticProp(rgb("#8fd3ff")),
          o: staticProp(100),
          w: staticProp(2.6),
          lc: 2,
          lj: 2,
          ml: 4,
          bm: 0,
          nm: "DimpleStroke",
        },
        shapeTransform(),
      ],
    },
  ],
  ip: 0,
  op: 110,
  st: 0,
  bm: 0,
};

/**
 * Giant semi-transparent water-drop ripple Lottie (`900×420`, 30 fps, 110 frames / ~3.67s).
 */
export const HERO_WATER_RIPPLE_LOTTIE: Record<string, unknown> = {
  v: "5.12.2",
  fr: 30,
  ip: 0,
  op: 110,
  w: 900,
  h: 420,
  nm: "HeroWaterRipple",
  ddd: 0,
  assets: [],
  layers: [
    impactDimple,
    makeRippleLayer(2, "Ripple1", 0, 84, 820, "#2b7ec4", 4.0, 1.0, 92),
    makeRippleLayer(3, "Ripple2", 11, 86, 760, "#56a8e8", 3.4, 0.9, 80),
    makeRippleLayer(4, "Ripple3", 23, 84, 680, "#8fd3ff", 2.8, 0.8, 68),
    makeRippleLayer(5, "Ripple4", 36, 74, 560, "#56a8e8", 2.4, 0.7, 56),
  ],
};
