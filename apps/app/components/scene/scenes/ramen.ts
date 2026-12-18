import * as THREE from "three";
import {
  discPoints,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  rectPoints,
} from "./pixel-kit";

/**
 * Ramen: a big bowl seen from above, drawn with the code's own modules.
 * Every dark module is a tile in one family (the browns of soy broth by
 * default); the light modules inside the bowl are its broth, with loops of
 * noodles through it, and the bowl's rim is an unbroken ring. Halves of
 * soft egg, slices of pork and rounds of fish cake lie over blocks of
 * modules, with spring onion and mushrooms between; sheets of seaweed
 * stand at the rim, a pair of chopsticks rests across it, and a small tea
 * cup stands in each finder eye. At an angle the bowl stands with its
 * toppings above the broth (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  bowl: [number, number, number],
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    broth: 0xff_ee_c4,
    noodle: 0xff_d4_6e,
    bowlDark: bowl[0],
    bowlLight: bowl[1],
    bowlWall: bowl[2],
    noriDark: 0x12_2a_1c,
    noriLight: 0xcc_dc_c4,
    noriWall: 0x16_32_20,
    stickDark: 0x6a_2e_10,
    stickLight: 0xf0_d2_a4,
    eggWhite: 0xff_fd_f4,
    yolk: 0xff_b8_2a,
    pork: 0xa8_56_3a,
    porkRim: 0x7a_32_1e,
    cake: 0xff_fb_f6,
    swirl: 0xff_9a_b4,
    onion: 0x4a_a8_3a,
    onionPale: 0x6a_c8_5a,
    cap: 0xe0_c8_a4,
    cup: 0x2a_4a_6a,
    cupRim: 0x1e_36_52,
    tea: 0x3a_5a_1e,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  shoyu: palette(
    [0x34_1c_0e, 0x7e_44_14, 0xa8_76_22],
    0x32_1a_0c,
    0xd8_c4_a4,
    [0x1e_3a_6a, 0xdc_e6_f6, 0x2a_4e_8a],
  ),
  miso: palette(
    [0x48_2c_0a, 0x8e_5e_0e, 0xae_8c_1c],
    0x42_26_08,
    0xd8_cc_9c,
    [0x7a_22_18, 0xf6_dc_d4, 0x9a_2e_20],
  ),
  spicy: palette(
    [0x46_10_0e, 0xa6_20_16, 0xb2_4e_1a],
    0x4a_12_0e,
    0xdc_b6_a6,
    [0x24_20_20, 0xe4_e0_dc, 0x34_2e_2c],
  ),
  matcha: palette(
    [0x1e_3c_1c, 0x38_66_22, 0x76_84_20],
    0x1a_34_18,
    0xc0_cc_a6,
    [0x5a_3a_1a, 0xf0_e2_cc, 0x7a_52_2a],
  ),
  beni: palette(
    [0x46_12_30, 0x8a_1e_48, 0xa0_44_32],
    0x3c_10_2a,
    0xda_b6_c6,
    [0x1e_3a_6a, 0xdc_e6_f6, 0x2a_4e_8a],
  ),
  kuro: palette(
    [0x22_1e_1e, 0x3a_32_30, 0x5a_48_3c],
    0x1c_18_18,
    0xc4_c0_bc,
    [0x8a_22_1a, 0xf6_dc_d4, 0xa8_2c_20],
  ),
};

const EGG = new THREE.CylinderGeometry(0.9, 0.84, 0.34, 14).scale(1, 1, 0.8);
const YOLK = new THREE.SphereGeometry(
  0.44,
  10,
  4,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
);
const PORK = new THREE.CylinderGeometry(0.92, 0.88, 0.28, 14);
const PORK_EYE = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 10);
const CAKE = new THREE.CylinderGeometry(0.9, 0.9, 0.24, 12);
const SWIRL = new THREE.TorusGeometry(0.42, 0.1, 4, 12, Math.PI * 1.6).rotateX(
  Math.PI / 2,
);
const SWIRL_DOT = new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6);
const ONION = new THREE.TorusGeometry(0.28, 0.12, 5, 10).rotateX(Math.PI / 2);
const STALK = new THREE.CylinderGeometry(0.1, 0.12, 0.3, 5);
const CAP = new THREE.SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const CUP = new THREE.CylinderGeometry(1.34, 1, 1.9, 12);
const CUP_RIM = new THREE.TorusGeometry(1.3, 0.13, 5, 14).rotateX(Math.PI / 2);
const TEA = new THREE.CylinderGeometry(1.18, 1.18, 0.1, 12);

/** A tea cup filling the eye's middle. */
function teaCup(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(CUP, m.cup as THREE.Material, [0, 0.95, 0]),
    pixelPart(CUP_RIM, m.cupRim as THREE.Material, [0, 1.9, 0]),
    pixelPart(TEA, m.tea as THREE.Material, [0, 1.86, 0]),
  );
  return group;
}

