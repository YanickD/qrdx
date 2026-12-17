import * as THREE from "three";
import {
  ballPicture,
  bandRails,
  discPicture,
  fillFloor,
  flameMaterial,
  flameShape,
  innerLine,
  type Picture,
  seeded,
  starPicture,
  UNIT,
} from "./festive-bits";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
  createPieceKit,
  domeShape,
  FRONT,
  glossy,
  type KitPalette,
  paintBand,
  reliefShape,
  standard,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Birthday balloons: a great bunch of glossy balloons on strings gathered to
 * the bow of a big wrapped gift, more gifts heaped round it, confetti in
 * the air and all over the floor; a cake with its candles lit, party hats
 * and a horn, cupcakes on a stand. At each finder eye a balloon from above.
 * No figures, no writing.
 *
 * At an angle the bunch and the gifts are free of the code. Every piece of
 * confetti in the air and every disc, star, curl of ribbon and small
 * balloon on the floor has a second pose flat inside one dark module and
 * flies there as the scene turns to face you (piece-kit.ts).
 */

interface BalloonsPalette extends KitPalette {
  /** The balloons and the wrapping, bright */
  brights: number[];
  floor: number;
  ribbon: number;
  trim: number;
}

// darks: red, blue, green, purple, amber
const PALETTES: Record<string, BalloonsPalette> = {
  mixed: {
    darks: [0x8a_10_30, 0x12_34_7a, 0x14_50_1e, 0x4a_14_6a, 0x7a_32_08],
    pales: [0xff_d8_e0, 0xd8_e4_ff, 0xff_f0_c0],
    lights: [0xf8_b0_c8, 0xb0_c8_f8, 0xf6_d8_8a, 0xc8_e4_a0],
    brights: [0xe8_2a_4a, 0x2a_7a_e8, 0xf6_c2_1e, 0x2a_b0_5a, 0x9a_4a_e0],
    ribbon: 0xf6_d0_5a,
    floor: 0xff_fc_f6,
    trim: 0x12_34_7a,
  },
  candy: {
    darks: [0x8a_10_48, 0x7a_10_30, 0x6a_14_6a, 0x8a_1a_3a, 0x5a_14_50],
    pales: [0xff_d8_ec, 0xff_e0_e0, 0xf0_d8_ff],
    lights: [0xf8_b0_d8, 0xf8_b8_c0, 0xe0_c0_f6, 0xf6_d8_8a],
    brights: [0xf0_4a_8a, 0xf8_8a_b0, 0xd0_4a_d8, 0xfb_c8_d8, 0xe8_2a_5a],
    ribbon: 0xff_ff_ff,
    floor: 0xff_f8_fb,
    trim: 0x8a_10_48,
  },
  ocean: {
    darks: [0x12_34_7a, 0x0e_3a_5a, 0x1a_24_6a, 0x0e_4a_4a, 0x10_2a_5a],
    pales: [0xd8_e4_ff, 0xd0_ec_f6, 0xd8_f6_f0],
    lights: [0xb0_c8_f8, 0xb0_dc_f0, 0xb0_e4_d8, 0xc0_c4_f8],
    brights: [0x2a_7a_e8, 0x1e_b0_d8, 0x4a_4a_e0, 0x7a_d0_f0, 0x1e_9a_9a],
    ribbon: 0xff_ff_ff,
    floor: 0xf6_fa_ff,
    trim: 0x12_34_7a,
  },
  citrus: {
    darks: [0x7a_32_08, 0x6b_4a_00, 0x2a_4a_10, 0x70_3c_04, 0x14_50_1e],
    pales: [0xff_e8_a0, 0xf0_f6_c8, 0xff_d8_b0],
    lights: [0xf6_c8_4e, 0xd8_e8_8a, 0xf8_b8_6a, 0xf6_d8_8a],
    brights: [0xf0_8a_1c, 0xf6_c2_1e, 0x8a_c8_2a, 0xf8_e0_5a, 0x2a_b0_5a],
    ribbon: 0xff_ff_ff,
    floor: 0xff_fc_ee,
    trim: 0x7a_32_08,
  },
  grape: {
    darks: [0x4a_14_6a, 0x3a_1a_7a, 0x6a_10_60, 0x2a_1a_6a, 0x5a_1a_50],
    pales: [0xe8_d8_ff, 0xd8_dc_ff, 0xff_d8_f0],
    lights: [0xd8_c0_f6, 0xc0_c4_f8, 0xf6_b8_e0, 0xf6_d8_8a],
    brights: [0x9a_4a_e0, 0x6a_4a_e8, 0xd0_4a_b8, 0xc8_a0_f6, 0x4a_2a_b0],
    ribbon: 0xf6_d0_5a,
    floor: 0xfa_f6_fe,
    trim: 0x4a_14_6a,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    brights: [0x2a_26_28, 0xd6_b0_5a, 0xf4_ee_e0, 0x4a_44_46, 0xe8_c8_70],
    ribbon: 0xd6_b0_5a,
    floor: 0xfa_f6_ee,
    trim: 0x1e_1b_1c,
  },
};

