import * as THREE from "three";
import type { LightId } from "../catalog";
import {
  bandRails,
  blossomPicture,
  fillFloor,
  flameMaterial,
  flameShape,
  innerLine,
  leafPicture,
  MARIGOLD_RINGS,
  pomPicture,
  rosePicture,
  seeded,
  turned,
  UNIT,
} from "./festive-bits";
import {
  ANGLED,
  atlasTexture,
  bandCorners,
  bandRing,
  brass,
  createPieceKit,
  domeShape,
  FRONT,
  halos,
  type KitPalette,
  paintBand,
  reliefShape,
  standard,
  tileTexture,
} from "./piece-kit";
import type { SceneDefinition } from "./types";

/**
 * Wedding: a mandap, four pillars wound with flowers under a silk canopy
 * with swags and tied-back drapes, curtains of strung flowers down its two
 * far sides and garlands across the near ones; two cushioned seats on a low
 * round dais, tall brass lamps alight at the front, a tray with two rings,
 * an urn of roses. A pale trellis floor. At each finder eye a rose from
 * above. No figures and no altar.
 *
 * At an angle the mandap is free of the code. Every flower of the curtains,
 * the garlands and the pillars, and every flower, leaf and petal on the
 * floor has a second pose flat inside one dark module and flies there as
 * the scene turns to face you (piece-kit.ts).
 */

interface WeddingPalette extends KitPalette {
  /** The canopy's silk and the swags', bright */
  drapes: [number, number];
  floor: number;
  metal: number;
  trim: number;
}

// darks: marigold, rose, leaf, wine, old gold
const PALETTES: Record<string, WeddingPalette> = {
  mixed: {
    darks: [0x7a_32_08, 0x8a_10_30, 0x14_40_1e, 0x6a_10_48, 0x6b_4a_00],
    pales: [0xff_e8_b0, 0xff_d0_e0, 0xe0_f0_c8],
    lights: [0xf6_c8_4e, 0xf8_b0_c8, 0xc8_e4_a0, 0xf6_d8_8a],
    drapes: [0xc8_1e_3a, 0xf6_c2_3a],
    floor: 0xff_fa_f0,
    metal: 0xd8_a8_4a,
    trim: 0x9a_14_30,
  },
  rose: {
    darks: [0x8a_10_30, 0x7a_10_48, 0x6a_10_18, 0x70_1a_3a, 0x5a_10_30],
    pales: [0xff_d8_e0, 0xff_e0_d0, 0xff_d0_ec],
    lights: [0xf8_b0_c8, 0xf6_c8_4e, 0xf8_b8_b0, 0xf6_c0_e0],
    drapes: [0xe0_4a_78, 0xfb_d8_e0],
    floor: 0xff_f6_f6,
    metal: 0xdc_ae_50,
    trim: 0x8a_10_30,
  },
  marigold: {
    darks: [0x7a_32_08, 0x6b_4a_00, 0x6a_24_10, 0x70_3c_04, 0x5a_3a_04],
    pales: [0xff_e8_a0, 0xff_d8_b0, 0xff_f4_d0],
    lights: [0xf6_c8_4e, 0xf8_b8_6a, 0xf6_d8_8a, 0xf8_e4_a8],
    drapes: [0xf0_8a_1c, 0xff_f0_c8],
    floor: 0xff_f8_e6,
    metal: 0xdc_ae_50,
    trim: 0xa8_4a_0a,
  },
  ivory: {
    darks: [0x5a_3e_10, 0x6b_4a_00, 0x4a_3a_1a, 0x5a_30_14, 0x3a_3a_14],
    pales: [0xff_f4_d8, 0xf6_ec_d0, 0xff_ff_f4],
    lights: [0xf6_dc_98, 0xf0_e4_c0, 0xe8_d0_88, 0xf8_ec_c8],
    drapes: [0xfb_f4_e2, 0xe8_c8_70],
    floor: 0xff_fc_f4,
    metal: 0xe0_b8_5a,
    trim: 0x8a_6a_1a,
  },
  peacock: {
    darks: [0x0e_3a_5a, 0x0e_4a_3a, 0x1a_24_6a, 0x14_40_1e, 0x0e_30_4a],
    pales: [0xd0_ec_f6, 0xd0_f0_e0, 0xd8_dc_ff],
    lights: [0xb0_dc_f0, 0xf6_d8_8a, 0xb0_e4_d0, 0xc0_c4_f8],
    drapes: [0x0e_7a_8a, 0xf2_c8_4a],
    floor: 0xf4_fa_fc,
    metal: 0xe0_b8_5a,
    trim: 0x0e_3a_5a,
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_1f, 0x18_16_17, 0x2c_26_22, 0x22_1c_1a],
    pales: [0xf2_e2_b4, 0xee_dc_a8, 0xff_ff_ff],
    lights: [0xf2_c1_4e, 0xee_dc_a8, 0xf6_d8_8a, 0xe6_c8_70],
    drapes: [0x2a_26_28, 0xf4_ee_e0],
    floor: 0xfa_f6_ee,
    metal: 0xd6_b0_5a,
    trim: 0x1e_1b_1c,
  },
};