/** Half a soft egg, cut side up, over four light modules. */
function egg(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(EGG, m.eggWhite as THREE.Material, [0, 0.17, 0]),
    pixelPart(YOLK, m.yolk as THREE.Material, [0, 0.32, 0]),
  );
  group.rotation.y = rand() * Math.PI;
  return group;
}

/** A slice of pork over four dark modules. */
function pork(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(PORK, m.porkRim as THREE.Material, [0, 0.14, 0]),
    pixelPart(PORK_EYE, m.pork as THREE.Material, [0, 0.3, 0]),
  );
  return group;
}

/** A round of fish cake with its pink swirl, over four light modules. */
function fishCake(m: PixelMaterials, rand: () => number): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(CAKE, m.cake as THREE.Material, [0, 0.12, 0]),
    pixelPart(SWIRL, m.swirl as THREE.Material, [0, 0.24, 0]),
    pixelPart(SWIRL_DOT, m.swirl as THREE.Material, [0, 0.26, 0]),
  );
  group.rotation.y = rand() * Math.PI * 2;
  return group;
}

/** A mushroom standing in one module. */
function mushroom(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    pixelPart(STALK, m.cap as THREE.Material, [0, 0.15, 0]),
    pixelPart(CAP, m.cap as THREE.Material, [0, 0.28, 0]),
  );
  return group;
}

const ring = (slot: string) => (m: PixelMaterials) =>
  pixelPart(ONION, m[slot] as THREE.Material, [0, 0.14, 0]);

/** The bowl, its seaweed and its chopsticks for a code's size. */
function layout(size: number) {
  const half = size / 2;
  const reach = half * 0.7;
  const rim = Math.max(1.6, size * 0.06);
  return {
    reach,
    rim,
    inner: reach - rim,
    k: (size / 29) ** 0.8,
    // Two sheets of seaweed at the far rim
    nori: [-0.3, 0.3].map((f) => ({
      x: half * f,
      z: -(reach - rim) * 0.72,
      w: half * 0.2,
      d: Math.max(1, half * 0.09),
    })),
  };
}

