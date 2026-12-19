import * as THREE from "three";
import {
  discPoints,
  flatShape,
  type PixelInlay,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Carousel: a fairground carousel seen from above, drawn with the code's
 * own modules. Its round canopy is eight broad stripes, red and aqua by
 * turns, with a scalloped edge, a gold boss in the middle and bulbs round
 * the rim; four large painted horses show round it on the boards of the
 * platform, each with its saddle and its mane. At an angle the canopy is
 * a low cone held up on a mirrored drum and slim gold poles, the four
 * horses ride round the platform with their heads up, a pennant
 * flies from the top and a painted horse stands in each finder eye (see
 * pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    redDark: 0x94_18_14,
    redLight: 0xff_ae_a2,
    red: 0xd8_26_22,
    aquaDark: 0x0c_56_5c,
    aquaLight: 0xb2_f0_e6,
    aqua: 0x2e_c0_b4,
    goldDark: 0x7a_5a_06,
    goldLight: 0xff_e6_7a,
    boards: 0xf8_e0_b2,
    deck: 0xc8_92_3e,
    drum: 0xb8_dc_ee,
    pole: 0xe8_b4_1e,
    whiteDark: 0x54_4e_72,
    whiteLight: 0xff_ff_ff,
    white: 0xf8_f4_ec,
    pinkDark: 0xa8_1e_5e,
    pinkLight: 0xff_c2_dc,
    pink: 0xf5_8a_b4,
    blueDark: 0x1c_4a_8c,
    blueLight: 0xbc_e0_f8,
    blue: 0x6a_b8_f0,
    cloth0: 0x8e_1c_12,
    cloth1: 0x1c_3e_8c,
    cloth2: 0x1e_5e_2a,
    saddle: 0x6a_4a_06,
    mane: 0x4a_2a_14,
    eyePole: 0x6a_4e_06,
    pennant: 0xe8_b4_1e,
    bulb: 0xff_d2_3a,
    ember: 0xd8_6a_0a,
    spark: 0xff_d2_3a,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  plum: palette([0x4a_1e_5e, 0x7a_30_8e, 0x9a_4c_9e], 0x40_1a_52, 0xc8_bc_dc),
  ruby: palette([0x66_10_22, 0xa2_26_3a, 0xbc_48_52], 0x58_0e_1e, 0xe6_c0_c4),
  night: palette([0x16_20_52, 0x24_3a_7e, 0x32_56_92], 0x12_1a_46, 0xb4_c0_d8),
  meadow: palette([0x10_3e_2e, 0x16_62_42, 0x2e_82_4a], 0x0e_36_28, 0xb0_cc_bc),
  lagoon: palette([0x10_3a_4a, 0x12_62_6e, 0x1a_80_72], 0x0e_32_40, 0xa8_cc_cc),
  toffee: palette([0x5a_26_0a, 0x9a_4a_0e, 0xb2_72_18], 0x50_20_08, 0xe0_c8_a8),
};

const BULB = new THREE.OctahedronGeometry(0.26, 0);
const SPARK = flatShape(starPoints(4, 0.3, 0.12), 0.08);

const EYE_POLE = new THREE.CylinderGeometry(0.07, 0.07, 3.7, 6);
const EYE_LEG = new THREE.BoxGeometry(0.16, 0.9, 0.16);
const EYE_BODY = new THREE.BoxGeometry(1.7, 0.6, 0.62);
const EYE_CLOTH = new THREE.BoxGeometry(1.76, 0.1, 0.68);
const EYE_SADDLE = new THREE.BoxGeometry(0.5, 0.14, 0.72);
const EYE_NECK = new THREE.BoxGeometry(0.4, 0.8, 0.4);
const EYE_HEAD = new THREE.BoxGeometry(0.75, 0.36, 0.36);
const EYE_MANE = new THREE.BoxGeometry(0.95, 0.1, 0.44);
const EYE_TAIL = new THREE.BoxGeometry(0.16, 0.62, 0.16);
const EYE_STAND = new THREE.CylinderGeometry(1.4, 1.4, 0.16, 12);

/**
 * A painted horse on its pole, filling the eye's middle. Its back is
 * covered by a deep saddle cloth and its head by its mane, so it is deep
 * in tone from above and white at an angle.
 */
function eyeHorse(m: PixelMaterials, index: number): THREE.Object3D {
  const horse = new THREE.Group();
  const white = m.white as THREE.Material;
  const mane = m.mane as THREE.Material;
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.2, 0.2]) {
      horse.add(pixelPart(EYE_LEG, white, [x, 0.75, z]));
    }
  }
  horse.add(
    pixelPart(EYE_BODY, white, [0, 1.5, 0]),
    pixelPart(
      EYE_CLOTH,
      m[`cloth${index % 3}`] as THREE.Material,
      [0, 1.85, 0],
    ),
    pixelPart(EYE_SADDLE, m.saddle as THREE.Material, [-0.1, 1.95, 0]),
    pixelPart(EYE_NECK, white, [0.7, 2.15, 0]),
    pixelPart(EYE_HEAD, white, [1, 2.6, 0]),
    pixelPart(EYE_MANE, mane, [0.94, 2.83, 0]),
    pixelPart(EYE_TAIL, mane, [-0.92, 1.5, 0]),
  );
  horse.position.x = -0.2;
  const group = new THREE.Group();
  group.add(
    pixelPart(
      EYE_STAND,
      m[`cloth${index % 3}`] as THREE.Material,
      [0, 0.08, 0],
    ),
    horse,
    pixelPart(EYE_POLE, m.eyePole as THREE.Material, [0, 1.85, 0]),
  );
  group.rotation.y = Math.PI / 4;
  return group;
}

