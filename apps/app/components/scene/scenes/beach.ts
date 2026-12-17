import * as THREE from "three";
import {
  alongBand,
  atCorners,
  atEyes,
  bandRails,
  CURL,
  paintStripes,
  slicePicture,
  strewToFill,
} from "./food-kit";
import {
  barkTexture,
  createGarden,
  frondPicture,
  gardenFloor,
  gardenScene,
  paintShade,
  shellPicture,
  starfishPicture,
} from "./garden-kit";
import {
  atlasTexture,
  createPieceKit,
  domeShape,
  glossy,
  type KitPalette,
  reliefShape,
  standard,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Summer beach: a tall coconut palm leaning over a striped parasol with a
 * towel and a bucket under it, a sandcastle, a surfboard stuck in the sand
 * and a beach ball. At each finder eye a small tower of sand in a square of
 * shells.
 *
 * At an angle the palm is free of the code. Every frond, starfish, shell
 * and sand dollar has a second pose flat inside one dark module and flies
 * there as the scene turns to face you (piece-kit.ts).
 */

interface BeachPalette extends KitPalette {
  /** The surfboard and the ball */
  board: number;
  /** The parasol's coloured panels */
  brolly: number;
  /** The sand's tint (light) */
  floor: number;
  trim: number;
}

// darks: frond, a second frond, starfish, shell, sand dollar
const PALETTES: Record<string, BeachPalette> = {
  mixed: {
    darks: [0x1c_48_26, 0x2c_52_14, 0x8a_2a_1c, 0x5a_2c_14, 0x10_3a_50],
    pales: [0xff_f0_c8, 0xd0_ee_e8, 0xff_e0_d0],
    lights: [0xf6_d8_8a, 0xa8_e0_d6, 0xf8_c0_a8, 0xb8_d8_f0],
    floor: 0xfe_fa_ee,
    brolly: 0xe8_3a_2a,
    board: 0x2a_a8_b8,
    trim: 0x10_3a_50,
  },
  lagoon: {
    darks: [0x0e_4a_4a, 0x12_44_3a, 0x10_3a_50, 0x1a_30_5a, 0x1c_48_26],
    pales: [0xc8_f0_ea, 0xd0_e8_f8, 0xff_ff_f0],
    lights: [0xa8_e0_d6, 0xb8_d8_f0, 0xc0_ea_c8, 0xf6_e8_a8],
    floor: 0xf6_fb_f8,
    brolly: 0x1e_9a_b0,
    board: 0xf2_c1_2e,
    trim: 0x0e_4a_4a,
  },
  coral: {
    darks: [0x8a_2a_1c, 0x8a_1e_10, 0x80_14_4a, 0x7a_2a_1c, 0x1c_48_26],
    pales: [0xff_d8_c8, 0xff_e8_dc, 0xff_f0_c8],
    lights: [0xf8_b8_a0, 0xf8_c8_b8, 0xf6_d8_8a, 0xf8_b4_d0],
    floor: 0xfe_f8_f2,
    brolly: 0xf0_6a_4a,
    board: 0xf0_6a_8a,
    trim: 0x8a_2a_1c,
  },
  sunset: {
    darks: [0x8a_32_08, 0x4a_1a_5e, 0x8a_1e_10, 0x6b_4a_00, 0x5a_14_4a],
    pales: [0xff_e0_b8, 0xf0_d8_f4, 0xff_f0_c8],
    lights: [0xf6_c8_4e, 0xe8_c0_f0, 0xf8_b8_98, 0xf6_d8_8a],
    floor: 0xfe_f8_ee,
    brolly: 0xf0_8a_1e,
    board: 0x8a_3a_b8,
    trim: 0x8a_32_08,
  },
  palm: {
    darks: [0x1c_48_26, 0x2c_52_14, 0x3c_4e_10, 0x12_44_3a, 0x4a_4a_0c],
    pales: [0xd8_f0_c8, 0xf0_f0_c0, 0xff_ff_f0],
    lights: [0xc4_e6_a8, 0xdc_ea_98, 0xf6_d8_8a, 0xc0_ea_c8],
    floor: 0xfa_fb_ee,
    brolly: 0x3a_a8_4a,
    board: 0xf2_e2_c0,
    trim: 0x1c_48_26,
  },
  noir: {
    darks: [0x1e_22_22, 0x1a_1c_1e, 0x2a_24_20, 0x18_1a_1a, 0x24_2a_2e],
    pales: [0xf0_ea_dc, 0xff_ff_ff, 0xe6_ea_ea],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xd8_de_e2, 0xe6_c8_70],
    floor: 0xfa_f8_f2,
    brolly: 0x2a_2a_2c,
    board: 0xf2_c1_4e,
    trim: 0x1e_22_22,
  },
};