export const ramenSubject: PixelSubject = {
  id: "ramen",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 36, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [-0.26, 0.1],
    [0.26, 0.1],
    [0.16, -0.14],
    [-0.16, -0.14],
  ],
  slots: {
    broth: "pale",
    noodle: "pale",
    bowlDark: "bright",
    bowlLight: "pale",
    bowlWall: "free",
    noriDark: "base",
    noriLight: "pale",
    noriWall: "free",
    stickDark: "base",
    stickLight: "pale",
    eggWhite: "pale",
    yolk: "pale",
    pork: "bright",
    porkRim: "base",
    cake: "pale",
    swirl: "pale",
    onion: "dark",
    onionPale: "light",
    cap: "light",
    cup: "base",
    cupRim: "base",
    tea: "base",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, x, y }) => {
      // The table round the bowl, deepest
      if (r > l.reach) return { h: 0.14, t: 0, v: 0.58 };
      if (r > l.inner) {
        // The bowl's rim, flaring up
        const f = (r - l.inner) / l.rim;
        return {
          h: (2.6 + 0.9 * f) * l.k,
          inside: true,
          peak: 0.12,
          t: 0.25,
          v: 0.7,
          wall: "bowlWall",
          zone: "rim",
        };
      }
      for (const sheet of l.nori) {
        if (
          Math.abs(dx - sheet.x) <= sheet.w / 2 &&
          Math.abs(dz - sheet.z) <= sheet.d / 2
        ) {
          // A sheet of seaweed standing in the broth
          return {
            h: 5.2 * l.k,
            inside: true,
            peak: 0.04,
            t: 0.1,
            v: 0.5,
            wall: "noriWall",
            zone: "nori",
          };
        }
      }
      // The broth: noodles in loops under it
      const loop = 0.5 + 0.5 * Math.sin(r * 2.1 + Math.sin(x * 0.9 + y * 0.7));
      return {
        h: (2.1 + 0.25 * loop) * l.k,
        inside: true,
        peak: 0.16,
        t: 0.5 + 0.5 * loop,
        v: 0.76 + 0.24 * loop,
        wall: "bowlWall",
        zone: "broth",
      };
    };
  },
  inlays: (size, rand) => {
    const l = layout(size);
    const thread = Math.max(0.34, l.inner * 0.045);
    // Loops of noodles through the broth
    const loops: PixelInlay[] = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + rand();
      const r = l.inner * (0.26 + 0.14 * rand());
      const out = (l.inner - r) * (0.35 + 0.5 * rand());
      return {
        at: [Math.cos(a) * out, Math.sin(a) * out],
        light: "noodle",
        outline: discPoints(r, 20),
        hole: discPoints(r - thread, 20),
      };
    });
    const turn = 0.5;
    const stick = (offset: number): PixelInlay => ({
      at: [l.reach * 0.62 + offset, l.reach * 0.3 + offset],
      dark: "stickDark",
      light: "stickLight",
      outline: rectPoints(l.reach * 1.1, Math.max(0.42, l.reach * 0.035)).map(
        ([px, py]) =>
          [
            px * Math.cos(turn) - py * Math.sin(turn),
            px * Math.sin(turn) + py * Math.cos(turn),
          ] as const,
      ),
      height: () => 3.9 * l.k,
    });
    return [
      // The broth, where the modules are light
      { at: [0, 0], light: "broth", outline: discPoints(l.inner, 40) },
      ...loops,
      // The sheets of seaweed
      ...l.nori.map(
        (sheet): PixelInlay => ({
          at: [sheet.x, sheet.z],
          dark: "noriDark",
          light: "noriLight",
          outline: rectPoints(sheet.w, sheet.d),
        }),
      ),
      // The rim: an unbroken ring
      {
        at: [0, 0],
        dark: "bowlDark",
        light: "bowlLight",
        outline: discPoints(l.reach, 44),
        hole: discPoints(l.inner, 44),
      },
      // A pair of chopsticks resting across the rim
      stick(0),
      stick(Math.max(0.9, l.reach * 0.09)),
    ];
  },
  eyePiece: teaCup,
  things: [
    {
      on: "light",
      where: "inside",
      zone: "broth",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.1),
      make: egg,
    },
    {
      on: "light",
      where: "inside",
      zone: "broth",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.1),
      make: fishCake,
    },
    {
      on: "dark",
      where: "inside",
      zone: "broth",
      share: 0,
      span: 2,
      count: (size) => Math.round(size * 0.2),
      make: pork,
    },
    {
      on: "dark",
      where: "inside",
      zone: "broth",
      share: 1,
      make: ring("onion"),
    },
    {
      on: "light",
      where: "inside",
      zone: "broth",
      share: 0.7,
      make: ring("onionPale"),
    },
    {
      on: "light",
      where: "inside",
      zone: "broth",
      share: 0.4,
      make: mushroom,
    },
    { on: "dark", where: "outside", share: 0.25, make: ring("onion") },
  ],
};

export const ramen = pixelScene(ramenSubject);