const PENNANT = (() => {
  const points: [number, number][] = [
    [-0.03, -0.46],
    [0.03, -0.46],
    [0.03, 0.12],
    [0.4, 0.26],
    [0.03, 0.4],
    [0.03, 0.46],
    [-0.03, 0.46],
  ];
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of points.entries()) {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: false,
  }).translate(-0.15, 0, -0.03);
})();

const single =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

const STRIPES = 8;
const HORSES = ["white", "pink", "blue"] as const;

/** The carousel for a code's size (x right, z towards you). */
function layout(size: number) {
  const half = size / 2;
  const u = size / 29;
  const k = u ** 0.9;
  const canopy = half * 0.47;
  const platform = half * 0.69;
  const key = (x: number, z: number) => `${Math.round(x)},${Math.round(z)}`;
  // Slim poles under the canopy's edge, one to a stripe
  const poles = new Set<string>();
  for (let i = 0; i < STRIPES; i++) {
    const a = ((i + 0.5) / STRIPES) * Math.PI * 2;
    poles.add(key(Math.cos(a) * (canopy - 0.9), Math.sin(a) * (canopy - 0.9)));
  }
  // The horses, round the platform outside the canopy
  // Four of them, each a few modules long, nose to tail round the ring
  const ring = Math.round((canopy + platform) / 2 + 0.6);
  const long = Math.max(1, Math.round(1.2 * u));
  const wide = Math.max(0, Math.round(0.5 * u - 0.3));
  const horses = Array.from({ length: 4 }, (_, i): [number, number, number] => {
    const a = (i / 4) * Math.PI * 2;
    return [Math.round(Math.cos(a) * ring), Math.round(Math.sin(a) * ring), a];
  });
  /** Where a module sits on a horse: along it (head first) and across it. */
  const onHorse = (dx: number, dz: number) => {
    for (const [i, [hx, hz, a]] of horses.entries()) {
      const tx = Math.round(-Math.sin(a));
      const tz = Math.round(Math.cos(a));
      const along = (dx - hx) * tx + (dz - hz) * tz;
      const across = (dx - hx) * tz - (dz - hz) * tx;
      // Two modules across at the least, the second towards the canopy
      if (Math.abs(along) <= long && across <= wide && across >= -wide - 1) {
        return { i, along, across };
      }
    }
    return;
  };
  return {
    half,
    u,
    k,
    canopy,
    platform,
    poles,
    key,
    horses,
    onHorse,
    long,
    wide,
    rim: 5.6 * k,
    apex: 8.8 * k,
    floor: 0.7 * k,
  };
}

