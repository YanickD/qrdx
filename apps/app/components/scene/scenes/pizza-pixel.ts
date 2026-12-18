import * as THREE from "three";
import {
  flatShape,
  type PixelMaterials,
  type PixelPalette,
  type PixelSubject,
  pixelPart,
  pixelScene,
  starPoints,
} from "./pixel-kit";

/**
 * Pixel pizza: a round pie seen from above, drawn with the code's own
 * modules. Every dark module is a tile in one warm family: the sauce in
 * the middle, the crust's ring at the family's baked end and standing
 * higher, the board round the pie deepest. The light modules are the
 * cheese. On top lie a few toppings, and a tomato sits in each finder eye
 * (see pixel-kit.ts).
 */

const palette = (
  family: PixelPalette["family"],
  eye: number,
  border: number,
  toppings: [number, number, number],
  tomato: number,
): PixelPalette => ({
  family,
  eye,
  border,
  things: {
    slice: toppings[0],
    leaf: toppings[1],
    olive: 0x22_1e_26,
    corn: toppings[2],
    tomato,
    stalk: 0x1e_5a_22,
  },
});

const PALETTES: Record<string, PixelPalette> = {
  tomato: palette(
    [0x3a_16_12, 0xb0_28_18, 0xa8_62_18],
    0x52_1a_14,
    0xdc_b8_a4,
    [0xd0_24_30, 0x2a_8a_3a, 0xff_d0_40],
    0xa8_1e_1e,
  ),
  pesto: palette(
    [0x2a_42_1a, 0x4a_72_1e, 0x8a_7a_1c],
    0x22_38_16,
    0xc4_cc_a0,
    [0xc8_2a_2a, 0x1e_6a_3a, 0xff_e0_8a],
    0x9a_22_1e,
  ),
  paprika: palette(
    [0x6a_2c_10, 0xb8_4a_0e, 0xb0_78_14],
    0x58_24_0c,
    0xdc_c0_9c,
    [0xc8_24_1e, 0x3a_7a_2a, 0xff_d8_5a],
    0xa0_2a_14,
  ),
  beet: palette(
    [0x4a_16_38, 0x8e_1c_4a, 0x9a_4a_2a],
    0x3e_12_30,
    0xd8_b4_c4,
    [0xc8_2a_5a, 0x2a_7a_4a, 0xff_c8_d0],
    0x90_1a_3a,
  ),
  truffle: palette(
    [0x36_22_18, 0x5e_3a_22, 0x8a_5e_2a],
    0x2c_1c_14,
    0xd0_c0_ac,
    [0x9a_2a_1e, 0x4a_6a_2a, 0xf4_e0_b0],
    0x8a_24_1a,
  ),
  charcoal: palette(
    [0x26_20_1e, 0x3c_34_30, 0x5a_48_3a],
    0x1e_1a_18,
    0xc4_c0_bc,
    [0xc8_24_24, 0x2a_8a_3a, 0xff_d0_40],
    0xa8_1e_1e,
  ),
};

const SLICE = new THREE.CylinderGeometry(0.4, 0.4, 0.07, 9);
const LEAF = flatShape(
  [
    [0, 0.44],
    [0.2, 0.14],
    [0.16, -0.2],
    [0, -0.42],
    [-0.16, -0.2],
    [-0.2, 0.14],
  ],
  0.03,
);
const OLIVE = new THREE.TorusGeometry(0.2, 0.09, 5, 9).rotateX(Math.PI / 2);
const CORN = new THREE.BoxGeometry(0.26, 0.14, 0.26);
const TOMATO = new THREE.IcosahedronGeometry(1.3, 1).scale(1, 0.82, 1);
const STALK = flatShape(starPoints(5, 0.62, 0.2), 0.08);
const STUB = new THREE.CylinderGeometry(0.08, 0.1, 0.34, 5);

function tomato(m: PixelMaterials): THREE.Object3D {
  const group = new THREE.Group();
  const stalk = m.stalk as THREE.Material;
  group.add(
    pixelPart(TOMATO, m.tomato as THREE.Material, [0, 1.04, 0]),
    pixelPart(STALK, stalk, [0, 2.06, 0]),
    pixelPart(STUB, stalk, [0, 2.26, 0]),
  );
  return group;
}

const turned =
  (geometry: THREE.BufferGeometry, slot: string, y: number) =>
  (m: PixelMaterials, rand: () => number) => {
    const mesh = pixelPart(geometry, m[slot] as THREE.Material, [0, y, 0]);
    mesh.rotation.y = rand() * Math.PI * 2;
    return mesh;
  };

export const pizzaSubject: PixelSubject = {
  id: "pizza-pixel",
  palettes: PALETTES,
  lift: 1,
  angled: { yaw: 45, pitch: 38, fov: 24, zoom: 1, targetY: 0 },
  motif: [
    [0, 0.34],
    [0.18, -0.24],
    [-0.18, -0.24],
  ],
  slots: {
    slice: "dark",
    leaf: "dark",
    olive: "dark",
    corn: "light",
    tomato: "base",
    stalk: "base",
  },
  plan: (size) => {
    const radius = (size / 2) * 0.72;
    const crust = Math.max(1.6, radius * 0.11);
    return ({ r, theta }) => {
      if (r > radius) return { h: 0.14, t: 0, v: 0.74 };
      if (r > radius - crust) {
        // The crust: a raised ring, baked darker in patches (the kit's drift)
        const f = (r - (radius - crust)) / crust;
        return {
          h: 1.05 + 0.25 * Math.sin(f * Math.PI),
          inside: false,
          t: 0.94,
          v: 0.9,
        };
      }
      // The pie, cut in eight: the cuts are a little lower and deeper
      const slice = Math.abs(Math.sin(4 * theta));
      const cut = slice * r < 0.5 && r > 1.2;
      return {
        h: cut ? 0.42 : 0.62,
        inside: true,
        t: 0.5,
        v: cut ? 0.7 : 0.94,
      };
    };
  },
  eyePiece: tomato,
  things: [
    {
      on: "dark",
      where: "inside",
      share: 1,
      make: turned(SLICE, "slice", 0.035),
    },
    {
      on: "dark",
      where: "inside",
      share: 0.6,
      make: turned(LEAF, "leaf", 0.02),
    },
    {
      on: "dark",
      where: "inside",
      share: 0.4,
      make: turned(OLIVE, "olive", 0.09),
    },
    {
      on: "light",
      where: "inside",
      share: 0.5,
      make: turned(CORN, "corn", 0.07),
    },
  ],
};

export const pizzaPixel = pixelScene(pizzaSubject);