const MARIGOLD = 0;
const ROSE = 1;
const LEAF = 2;
const JASMINE = 3;
/** The flames' glow and their halos, by light. */
const GLOW: Record<LightId, number> = { day: 2.4, golden: 3.6, night: 4.4 };
const HALO: Record<LightId, number> = { day: 0.2, golden: 0.34, night: 0.42 };
/** The props: how far round from the front, how far out and how wide (in u). */
const PROPS = [
  [-0.62, 14.2, 3.0],
  [0.62, 14.2, 3.0],
  [0.02, 14.8, 3.2],
] as const;
/** Half the mandap's width and its height to the beams (u). */
const WIDE = 6.6;
const TALL = 14;

const FRAME_ART: Record<string, { ground: string; line: string }> = {
  marigold: { ground: "#2f7a3a", line: "#1c5a2a" },
  zari: { ground: "#7a1430", line: "#e8c05a" },
  petals: { ground: "#fbf2e4", line: "#d8a04a" },
};

/** A pale gold trellis over the whole tile and the frame's band. */
function floorTexture(size: number, frameId: string) {
  return tileTexture(size, (context, px, at) => {
    context.fillStyle = "#fffefa";
    context.fillRect(0, 0, px, px);
    const step = UNIT * 2.5;
    context.strokeStyle = "rgba(214,160,70,0.2)";
    context.lineWidth = 2.5;
    for (let d = -px; d < px * 2; d += step) {
      context.beginPath();
      context.moveTo(d, 0);
      context.lineTo(d + px, px);
      context.moveTo(d, 0);
      context.lineTo(d - px, px);
      context.stroke();
    }
    context.fillStyle = "rgba(226,110,130,0.16)";
    for (let x = 0; x < px + step; x += step) {
      for (let y = 0; y < px + step; y += step / 2) {
        context.beginPath();
        context.arc(
          x + ((Math.round((y * 2) / step) % 2) * step) / 2,
          y,
          UNIT * 0.22,
          0,
          7,
        );
        context.fill();
      }
    }
    const art =
      FRAME_ART[frameId] ??
      (FRAME_ART.marigold as { ground: string; line: string });
    paintBand(context, px, (length, width) => {
      context.fillStyle = art.ground;
      context.fillRect(0, 0, length, width);
      context.fillStyle = art.line;
      context.strokeStyle = art.line;
      if (frameId === "zari") {
        // Wine silk: gold lines each side and a row of small gold buds
        context.fillRect(0, width * 0.1, length, 3);
        context.fillRect(0, width * 0.2, length, 2);
        context.fillRect(0, width * 0.8 - 2, length, 2);
        context.fillRect(0, width * 0.9 - 3, length, 3);
        for (let x = UNIT * 0.5; x < length; x += UNIT) {
          context.beginPath();
          context.ellipse(x, width / 2, UNIT * 0.12, UNIT * 0.26, 0.5, 0, 7);
          context.fill();
        }
      } else if (frameId === "petals") {
        // Ivory cloth with rose petals thrown along it, a gold line each side
        context.fillRect(0, width * 0.08, length, 2);
        context.fillRect(0, width * 0.92 - 2, length, 2);
        for (let x = UNIT * 0.3; x < length; x += UNIT * 0.46) {
          context.fillStyle = ["#e0506a", "#f08aa0", "#c8324e"][
            Math.round(x) % 3
          ] as string;
          context.beginPath();
          context.ellipse(
            x,
            width * (0.26 + 0.5 * ((x * 0.37) % 1)),
            UNIT * 0.15,
            UNIT * 0.1,
            x,
            0,
            7,
          );
          context.fill();
        }
      } else {
        // Leaves under the marigolds
        context.globalAlpha = 0.7;
        context.fillRect(0, width * 0.07, length, 2);
        context.fillRect(0, width * 0.93 - 2, length, 2);
        context.globalAlpha = 1;
      }
    });
    innerLine(
      context,
      px,
      at,
      size,
      frameId === "marigold" ? "#1c5a2a" : art.line,
    );
  });
}