export const carouselSubject: PixelSubject = {
  id: "carousel",
  palettes: PALETTES,
  lift: 1,
  side: 0.8,
  motif: starPoints(4, 0.3, 0.12),
  slots: {
    redDark: "bright",
    redLight: "pale",
    red: "free",
    aquaDark: "bright",
    aquaLight: "pale",
    aqua: "free",
    goldDark: "bright",
    goldLight: "pale",
    boards: "pale",
    deck: "free",
    drum: "free",
    pole: "free",
    whiteDark: "bright",
    whiteLight: "pale",
    white: "free",
    pinkDark: "bright",
    pinkLight: "pale",
    pink: "free",
    blueDark: "bright",
    blueLight: "pale",
    blue: "free",
    cloth0: "base",
    cloth1: "base",
    cloth2: "base",
    saddle: "base",
    mane: "base",
    eyePole: "base",
    pennant: "light",
    bulb: "light",
    ember: "dark",
    spark: "light",
  },
  plan: (size) => {
    const l = layout(size);
    return ({ dx, dz, r, theta }) => {
      if (r <= l.canopy) {
        // The canopy: a low cone, clear of the platform on its drum and poles
        const h = l.apex - (l.apex - l.rim) * (r / l.canopy);
        const stripe =
          Math.floor(((theta + Math.PI * 2) / (Math.PI * 2)) * STRIPES) % 2;
        const drum = r < Math.max(1.2, 1.6 * l.u);
        return {
          h,
          from: h - 0.9,
          inside: true,
          peak: 0.03,
          stem: drum
            ? { slot: "drum", w: 1 }
            : l.poles.has(l.key(dx, dz))
              ? { slot: "pole", w: 0.16 }
              : undefined,
          t: 0.4,
          v: stripe === 0 ? 0.75 : 0.95,
          wall: stripe === 0 ? "red" : "aqua",
          zone: r > l.canopy - 1.3 ? "rim" : "canopy",
        };
      }
      const horse = l.onHorse(dx, dz);
      if (horse) {
        // A horse: a painted body riding its pole, its neck and head
        // standing over the front and its rump a little lower
        const head = horse.along >= l.long;
        const rump = horse.along <= -l.long;
        return {
          h: (head ? 4.3 : rump ? 2.6 : 2.9) * l.k,
          from: (head ? 1.9 : 1.3) * l.k,
          inside: true,
          peak: 0.12,
          stem:
            horse.along === 0 && horse.across === -l.wide - 1
              ? { slot: "pole", w: 0.16 }
              : undefined,
          t: 0.5,
          wall: HORSES[horse.i % HORSES.length] as string,
          zone: "horse",
        };
      }
      if (r <= l.platform) {
        return {
          h: l.floor,
          inside: true,
          peak: 0.06,
          t: 0.6,
          v: 0.85,
          wall: "deck",
          zone: "platform",
        };
      }
      return { h: 0.16, t: 0.1, v: 0.6, zone: "ground" };
    };
  },
  inlays: (size) => {
    const l = layout(size);
    const reach = l.canopy + 0.45;
    const stripes = Array.from({ length: STRIPES }, (_, i): PixelInlay => {
      const outline: [number, number][] = [[0, 0]];
      for (let j = 0; j <= 6; j++) {
        const a = ((i + j / 6) / STRIPES) * Math.PI * 2;
        const out = reach * (0.93 + 0.07 * Math.sin((Math.PI * j) / 6));
        // The plan's angle runs towards you; an outline's y runs away
        outline.push([Math.cos(a) * out, -Math.sin(a) * out]);
      }
      return {
        at: [0, 0],
        dark: i % 2 === 0 ? "redDark" : "aquaDark",
        light: i % 2 === 0 ? "redLight" : "aquaLight",
        outline,
      };
    });
    return [
      // The platform's boards and its gold edge
      { at: [0, 0], light: "boards", outline: discPoints(l.platform, 48) },
      {
        at: [0, 0],
        dark: "goldDark",
        light: "goldLight",
        outline: discPoints(l.platform + 0.2, 48),
        hole: discPoints(l.platform - 0.3, 48),
      },
      // The horses, seen from above: a long body, a saddle and a mane
      ...l.horses.flatMap(([x, z, a], i): PixelInlay[] => {
        const name = HORSES[i % HORSES.length] as string;
        const long = l.long + 0.62;
        const wide = l.wide + 0.92;
        // Along the horse (head first) and across it, to the plan's x and z
        const turn = (along: number, across: number): [number, number] => {
          // The horse's middle line is half a module towards the canopy
          const px = -Math.sin(a) * along + Math.cos(a) * (across - 0.5);
          const pz = Math.cos(a) * along + Math.sin(a) * (across - 0.5);
          // An outline's y runs away from you
          return [px, -pz];
        };
        const body: [number, number][] = [];
        for (let j = 0; j < 20; j++) {
          const t = (j / 20) * Math.PI * 2;
          // A capsule: round at the rump, narrower at the head
          const along = Math.cos(t) * long;
          const taper = along > 0 ? 1 - 0.3 * (along / long) : 1;
          body.push(turn(along, Math.sin(t) * wide * taper));
        }
        return [
          {
            at: [x, z],
            dark: `${name}Dark`,
            light: `${name}Light`,
            outline: body,
          },
          {
            at: [x, z],
            dark: "saddle",
            light: "goldLight",
            outline: [
              turn(-0.36, -wide),
              turn(0.36, -wide),
              turn(0.36, wide),
              turn(-0.36, wide),
            ],
          },
          {
            at: [x, z],
            dark: "mane",
            light: "goldLight",
            outline: [
              turn(l.long - 0.45, -0.2),
              turn(l.long + 0.3, -0.2),
              turn(l.long + 0.3, 0.2),
              turn(l.long - 0.45, 0.2),
            ],
          },
        ];
      }),
      ...stripes,
      {
        at: [0, 0],
        dark: "goldDark",
        light: "goldLight",
        outline: discPoints(l.canopy * 0.56, 40),
        hole: discPoints(l.canopy * 0.56 - Math.max(0.3, 0.3 * l.u), 40),
      },
      {
        at: [0, 0],
        dark: "goldDark",
        light: "goldLight",
        outline: starPoints(STRIPES, l.canopy * 0.24, l.canopy * 0.16),
      },
    ];
  },
  eyePiece: eyeHorse,
  topper: {
    slot: "pennant",
    size: (codeSize) => 4.2 * (codeSize / 29),
    make: (m) => pixelPart(PENNANT, m.pennant as THREE.Material),
  },
  things: [
    {
      on: "light",
      where: "inside",
      zone: "rim",
      share: 1,
      make: single(BULB, "bulb", 0.26),
    },
    {
      on: "dark",
      where: "inside",
      zone: "rim",
      share: 1,
      make: single(BULB, "ember", 0.26),
    },
    {
      on: "light",
      where: "outside",
      zone: "ground",
      share: 0.12,
      make: single(SPARK, "spark", 0.03),
    },
  ],
};

export const carousel = pixelScene(carouselSubject);