const FROND = 0;
const STAR = 1;
const SHELL = 2;
const DOLLAR = 3;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [0.06, 15.2, 3.2],
  [-0.68, 13.8, 2.4],
  [0.74, 14.4, 2.6],
] as const;
/** The palm's foot and its crown (the view's frame, in u). */
const FOOT = [3.4, -2.4] as const;
const CROWN = [-1.6, 19.4, -1.6] as const;
/** Where the parasol stands. */
const SHADE = [-6.4, 2.6] as const;
const UNDER_SHADE = [
  Math.atan2(-SHADE[0], SHADE[1]),
  Math.hypot(SHADE[0], SHADE[1]),
  3.4,
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  waves: { ground: "#1f7f9e", line: "#f4fbfd" },
  towel: { ground: "#f2643a", line: "#fff6ea" },
  rope: { ground: "#1c3056", line: "#e8d2a0" },
};

/** Pale sand with ripples the tide left, the palm's and the parasol's shade at the middle, and the frame's band. */
function floorTexture(size: number, frameId: string) {
  const art =
    FRAME_ART[frameId] ?? (FRAME_ART.waves as { ground: string; line: string });
  return gardenFloor(size, {
    base: "#fffdf7",
    edge: art.ground,
    every: 2,
    wash(context, px) {
      // Ripples across the sand
      context.strokeStyle = "rgba(214,170,100,0.14)";
      context.lineWidth = 2.5;
      for (let y = -20; y < px + 40; y += 26) {
        context.beginPath();
        for (let x = 0; x <= px; x += 12) {
          context.lineTo(x, y + Math.sin(x / 38 + y * 0.07) * 7 + x * 0.05);
        }
        context.stroke();
      }
    },
    motif(context, unit, row, col) {
      if ((row * 3 + col * 5) % 4) return;
      context.fillStyle = "rgba(210,150,90,0.16)";
      for (let k = 0; k < 5; k++) {
        const a = k * 1.2566 + row;
        context.beginPath();
        context.arc(
          Math.cos(a) * unit * 0.24,
          Math.sin(a) * unit * 0.24,
          unit * 0.07,
          0,
          7,
        );
        context.fill();
      }
    },
    middle(context) {
      paintShade(
        context,
        SHADE[0],
        SHADE[1],
        6.4,
        5.2,
        "rgba(120,150,190,0.2)",
      );
      paintShade(context, FOOT[0], FOOT[1], 4, 3.2, "rgba(190,150,90,0.2)");
    },
    band(context, length, width, unit) {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "towel") {
        // A beach towel: broad stripes across it, a pale hem each side
        paintStripes(
          context,
          length,
          width,
          ["#f2643a", "#fff6ea", "#22a0a8", "#fff6ea", "#f2b82e", "#fff6ea"],
          unit * 0.5,
        );
        context.fillStyle = "#c8421e";
        context.fillRect(0, 0, length, width * 0.1);
        context.fillRect(0, width * 0.9, length, width * 0.1);
      } else if (frameId === "rope") {
        // A rope laid along navy: pale strands twisting
        context.strokeStyle = art.line;
        context.lineCap = "round";
        context.lineWidth = width * 0.16;
        for (let x = -width; x < length + width; x += width * 0.3) {
          context.beginPath();
          context.moveTo(x, width * 0.66);
          context.lineTo(x + width * 0.26, width * 0.34);
          context.stroke();
        }
        context.fillStyle = "#b89a5a";
        context.fillRect(0, width * 0.28, length, 2.5);
        context.fillRect(0, width * 0.72 - 2.5, length, 2.5);
      } else {
        // Waves: white crests curling along deep water
        const sea = context.createLinearGradient(0, 0, 0, width);
        sea.addColorStop(0, "#15668a");
        sea.addColorStop(1, "#2ea0b4");
        context.fillStyle = sea;
        context.fillRect(0, 0, length, width);
        context.strokeStyle = art.line;
        context.lineCap = "round";
        for (const [y, thick, phase] of [
          [0.3, 4, 0],
          [0.68, 3, 0.9],
        ] as const) {
          context.lineWidth = thick;
          context.beginPath();
          for (let x = 0; x <= length; x += 4) {
            context.lineTo(
              x,
              width * y + Math.sin(x / (unit * 0.42) + phase) * width * 0.1,
            );
          }
          context.stroke();
        }
        context.fillStyle = art.line;
        context.fillRect(0, width - 4, length, 4);
      }
    },
  });
}