export const wedding: SceneDefinition = {
  id: "wedding",
  limits: { maxW: 1, maxH: 1 },
  angled: ANGLED,
  sun: { azimuth: -50, elevation: 40, color: 0xff_ee_d4, intensity: 2.2 },
  hemisphere: { sky: 0xe2_e8_f4, bounce: 0xff_ea_cc, intensity: 0.52 },
  ground: 0xff_fa_f0,
  snow: 0,
  hero: {
    ao: { intensity: 0.7, radius: 0.6 },
    environment: 0.46,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.52, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.3, threshold: 1.8 },
    snowfall: 0,
  },
  build(context) {
    const { choice, motion = false } = context;
    const frameId = choice?.frame ?? "marigold";
    const floor = standard(0xff_ff_ff, {
      map: floorTexture(context.size, frameId),
      roughness: 0.92,
    });
    const kit = createPieceKit<WeddingPalette>(context, {
      id: "wedding",
      atlas: atlasTexture([
        pomPicture(MARIGOLD_RINGS),
        rosePicture,
        leafPicture(40),
        blossomPicture(5, 36, 20, 11),
      ]),
      pictures: 4,
      shapes: [
        domeShape(0.28, 5),
        reliefShape((x, y) => 0.06 - 0.3 * x * x + 0.06 * y * y, 3),
      ],
      lift: 3.3,
      facedLift: 1.35,
      calm: 0.3,
      tips: 0.25,
      roughness: 0.65,
      floor,
      warmth: { day: 0.6, golden: 0.4, night: 0.9 },
    });
    const { body, half, part, put, size, u } = kit;
    const rand = seeded(23);

    // ---- Materials
    const metal = brass();
    const flame = flameMaterial();
    const ivory = standard(0xfb_f6_ea, { roughness: 0.5 });
    const roof = standard(0xc8_1e_3a, {
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const swag = standard(0xf6_c2_3a, {
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const gold = standard(0xe8_c0_5a, { metalness: 0.6, roughness: 0.4 });
    const velvet = standard(0x9a_14_30, { roughness: 0.8 });
    const green = standard(0x3f_8a_3a, { roughness: 0.7 });
    const side = standard(0xf4_ea_d8, { roughness: 0.95 });
    const trim = standard(0x9a_14_30, { roughness: 0.6 });

    const across = new THREE.Vector3(-Math.sin(FRONT), 0, Math.cos(FRONT));
    const toward = new THREE.Vector3(Math.cos(FRONT), 0, Math.sin(FRONT));
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const corners = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ] as const;

    // ---- The dais and the two seats
    turned(kit, body, ivory, [
      [0, 0],
      [4.6, 0],
      [4.6, 0.5],
      [4.3, 0.7],
      [0, 0.7],
    ]);
    part(
      body,
      new THREE.TorusGeometry(4.5 * u, 0.12 * u, 6, 48),
      gold,
      0,
      0.55 * u,
      0,
    ).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const seat = new THREE.Group();
      seat.position.set(
        across.x * s * 1.9 * u - toward.x * 0.4 * u,
        0.7 * u,
        across.z * s * 1.9 * u - toward.z * 0.4 * u,
      );
      seat.rotation.y = -FRONT + Math.PI / 2;
      body.add(seat);
      part(
        seat,
        new THREE.BoxGeometry(2.7 * u, 0.9 * u, 2.3 * u),
        gold,
        0,
        0.45 * u,
        0,
      );
      const cushion = part(
        seat,
        new THREE.SphereGeometry(1.4 * u, 18, 10),
        velvet,
        0,
        1.05 * u,
        0,
      );
      cushion.scale.set(1, 0.34, 0.86);
      const back = part(
        seat,
        new THREE.SphereGeometry(1.45 * u, 18, 10),
        velvet,
        0,
        2.3 * u,
        -1.05 * u,
      );
      back.scale.set(1, 1.2, 0.22);
      part(
        seat,
        new THREE.TorusGeometry(1.45 * u, 0.13 * u, 6, 24, Math.PI),
        gold,
        0,
        2.3 * u,
        -1.05 * u,
      ).scale.y = 1.2;
      for (const x of [-1.25, 1.25]) {
        const bolster = part(
          seat,
          new THREE.CylinderGeometry(0.36 * u, 0.36 * u, 1.9 * u, 12),
          velvet,
          x * u,
          1.5 * u,
          0,
        );
        bolster.rotation.x = Math.PI / 2;
      }
    }

    // ---- Four pillars wound with flowers, beams, the canopy and its finial
    for (const [k, [sx, sz]] of corners.entries()) {
      const x = sx * WIDE * u;
      const z = sz * WIDE * u;
      const pillar = new THREE.Group();
      pillar.position.set(x, 0, z);
      body.add(pillar);
      turned(
        kit,
        pillar,
        ivory,
        [
          [0, 0],
          [1.05, 0],
          [1.05, 0.7],
          [0.75, 1.0],
          [0.6, 1.4],
          [0.52, TALL - 0.9],
          [0.85, TALL - 0.5],
          [0.85, TALL + 0.3],
          [0, TALL + 0.3],
        ],
        0,
        20,
      );
      for (const y of [1.2, TALL - 0.7]) {
        part(
          pillar,
          new THREE.TorusGeometry(0.68 * u, 0.1 * u, 6, 20),
          gold,
          0,
          y * u,
          0,
        ).rotation.x = Math.PI / 2;
      }
      // Flowers wound up it
      for (let j = 0; j < 9; j++) {
        const a = j * 1.3 + k;
        normal
          .set(Math.cos(a), 0.2, Math.sin(a))
          .addScaledVector(toward, 0.5)
          .normalize();
        point.set(
          x + Math.cos(a) * 0.72 * u,
          (2 + j * 1.3) * u,
          z + Math.sin(a) * 0.72 * u,
        );
        put(
          true,
          point,
          normal,
          1.25 * u,
          j % 3 === 2 ? ROSE : MARIGOLD,
          j % 3 === 2 ? 1 : j % 2 ? 0 : 4,
          { shape: 0 },
        );
      }
      // A drape tied back beside it, inside the corner
      const drape = new THREE.Group();
      drape.position.set(x - sx * 0.95 * u, 0, z - sz * 0.95 * u);
      body.add(drape);
      turned(
        kit,
        drape,
        swag,
        [
          [0.95, TALL],
          [0.8, TALL - 3],
          [0.36, TALL - 5.6],
          [0.6, TALL - 8.4],
          [1.0, 0.25],
          [0.95, 0.05],
        ],
        0,
        14,
      );
      part(
        drape,
        new THREE.TorusGeometry(0.42 * u, 0.12 * u, 6, 16),
        gold,
        0,
        (TALL - 5.6) * u,
        0,
      ).rotation.x = Math.PI / 2;
    }
    for (let s = 0; s < 4; s++) {
      const beam = part(
        body,
        new THREE.BoxGeometry((WIDE * 2 + 1.2) * u, 0.5 * u, 0.6 * u),
        gold,
      );
      beam.position.set(
        s % 2 ? (s === 1 ? WIDE : -WIDE) * u : 0,
        (TALL + 0.5) * u,
        s % 2 ? 0 : (s === 0 ? WIDE : -WIDE) * u,
      );
      beam.rotation.y = s % 2 ? Math.PI / 2 : 0;
      // Swags of silk under the beam
      for (let j = -1; j <= 1; j++) {
        const one = part(
          body,
          new THREE.TorusGeometry(2.05 * u, 0.36 * u, 7, 18, Math.PI),
          swag,
        );
        one.position.copy(beam.position);
        one.position.y = (TALL + 0.3) * u;
        if (s % 2) one.position.z += j * 4.2 * u;
        else one.position.x += j * 4.2 * u;
        one.rotation.set(0, s % 2 ? Math.PI / 2 : 0, Math.PI, "YXZ");
        one.scale.set(1, 0.62, 1.4);
      }
    }
    const canopy = part(
      body,
      new THREE.ConeGeometry(
        (WIDE + 0.75) * Math.SQRT2 * u,
        4.6 * u,
        4,
        1,
        true,
      ),
      roof,
      0,
      (TALL + 3.0) * u,
      0,
    );
    canopy.rotation.y = Math.PI / 4;
    for (const [sx, sz] of corners) {
      // A gold line down each ridge of the canopy
      const ridge = new THREE.LineCurve3(
        new THREE.Vector3(0, (TALL + 5.3) * u, 0),
        new THREE.Vector3(
          sx * (WIDE + 0.75) * u,
          (TALL + 0.72) * u,
          sz * (WIDE + 0.75) * u,
        ),
      );
      part(body, new THREE.TubeGeometry(ridge, 1, 0.12 * u, 6), gold);
      part(
        body,
        new THREE.SphereGeometry(0.42 * u, 10, 8),
        metal,
        sx * (WIDE + 0.75) * u,
        (TALL + 0.75) * u,
        sz * (WIDE + 0.75) * u,
      );
    }
    turned(
      kit,
      body,
      metal,
      [
        [0, 0],
        [0.9, 0],
        [0.5, 0.5],
        [0.9, 1.1],
        [0.5, 1.8],
        [0.16, 2.3],
        [0, 3.4],
      ],
      TALL + 5.0,
      16,
    );

    // ---- Curtains of strung flowers down the two far sides
    for (const far of [0, 1]) {
      for (let j = 0; j < 9; j++) {
        const along = (-5.2 + j * 1.3) * u;
        const drop = 5 + (j % 2) + (j === 4 ? 1 : 0);
        for (let i = 0; i < drop + 2; i++) {
          const y = (TALL - 0.6 - i * 1.32) * u;
          if (far) point.set(along, y, -WIDE * u);
          else point.set(-WIDE * u, y, along);
          normal.set(far ? 0 : 1, 0.12, far ? 1 : 0);
          const last = i === drop + 1;
          const picture = last
            ? LEAF
            : ([MARIGOLD, JASMINE, ROSE][(i + j) % 3] as number);
          put(
            true,
            point,
            normal,
            (last ? 1.2 : 1.28) * u,
            picture,
            last
              ? 2
              : picture === ROSE
                ? j % 2
                  ? 1
                  : 3
                : picture === JASMINE
                  ? 4
                  : 0,
            {
              shape: picture === LEAF || picture === JASMINE ? 1 : 0,
              spin: last ? Math.PI : 0,
            },
          );
        }
      }
    }
    // ---- Garlands across the two near sides
    for (const near of [0, 1]) {
      for (let j = 0; j <= 12; j++) {
        const t = j / 12;
        const along = (-WIDE + 0.9 + t * (WIDE * 2 - 1.8)) * u;
        const y = (TALL - 0.9 - Math.sin(t * Math.PI) * 3.0) * u;
        if (near) point.set(along, y, (WIDE + 0.3) * u);
        else point.set((WIDE + 0.3) * u, y, along);
        normal.set(near ? 0 : 1, 0.2, near ? 1 : 0);
        put(
          true,
          point,
          normal,
          1.3 * u,
          j % 4 === 2 ? ROSE : MARIGOLD,
          j % 4 === 2 ? 1 : j % 2 ? 4 : 0,
          { shape: 0 },
        );
      }
    }

    // ---- Tall lamps alight at the front
    const flames: number[] = [];
    for (const s of [-1, 1]) {
      const lamp = new THREE.Group();
      lamp.position.set(
        across.x * s * 9.4 * u + toward.x * 3.4 * u,
        0,
        across.z * s * 9.4 * u + toward.z * 3.4 * u,
      );
      body.add(lamp);
      turned(
        kit,
        lamp,
        metal,
        [
          [0, 0],
          [1.5, 0],
          [1.6, 0.3],
          [0.7, 0.9],
          [0.4, 1.6],
          [0.7, 2.2],
          [0.34, 2.9],
          [0.32, 6.2],
          [0.7, 6.6],
          [1.7, 7.0],
          [1.8, 7.0],
          [1.8, 7.2],
          [0.6, 7.0],
          [0.3, 7.6],
          [0.5, 8.3],
          [0, 9.2],
        ],
        0,
        24,
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + FRONT;
        const fx = Math.cos(a) * 1.75 * u;
        const fz = Math.sin(a) * 1.75 * u;
        part(lamp, flameShape(0.3 * u), flame, fx, 7.75 * u, fz).castShadow =
          false;
        flames.push(lamp.position.x + fx, 7.8 * u, lamp.position.z + fz);
      }
    }
    const lit = halos(flames, 1.1 * u, 0xff_c0_60);
    body.add(lit.points);

    // ---- Flowers, leaves and petals across the floor
    fillFloor(kit, PROPS, 4.9 * u, 1.9 * u, (x, z, room) => {
      if (
        corners.some(
          ([sx, sz]) =>
            Math.hypot(x - sx * WIDE * u, z - sz * WIDE * u) < 1.5 * u,
        )
      )
        return;
      const pick = rand();
      const picture =
        pick < 0.34
          ? ROSE
          : pick < 0.62
            ? MARIGOLD
            : pick < 0.82
              ? JASMINE
              : LEAF;
      const flat = picture === LEAF || picture === JASMINE;
      point.set(x, flat ? 0.06 : 0.1, z);
      put(
        true,
        point,
        up,
        room * (flat ? 1.1 : 1.02),
        picture,
        picture === ROSE
          ? rand() < 0.6
            ? 1
            : 3
          : picture === MARIGOLD
            ? rand() < 0.6
              ? 0
              : 4
            : picture === LEAF
              ? 2
              : Math.floor(rand() * 5),
        { shape: flat ? 1 : 0, spin: rand() * 6 },
      );
    });

    // ---- Glossy beads round the dais
    kit.hang((i, radius) => {
      const a = i * 2.399_96 + 0.4;
      return new THREE.Vector3(
        Math.cos(a) * 4.0 * u,
        0.7 * u + radius,
        Math.sin(a) * 4.0 * u,
      );
    });

    // ---- Beside it: an urn of roses, a tray with two rings, a stack of gifts
    {
      const set = kit.prop(PROPS[0][0], PROPS[0][1], 0.2, 1.2);
      turned(
        kit,
        set,
        metal,
        [
          [0, 0],
          [1.2, 0],
          [1.2, 0.3],
          [0.5, 0.8],
          [1.7, 2.2],
          [1.9, 3.2],
          [1.3, 4.0],
          [1.6, 4.4],
          [1.3, 4.4],
          [0, 4.0],
        ],
        0,
        26,
        1,
      );
      const bloom = new THREE.IcosahedronGeometry(0.62, 1);
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4;
        const d = k < 7 ? 1.15 : 0.45;
        part(
          set,
          bloom,
          k % 3 ? velvet : swag,
          Math.cos(a) * d,
          k < 7 ? 4.7 : 5.3,
          Math.sin(a) * d,
        );
      }
      for (let k = 0; k < 5; k++) {
        const leaf = part(
          set,
          new THREE.SphereGeometry(0.5, 8, 6),
          green,
          Math.cos(k * 1.26) * 1.8,
          4.4,
          Math.sin(k * 1.26) * 1.8,
        );
        leaf.scale.set(1.3, 0.2, 0.6);
        leaf.rotation.y = -k * 1.26;
      }
    }
    {
      const set = kit.prop(PROPS[1][0], PROPS[1][1], 0.2, 1.2);
      part(
        set,
        new THREE.CylinderGeometry(2.6, 2.4, 0.3, 32),
        metal,
        0,
        0.15,
        0,
      );
      const pillow = part(
        set,
        new THREE.SphereGeometry(1.7, 20, 10),
        velvet,
        0,
        0.75,
        0,
      );
      pillow.scale.set(1, 0.36, 1);
      for (const [x, lean] of [
        [-0.5, 0.5],
        [0.5, -0.4],
      ] as const) {
        const ring = part(
          set,
          new THREE.TorusGeometry(0.62, 0.11, 10, 28),
          gold,
          x,
          1.62,
          0,
        );
        ring.rotation.set(Math.PI / 2 - 0.9, 0, lean);
      }
      part(set, new THREE.OctahedronGeometry(0.2), ivory, -0.62, 2.22, 0.2);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        part(
          set,
          new THREE.SphereGeometry(0.22, 8, 6),
          ivory,
          Math.cos(a) * 2.2,
          0.4,
          Math.sin(a) * 2.2,
        );
      }
    }
    {
      const set = kit.prop(PROPS[2][0], PROPS[2][1], 0.1, 1.15);
      const wraps = [velvet, swag, ivory];
      for (const [k, [x, y, z, w, h]] of (
        [
          [0, 0.8, 0, 3.4, 1.6],
          [0.2, 2.2, 0, 2.4, 1.2],
          [-0.1, 3.2, 0.1, 1.5, 0.9],
        ] as const
      ).entries()) {
        const box = new THREE.Group();
        box.position.set(x, y, z);
        box.rotation.y = k * 0.4;
        set.add(box);
        part(
          box,
          new THREE.BoxGeometry(w, h, w * 0.8),
          wraps[k] as THREE.Material,
        );
        part(box, new THREE.BoxGeometry(w * 1.02, h * 1.02, w * 0.14), gold);
        part(box, new THREE.BoxGeometry(w * 0.14, h * 1.02, w * 0.82), gold);
      }
      for (const lean of [-0.6, 0.6]) {
        const bow = part(
          set,
          new THREE.TorusGeometry(0.34, 0.1, 6, 14),
          gold,
          lean * 0.5,
          3.95,
          0.1,
        );
        bow.rotation.z = lean;
      }
    }

    // ---- The finder eyes: a rose from above inside each square
    for (const eye of kit.eyes) {
      const one = new THREE.Group();
      const head = part(
        one,
        new THREE.SphereGeometry(1.44, 20, 12),
        kit.eyeDark[0],
        0,
        0.6,
        0,
      );
      head.scale.y = 0.5;
      const heart = part(
        one,
        new THREE.SphereGeometry(0.62, 14, 10),
        kit.eyeDark[1],
        0,
        1.2,
        0,
      );
      heart.scale.y = 0.6;
      one.position.set(eye.x + 3.5 - half, 0.02, eye.y + 3.5 - half);
      kit.group.add(one);
    }

    // ---- The frame's things on the painted band
    const { frame } = kit;
    if (frameId === "zari") {
      bandRails(kit, gold, [0.04, 0.96], 0.12);
      for (const [x, z] of bandCorners(size)) {
        part(frame, new THREE.SphereGeometry(0.6, 16, 10), metal, x, 0.5, z);
      }
    } else if (frameId === "petals") {
      bandRails(kit, gold, [0.04, 0.96], 0.1);
      for (const [x, z] of bandCorners(size)) {
        const head = part(
          frame,
          new THREE.IcosahedronGeometry(0.75, 1),
          velvet,
          x,
          0.4,
          z,
        );
        head.scale.y = 0.6;
      }
    } else {
      // Marigold heads all round, a white bud between each pair
      const head = new THREE.IcosahedronGeometry(0.52, 1);
      const bud = new THREE.SphereGeometry(0.26, 8, 6);
      const orange = standard(0xf0_82_18, { roughness: 0.7 });
      const yellow = standard(0xf6_c2_1e, { roughness: 0.7 });
      for (const [i, p] of bandRing(size, 0.74, 0.5, 0).entries()) {
        if (i % 3 === 2) part(frame, bud, ivory, p.x, 0.22, p.z);
        else
          part(frame, head, i % 3 ? yellow : orange, p.x, 0.3, p.z).scale.y =
            0.62;
      }
    }

    return kit.finish({
      palettes: PALETTES,
      side,
      trim,
      top: 23 * u,
      eyePiece: (cell) => ({
        picture: (cell.x + cell.y) % 2 ? MARIGOLD : ROSE,
        colour: (cell.x + cell.y) % 2 ? 4 : 1,
        shape: 0,
      }),
      recolour(p) {
        floor.color.setHex(p.floor);
        metal.color.setHex(p.metal);
        roof.color.setHex(p.drapes[0]);
        swag.color.setHex(p.drapes[1]);
        velvet.color.setHex(p.trim);
        trim.color.setHex(p.trim);
      },
      onLight(light, time, left) {
        const flicker = motion
          ? 0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1)
          : 1;
        flame.emissiveIntensity = (GLOW[light] ?? GLOW.day) * flicker * left;
        lit.material.opacity = (HALO[light] ?? 0.3) * flicker * left;
      },
    });
  },
};