const DISC = 0;
const STAR = 1;
const BALLOON = 2;
const CURL = 3;
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 13.8, 3.2],
  [0.62, 13.8, 3.2],
  [0.02, 14.6, 3.2],
] as const;
/** The gifts round the big one: how far round from the front, how far out, wide, tall (u), which bright. */
const GIFTS = [
  [-0.75, 5.4, 3.2, 2.4, 1],
  [0.8, 5.2, 2.8, 3.0, 2],
  [0.05, 5.6, 2.6, 1.8, 3],
  [2.3, 4.8, 2.8, 2.2, 4],
  [-2.3, 4.9, 2.4, 3.2, 0],
  [-1.45, 6.6, 2.0, 1.5, 2],
  [1.5, 6.6, 1.9, 1.4, 0],
] as const;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  bunting: { ground: "#fffdf8", line: "#d8c8a0" },
  stripes: { ground: "#fffdf8", line: "#e8506a" },
  dots: { ground: "#fff6da", line: "#f0b83a" },
};
const PARTY = ["#e82a4a", "#2a7ae8", "#f6c21e", "#2ab05a", "#9a4ae0"];

/** A curl of ribbon. */
const curlPicture: Picture = (context, { grey }) => {
  const stroke = (width: number, tone: string) => {
    context.strokeStyle = tone;
    context.lineWidth = width;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-46, -40);
    context.bezierCurveTo(30, -62, 44, -10, 0, 0);
    context.bezierCurveTo(-44, 10, -30, 62, 46, 40);
    context.stroke();
  };
  stroke(24, grey(170));
  stroke(15, grey(226));
  stroke(4, grey(255, 0.7));
};