function build(context: Parameters<SceneDefinition["build"]>[0]) {
  const { choice } = context;
  const frameId = choice?.frame ?? "waves";
  const floor = standard(0xff_ff_ff, {
    map: floorTexture(context.size, frameId),
    roughness: 0.95,
  });
  const kit = createPieceKit<BeachPalette>(context, {
    id: "beach",
    atlas: atlasTexture([
      frondPicture,
      starfishPicture,
      shellPicture,
      slicePicture({ spokes: 5, rim: 150, face: 220 }),
    ]),
    pictures: 4,
    shapes: [domeShape(0.24, 5), reliefShape(CURL, 3)],
    lift: 4,
    facedLift: 1.35,
    calm: 0.3,
    tips: 0.3,
    roughness: 0.6,
    floor,
    warmth: { day: 0.8, golden: 0.6, night: 0.5 },
  });
  const { part, rand, u } = kit;
  const garden = createGarden(kit);
  const { bough, box, frame, v } = garden;

  // ---- Materials
  const bark = standard(0xff_ff_ff, {
    map: barkTexture(rand, "#8a6e52", "#4a3626", "#b89a78"),
    roughness: 0.9,
  });
  const husk = standard(0x5a_3c_22, { roughness: 0.8 });
  const sand = standard(0xf0_d8_a0, { roughness: 1 });
  const brolly = standard(0xe8_3a_2a, {
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const canvas = standard(0xff_fa_f0, {
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const pole = standard(0xf0_ee_ea, { roughness: 0.4, metalness: 0.3 });
  const board = glossy(0x2a_a8_b8, { roughness: 0.25 });
  const cream = glossy(0xff_f8_ea, { roughness: 0.3 });
  const pail = glossy(0xf2_c1_2e, { roughness: 0.35 });
  const red = standard(0xd8_2a_2a, { roughness: 0.6, side: THREE.DoubleSide });
  const dark = standard(0x4a_3a_2a, { roughness: 0.8 });
  const rope = standard(0xd8_c0_8a, { roughness: 0.8 });
  const side = standard(0xf2_ea_d8, { roughness: 0.95 });
  const trim = standard(0x10_3a_50, { roughness: 0.6 });

  // ---- The palm: a ringed trunk leaning over, a crown of long fronds, coconuts under it
  const [cx, cy, cz] = CROWN;
  const spine = [
    v(FOOT[0], 0, FOOT[1]),
    v(FOOT[0] - 0.2, 3.6, FOOT[1] + 0.1),
    v(FOOT[0] - 1, 7.6, FOOT[1] + 0.3),
    v(FOOT[0] - 2.2, 11.6, FOOT[1] + 0.5),
    v(FOOT[0] - 3.6, 15.6, FOOT[1] + 0.7),
    v(cx, cy, cz),
  ];
  bough(bark, spine, 1.15, 0.62);
  for (let k = 1; k < 26; k++) {
    // Rings where old fronds fell
    const t = k / 26;
    const at = spine[Math.floor(t * 5)] as THREE.Vector3;
    const to = spine[Math.floor(t * 5) + 1] as THREE.Vector3;
    const p = at.clone().lerp(to, (t * 5) % 1);
    const ring = part(
      frame,
      new THREE.TorusGeometry(1.18 - 0.52 * t, 0.07, 5, 16),
      husk,
      p.x,
      p.y,
      p.z,
    );
    ring.rotation.set(Math.PI / 2, 0.22 * (t > 0.2 ? 1 : 0), 0);
  }
  part(
    frame,
    new THREE.SphereGeometry(1.5, 14, 8),
    sand,
    FOOT[0],
    0,
    FOOT[1],
  ).scale.y = 0.3;
  for (const [dx, dy, dz] of [
    [0.7, -0.9, 0.6],
    [-0.6, -1, 0.7],
    [0.1, -1.2, -0.5],
    [0.9, -1.1, -0.3],
  ] as const) {
    part(
      frame,
      new THREE.SphereGeometry(0.72, 12, 10),
      husk,
      cx + dx,
      cy + dy,
      cz + dz,
    );
  }
  const FRONDS = 11;
  const perFrond = Math.max(6, Math.round(garden.wanted(0.5, 120) / FRONDS));
  for (let j = 0; j < FRONDS; j++) {
    const a = (j / FRONDS) * Math.PI * 2 + 0.3;
    const long = 9 + (j % 3) * 0.8;
    const rise = j % 2 ? 2.6 : 1.2;
    const ax = Math.cos(a);
    const az = Math.sin(a) * 0.86;
    let last = v(cx, cy, cz);
    for (let k = 1; k <= perFrond; k++) {
      const t = k / perFrond;
      const at = v(
        cx + ax * long * t,
        cy + rise * Math.sin(t * 2.5) - 5.6 * t * t + 0.4,
        cz + az * long * t,
      );
      if (k % 2 === 0 || k === perFrond) {
        garden.limb(husk, last, at, 0.1, 0.08);
        last = at;
      }
      garden.piece(
        [at.x, at.y + 0.2, at.z],
        [ax * (0.25 + t * 0.9), 1, az * (0.25 + t * 0.9)],
        (4.3 - 1.5 * t) * Math.min(1, 5 / perFrond + 0.72),
        { picture: FROND, colour: (j + k) % 2, shape: 1 },
        0,
      );
    }
  }

  // ---- The parasol: striped panels on a pole, a towel and a bucket in its shade
  {
    const set = new THREE.Group();
    set.position.set(SHADE[0], 0, SHADE[1]);
    set.rotation.set(0.1, 0, 0.13);
    frame.add(set);
    part(set, new THREE.CylinderGeometry(0.11, 0.11, 8.6, 8), pole, 0, 4.3, 0);
    part(set, new THREE.SphereGeometry(0.22, 10, 8), pole, 0, 8.9, 0);
    const PANELS = 12;
    for (let k = 0; k < PANELS; k++) {
      const panel = part(
        set,
        new THREE.ConeGeometry(
          5.2,
          1.7,
          1,
          1,
          true,
          (k / PANELS) * Math.PI * 2,
          (Math.PI * 2) / PANELS,
        ),
        k % 2 ? canvas : brolly,
        0,
        7.9,
        0,
      );
      panel.castShadow = true;
      // A scallop hanging from the rim
      const a = ((k + 0.5) / PANELS) * Math.PI * 2;
      const flap = part(
        set,
        new THREE.CircleGeometry(0.66, 10, Math.PI, Math.PI),
        k % 2 ? canvas : brolly,
        Math.sin(a) * 5.05,
        7.06,
        Math.cos(a) * 5.05,
      );
      flap.rotation.y = a;
    }
  }
  {
    // The towel, a bucket and spade, a pair of sandals
    const set = new THREE.Group();
    set.position.set(SHADE[0] + 0.4, 0, SHADE[1] + 1.2);
    set.rotation.y = 0.5;
    frame.add(set);
    box(set, canvas, 3.2, 0.08, 5.4, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      box(set, brolly, 3.22, 0.1, 0.5, 0, 0, -2.1 + k * 1.4);
    }
    part(
      set,
      new THREE.CylinderGeometry(0.74, 0.56, 1.1, 16),
      pail,
      2.6,
      0.55,
      1,
    );
    part(
      set,
      new THREE.TorusGeometry(0.72, 0.05, 6, 16, Math.PI),
      pole,
      2.6,
      1.1,
      1,
    );
    const spade = box(set, red, 0.5, 0.08, 0.9, 3.5, 0.04, -0.4);
    spade.rotation.y = 0.5;
    box(set, rope, 0.12, 0.1, 1.2, 3.86, 0.04, -1.2).rotation.y = 0.5;
  }

  // ---- Starfish, shells and sand dollars over the sand, as many as the code still needs
  strewToFill(kit, 1.8 * u, [...PROPS, UNDER_SHADE], 1.7 * u, () => {
    const kind = rand();
    if (kind < 0.34) return { picture: STAR, colour: 2 };
    if (kind < 0.66) return { picture: SHELL, colour: 3 };
    if (kind < 0.86) return { picture: DOLLAR, colour: 4, size: 0.9 };
    return { picture: FROND, colour: rand() < 0.5 ? 0 : 1, shape: 1 };
  });

  // ---- Glossy coconuts and floats at the crown
  kit.hang((i, radius) => {
    // Under the fronds, from the crown out to their tips
    const j = i % FRONDS;
    const a = (j / FRONDS) * Math.PI * 2 + 0.3;
    const long = 9 + (j % 3) * 0.8;
    const t = 0.12 + ((i * 0.37) % 1) * 0.84;
    return v(
      cx + Math.cos(a) * long * t,
      cy + (j % 2 ? 2.6 : 1.2) * Math.sin(t * 2.5) - 5.6 * t * t - 0.5,
      cz + Math.sin(a) * 0.86 * long * t,
    )
      .applyMatrix4(frame.matrix)
      .add(v(0, radius, 0));
  });

  // ---- A sandcastle with a plain red pennant
  {
    const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.5, 0.95);
    part(set, new THREE.CylinderGeometry(3.3, 3.7, 0.6, 24), sand, 0, 0.3, 0);
    box(set, sand, 3.6, 1.5, 3.6, 0, 0.6, 0);
    for (const [x, z] of [
      [1.9, 1.9],
      [-1.9, 1.9],
      [1.9, -1.9],
      [-1.9, -1.9],
    ] as const) {
      part(
        set,
        new THREE.CylinderGeometry(0.74, 0.86, 2.6, 14),
        sand,
        x,
        1.9,
        z,
      );
      part(set, new THREE.ConeGeometry(0.9, 1, 14), sand, x, 3.7, z);
    }
    for (let k = 0; k < 4; k++) {
      // Battlements along each wall
      for (const off of [-0.9, 0, 0.9]) {
        const a = (k * Math.PI) / 2;
        box(
          set,
          sand,
          0.5,
          0.4,
          0.4,
          Math.cos(a) * 1.7 - Math.sin(a) * off,
          2.1,
          Math.sin(a) * 1.7 + Math.cos(a) * off,
        ).rotation.y = -a;
      }
    }
    part(set, new THREE.CylinderGeometry(1, 1.1, 2.2, 16), sand, 0, 3.1, 0);
    part(set, new THREE.ConeGeometry(1.2, 1.3, 16), sand, 0, 4.85, 0);
    box(set, dark, 0.9, 1.1, 0.1, 0, 0.6, 1.82);
    part(set, new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), pole, 0, 6.2, 0);
    const pennant = part(
      set,
      new THREE.CircleGeometry(0.7, 3),
      red,
      0.42,
      6.66,
      0,
    );
    pennant.scale.y = 0.6;
  }
  // ---- A surfboard stuck in the sand
  {
    const set = kit.prop(PROPS[1][0], PROPS[1][1], -1.07, 1.2);
    const whole = new THREE.Group();
    whole.rotation.set(-0.16, 0, 0.1);
    set.add(whole);
    part(
      whole,
      new THREE.SphereGeometry(1, 20, 16),
      board,
      0,
      4.4,
      0,
    ).scale.set(1.25, 4.6, 0.17);
    part(
      whole,
      new THREE.SphereGeometry(1, 16, 12),
      cream,
      0,
      4.4,
      0.02,
    ).scale.set(0.3, 4.4, 0.19);
    part(set, new THREE.SphereGeometry(1.5, 14, 8), sand, 0, 0, 0).scale.y =
      0.3;
  }
  // ---- A beach ball and a coconut drink
  {
    const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.2, 1.2);
    for (let k = 0; k < 6; k++) {
      part(
        set,
        new THREE.SphereGeometry(
          1.5,
          6,
          14,
          (k / 6) * Math.PI * 2,
          Math.PI / 3,
        ),
        k % 2 ? cream : k % 4 ? board : brolly,
        -0.8,
        1.5,
        0,
      ).rotation.z = 0.4;
    }
    part(set, new THREE.SphereGeometry(0.8, 14, 12), husk, 1.6, 0.74, 0.8);
    part(
      set,
      new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12),
      cream,
      1.6,
      1.5,
      0.8,
    );
    const straw = part(
      set,
      new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6),
      red,
      1.76,
      1.96,
      0.8,
    );
    straw.rotation.z = -0.3;
  }

  // ---- The finder eyes: a dark tower of sand inside each square of shells
  atEyes(kit, (to) => {
    part(
      to,
      new THREE.CylinderGeometry(1.1, 1.42, 1.2, 16),
      kit.eyeDark[0],
      0,
      0.6,
      0,
    );
    part(to, new THREE.ConeGeometry(1.1, 0.9, 16), kit.eyeDark[1], 0, 1.65, 0);
  });

  // ---- The frame's things on the painted band
  if (frameId === "towel") {
    atCorners(kit, (to) => {
      part(
        to,
        new THREE.CylinderGeometry(0.6, 0.46, 0.9, 14),
        pail,
        0,
        0.45,
        0,
      );
    });
  } else if (frameId === "rope") {
    bandRails(kit, rope, [0.07, 0.93], 0.2);
    atCorners(kit, (to) => {
      // A float on the rope
      part(
        to,
        new THREE.SphereGeometry(0.8, 14, 10),
        brolly,
        0,
        0.5,
        0,
      ).scale.y = 0.7;
      part(
        to,
        new THREE.CylinderGeometry(0.82, 0.82, 0.3, 14),
        cream,
        0,
        0.5,
        0,
      );
    });
  } else {
    alongBand(kit, new THREE.SphereGeometry(0.2, 8, 6), [cream], {
      step: 0.8,
      inset: 0.93,
      y: 0.1,
      scale: [1, 0.6, 1],
    });
    atCorners(kit, (to) => {
      // A life ring
      part(
        to,
        new THREE.TorusGeometry(0.66, 0.26, 10, 20),
        cream,
        0,
        0.28,
        0,
      ).rotation.x = Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const band = part(
          to,
          new THREE.TorusGeometry(0.66, 0.28, 8, 5, 0.5),
          brolly,
          0,
          0.28,
          0,
        );
        band.rotation.set(Math.PI / 2, 0, (k * Math.PI) / 2);
      }
    });
  }

  return kit.finish({
    palettes: PALETTES,
    side,
    trim,
    top: (cy + 4.2) * u,
    eyePiece: (cell) => ({
      picture: (cell.x + cell.y) % 2 ? SHELL : STAR,
      colour: (cell.x + cell.y) % 2 ? 3 : 2,
      shape: 0,
    }),
    recolour(p) {
      floor.color.setHex(p.floor);
      brolly.color.setHex(p.brolly);
      board.color.setHex(p.board);
      trim.color.setHex(p.trim);
    },
  });
}

export const beach: SceneDefinition = gardenScene("beach", 0xfe_fa_ee, build, {
  sun: 0xff_f4_d8,
  sky: 0xdc_ec_f8,
  elevation: 48,
});