/** A white floor sprinkled with pale confetti and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffefb";
    context.fillRect(0, 0, px, px);
    const rand = seeded(5);
    for (let k = 0; k < 420; k++) {
      context.fillStyle = PARTY[k % 5] as string;
      context.globalAlpha = 0.14;
      const x = rand() * px;
      const y = rand() * px;
      context.beginPath();
      if (k % 3) context.arc(x, y, UNIT * (0.12 + rand() * 0.1), 0, 7);
      else context.ellipse(x, y, UNIT * 0.26, UNIT * 0.08, rand() * 6, 0, 7);
      context.fill();
    }
    context.globalAlpha = 1;
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.bunting as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      if (frameId === "stripes") {
        // Slanted stripes in the party's colours
        let k = 0;
        for (let x = -width; x < length; x += UNIT * 0.7) {
          context.fillStyle = PARTY[k++ % 5] as string;
          context.beginPath();
          context.moveTo(x, width);
          context.lineTo(x + width * 0.7, 0);
          context.lineTo(x + width * 0.7 + UNIT * 0.36, 0);
          context.lineTo(x + UNIT * 0.36, width);
          context.fill();
        }
      } else if (frameId === "dots") {
        let k = 0;
        for (let x = UNIT * 0.3; x < length; x += UNIT * 0.52) {
          context.fillStyle = PARTY[k % 5] as string;
          context.beginPath();
          context.arc(x, width * (k % 2 ? 0.32 : 0.68), UNIT * 0.15, 0, 7);
          context.fill();
          k++;
        }
      } else {
        // A string of plain pennants, one colour after another
        context.strokeStyle = art.line;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(0, width * 0.14);
        context.lineTo(length, width * 0.14);
        context.stroke();
        let k = 0;
        for (let x = UNIT * 0.1; x < length; x += UNIT * 0.86) {
          context.fillStyle = PARTY[k++ % 5] as string;
          context.beginPath();
          context.moveTo(x, width * 0.14);
          context.lineTo(x + UNIT * 0.74, width * 0.14);
          context.lineTo(x + UNIT * 0.37, width * 0.88);
          context.fill();
        }
      }
    });
    innerLine(context, px, at, size, "#d8c8a0");
  });
}

export const balloons: SceneDefinition = {
  id: "balloons",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 42, color: 0xff_f2_e0, intensity: 2.2 },
  hemisphere: { sky: 0xe4_ec_f8, bounce: 0xff_ee_dc, intensity: 0.55 },
  ground: 0xff_fc_f6,
  snow: 0,
  hero: {
    ao: { intensity: 0.65, radius: 0.6 },
    environment: 0.6,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.55, skyFaced: 0.36 },
    bloom: { strength: 0.4, radius: 0.3, threshold: 1.9 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "bunting";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<BalloonsPalette>(context, {
      id: "balloons",
      atlas: atlasTexture([
        discPicture(210, 150),
        starPicture(5, 0.45, false),
        ballPicture(206),
        curlPicture,
      ]),
      pictures: 4,
      shapes: [domeShape(0.3, 5), reliefShape((x, y) => 0.06 + 0.1 * x * y, 3)],
      lift: 3.5,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.5,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.9 },
    });
    const { body, half, part, put, size, u } = kit;
    const rand = seeded(43);

    // ---- Materials
    const skins = Array.from({ length: 5 }, () => glossy(0xe8_2a_4a));
    const wraps = Array.from({ length: 5 }, () =>
      standard(0xe8_2a_4a, { roughness: 0.5 }),
    );
    const ribbon = standard(0xf6_d0_5a, { roughness: 0.35, metalness: 0.3 });
    const cord = standard(0xf4_f0_e8, { roughness: 0.8 });
    const flame = flameMaterial();
    const icing = standard(0xff_fa_f2, { roughness: 0.6 });
    const sponge = standard(0xf2_c8_8a, { roughness: 0.8 });
    const plate = standard(0xf8_f6_f2, { roughness: 0.3 });
    const side = standard(0xf4_ee_e6, { roughness: 0.95 });
    const trim = standard(0x12_34_7a, { roughness: 0.6 });

    const across = new THREE.Vector3(-Math.sin(FRONT), 0, Math.cos(FRONT));
    const toward = new THREE.Vector3(Math.cos(FRONT), 0, Math.sin(FRONT));

    /** A wrapped box with a ribbon both ways and a bow, standing on the floor of `to`. */
    const gift = (
      to: THREE.Object3D,
      x: number,
      z: number,
      wide: number,
      tall: number,
      wrap: THREE.Material,
      turn: number,
      k = 1,
    ) => {
      const box = new THREE.Group();
      box.position.set(x, 0, z);
      box.rotation.y = turn;
      to.add(box);
      part(
        box,
        new THREE.BoxGeometry(wide * k, tall * k, wide * k),
        wrap,
        0,
        (tall * k) / 2,
        0,
      );
      part(
        box,
        new THREE.BoxGeometry(
          wide * 1.03 * k,
          tall * 0.16 * k,
          wide * 1.03 * k,
        ),
        wrap,
        0,
        tall * 0.94 * k,
        0,
      );
      part(
        box,
        new THREE.BoxGeometry(
          wide * 1.05 * k,
          tall * 1.02 * k,
          wide * 0.16 * k,
        ),
        ribbon,
        0,
        tall * 0.51 * k,
        0,
      );
      part(
        box,
        new THREE.BoxGeometry(
          wide * 0.16 * k,
          tall * 1.02 * k,
          wide * 1.05 * k,
        ),
        ribbon,
        0,
        tall * 0.51 * k,
        0,
      );
      for (const lean of [-1, 1]) {
        const loop = part(
          box,
          new THREE.TorusGeometry(wide * 0.17 * k, wide * 0.05 * k, 6, 14),
          ribbon,
          lean * wide * 0.16 * k,
          (tall * 1.03 + wide * 0.13) * k,
          0,
        );
        loop.rotation.z = lean * 0.9;
        loop.scale.z = 2.4;
      }
      part(
        box,
        new THREE.SphereGeometry(wide * 0.08 * k, 8, 6),
        ribbon,
        0,
        (tall * 1.03 + wide * 0.06) * k,
        0,
      );
      return box;
    };

    // ---- The big gift, the heap round it
    gift(body, 0, 0, 5.2, 4.2, wraps[0] as THREE.Material, -FRONT + 0.5, u);
    for (const [turn, far, wide, tall, bright] of GIFTS) {
      const a = FRONT + turn;
      gift(
        body,
        Math.cos(a) * far * u,
        Math.sin(a) * far * u,
        wide,
        tall,
        wraps[bright] as THREE.Material,
        turn * 1.7,
        u,
      );
    }

    // ---- The bunch: balloons packed into a great ball, a string from each to the bow
    const knot = new THREE.Vector3(0, 4.9 * u, 0);
    const bunch: THREE.Vector3[] = [];
    const sizes: number[] = [];
    const count = 34;
    for (let i = 0; i < count; i++) {
      // A sphere of points, flattened a little, wider than it is deep
      const t = (i + 0.5) / count;
      const lat = Math.acos(1 - 2 * t);
      const lon = i * 2.399_96;
      const shell = i % 5 === 4 ? 0.45 : 1;
      const r = (1.75 + rand() * 0.55) * u;
      bunch.push(
        new THREE.Vector3(0, (15.4 + Math.cos(lat) * 5.0 * shell) * u, 0)
          .addScaledVector(
            across,
            Math.sin(lat) * Math.cos(lon) * 6.3 * shell * u,
          )
          .addScaledVector(
            toward,
            Math.sin(lat) * Math.sin(lon) * 4.6 * shell * u,
          ),
      );
      sizes.push(r);
    }
    const balloon = new THREE.SphereGeometry(1, 22, 16);
    const tie = new THREE.ConeGeometry(0.16, 0.3, 8);
    const up = new THREE.Vector3(0, 1, 0);
    const lean = new THREE.Vector3();
    for (const [i, at] of bunch.entries()) {
      const r = sizes[i] as number;
      const one = new THREE.Group();
      one.position.copy(at);
      // Each leans away from the knot, as the string pulls it
      lean.copy(at).sub(knot).normalize();
      one.quaternion.setFromUnitVectors(up, lean);
      body.add(one);
      const skin = part(
        one,
        balloon,
        skins[(i * 3 + Math.floor(i / 5)) % 5] as THREE.Material,
      );
      skin.scale.set(r, r * 1.2, r);
      part(
        one,
        tie,
        skins[(i * 3 + Math.floor(i / 5)) % 5] as THREE.Material,
        0,
        -r * 1.24,
        0,
      ).scale.setScalar(r);
      const from = at.clone().addScaledVector(lean, -r * 1.3);
      part(
        body,
        new THREE.TubeGeometry(
          new THREE.LineCurve3(knot, from),
          1,
          0.035 * u,
          4,
        ),
        cord,
      ).castShadow = false;
    }

    // ---- Confetti in the air round the bunch
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    for (let i = 0; i < 64; i++) {
      const a = rand() * Math.PI * 2;
      const d = (7.6 + rand() * 4.4) * u;
      point.set(Math.cos(a) * d, (2.6 + rand() * 16) * u, Math.sin(a) * d);
      normal
        .set(rand() - 0.5, rand() - 0.2, rand() - 0.5)
        .addScaledVector(toward, 0.9)
        .normalize();
      const picture = [DISC, STAR, CURL, STAR][i % 4] as number;
      put(
        true,
        point,
        normal,
        (1.0 + rand() * 0.5) * u,
        picture,
        Math.floor(rand() * 5),
        {
          shape: picture === CURL ? 1 : 0,
          spin: rand() * 6,
        },
      );
    }

    // ---- Confetti, curls of ribbon and small balloons across the floor
    fillFloor(kit, PROPS, 8.2 * u, 1.9 * u, (x, z, room) => {
      const pick = rand();
      const picture =
        pick < 0.32 ? DISC : pick < 0.6 ? STAR : pick < 0.8 ? CURL : BALLOON;
      point.set(x, picture === BALLOON ? 0.1 : 0.06, z);
      put(
        true,
        point,
        up,
        room * (picture === DISC ? 0.9 : picture === BALLOON ? 1 : 1.14),
        picture,
        Math.floor(rand() * 5),
        { shape: picture === CURL ? 1 : 0, spin: rand() * 6 },
      );
    });

    // ---- Glossy beads at the gifts' feet
    kit.hang((i, radius) => {
      const a = FRONT + (i % 2 ? 1 : -1) * (0.42 + Math.floor(i / 2) * 0.3);
      return new THREE.Vector3(
        Math.cos(a) * 7.4 * u,
        radius,
        Math.sin(a) * 7.4 * u,
      );
    });

    // ---- Beside it: a cake with candles, party hats and a horn, cupcakes on a stand
    const wicks: THREE.Mesh[] = [];
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(3.0, 3.0, 0.16, 32),
        plate,
        0,
        0.5,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.9, 1.5, 0.5, 20),
        plate,
        0,
        0.25,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(2.4, 2.4, 1.7, 32),
        sponge,
        0,
        1.45,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(2.46, 2.46, 0.5, 32),
        icing,
        0,
        2.2,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(1.6, 1.6, 1.4, 28),
        sponge,
        0,
        3.1,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(1.66, 1.66, 0.45, 28),
        icing,
        0,
        3.7,
        0,
      );
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const drip = part(
          set,
          new THREE.SphereGeometry(0.3, 8, 6),
          icing,
          Math.cos(a) * 2.42,
          1.86 - (k % 2) * 0.22,
          Math.sin(a) * 2.42,
        );
        drip.scale.y = 1.5 + (k % 3) * 0.3;
        part(
          set,
          new THREE.SphereGeometry(0.24, 8, 6),
          wraps[k % 5] as THREE.Material,
          Math.cos(a) * 2.0,
          2.56,
          Math.sin(a) * 2.0,
        );
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        const x = Math.cos(a) * 1.0;
        const z = Math.sin(a) * 1.0;
        part(
          set,
          new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6),
          wraps[(k + 1) % 5] as THREE.Material,
          x,
          4.45,
          z,
        );
        const wick = part(set, flameShape(0.17), flame, x, 5.3, z);
        wick.castShadow = false;
        wicks.push(wick);
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      for (const [k, [x, z, tall, tilt]] of (
        [
          [-1.2, -0.3, 4.0, 0],
          [1.5, 0.6, 3.2, 0.16],
        ] as const
      ).entries()) {
        const hat = new THREE.Group();
        hat.position.set(x, 0, z);
        hat.rotation.z = tilt;
        set.add(hat);
        part(
          hat,
          new THREE.ConeGeometry(1.4, tall, 24),
          wraps[k ? 3 : 1] as THREE.Material,
          0,
          tall / 2,
          0,
        );
        for (const y of [0.25, 0.5, 0.75]) {
          part(
            hat,
            new THREE.TorusGeometry(1.4 * (1 - y) + 0.02, 0.09, 6, 24),
            ribbon,
            0,
            tall * y,
            0,
          ).rotation.x = Math.PI / 2;
        }
        part(
          hat,
          new THREE.TorusGeometry(1.4, 0.14, 6, 24),
          ribbon,
          0,
          0.1,
          0,
        ).rotation.x = Math.PI / 2;
        part(
          hat,
          new THREE.IcosahedronGeometry(0.44, 1),
          icing,
          0,
          tall + 0.2,
          0,
        );
      }
      // A party horn laid in front
      const horn = part(
        set,
        new THREE.ConeGeometry(0.6, 3.0, 14, 1, true),
        wraps[2] as THREE.Material,
        0.2,
        0.6,
        2.6,
      );
      horn.rotation.z = Math.PI / 2;
      (horn.material as THREE.Material).side = THREE.DoubleSide;
      part(
        set,
        new THREE.TorusGeometry(0.6, 0.08, 6, 16),
        ribbon,
        -1.3,
        0.6,
        2.6,
      ).rotation.y = Math.PI / 2;
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.1, 1.15);
      part(
        set,
        new THREE.CylinderGeometry(3.0, 3.0, 0.14, 32),
        plate,
        0,
        1.3,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(0.3, 0.3, 1.2, 12),
        plate,
        0,
        0.7,
        0,
      );
      part(
        set,
        new THREE.CylinderGeometry(1.5, 1.7, 0.2, 24),
        plate,
        0,
        0.1,
        0,
      );
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const d = k === 5 ? 0 : 1.9;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        part(
          set,
          new THREE.CylinderGeometry(0.62, 0.46, 0.7, 14),
          wraps[k % 5] as THREE.Material,
          x,
          1.72,
          z,
        );
        const top = part(
          set,
          new THREE.SphereGeometry(0.66, 12, 10),
          icing,
          x,
          2.1,
          z,
        );
        top.scale.y = 0.72;
        part(set, new THREE.ConeGeometry(0.4, 0.6, 10), icing, x, 2.62, z);
        part(
          set,
          new THREE.SphereGeometry(0.16, 8, 6),
          wraps[(k + 2) % 5] as THREE.Material,
          x,
          2.96,
          z,
        );
      }
    }

    // ---- The finder eyes: a balloon from above inside each square
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      const head = part(
        one,
        new THREE.SphereGeometry(1.44, 20, 12),
        kit.eyeDark[0],
        0,
        0.7,
        0,
      );
      head.scale.y = 0.6;
      part(
        one,
        new THREE.SphereGeometry(0.3, 10, 8),
        kit.eyeDark[1],
        0.5,
        1.42,
        -0.5,
      ).scale.y = 0.4;
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "dots") {
      for (const [i, p] of bandRing(size, 2.6, 0.5, 0.3).entries()) {
        const drop = part(
          frame,
          new THREE.SphereGeometry(0.34, 10, 8),
          wraps[i % 5] as THREE.Material,
          p.x,
          0.2,
          p.z,
        );
        drop.scale.y = 0.6;
      }
    } else {
      bandRails(kit, ribbon, [0.04, 0.96], 0.1);
    }
    for (const [i, [x, z]] of bandCorners(size).entries()) {
      const ball = part(
        frame,
        new THREE.SphereGeometry(0.62, 16, 12),
        skins[(i * 3 + Math.floor(i / 5)) % 5] as THREE.Material,
        x,
        0.56,
        z,
      );
      ball.scale.y = 0.9;
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 23.5 * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? DISC : STAR,
        colour: (cell.x * 3 + cell.y) % 5,
        shape: 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        ribbon.color.setHex(p.ribbon);
        trim.color.setHex(p.trim);
        for (let i = 0; i < 5; i++) {
          (skins[i] as THREE.MeshPhysicalMaterial).color.setHex(
            p.brights[i % p.brights.length] as number,
          );
          (wraps[i] as THREE.MeshStandardMaterial).color.setHex(
            p.brights[i % p.brights.length] as number,
          );
        }
      },
      onLight(light, time, left) {
        const flicker = motion
          ? 0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1)
          : 1;
        flame.emissiveIntensity =
          (light === "day" ? 2.4 : light === "golden" ? 3.6 : 4.4) *
          flicker *
          left;
        for (const wick of wicks) wick.visible = left > 0.02;
      },
    });
  },
};
