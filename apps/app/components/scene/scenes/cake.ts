import * as THREE from "three";
import type { LightId } from "../catalog";
import { accentCells, finderOrigins } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import {
  clothTexture,
  frameFlowers,
  frameMacarons,
  frameRibbon,
} from "./cake-frames";
import { paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Celebration cake: a tall tiered cake on a damask tablecloth. Its bottom
 * tier is a square under the whole code; round tiers climb from it to
 * sparkler candles on top. From straight above, every dark module is a
 * thin square of chocolate glaze (some with a berry, a truffle, a shard or
 * a curl on it, all dark) and the icing is the light ones. The finder eyes
 * are three chocolate boxes perched on the bottom tier's corners; the rims
 * carry pearls over light modules and drips of glaze under dark ones.
 */

interface CakePalette {
  /** Pale sugar pieces on light modules (still light from above) */
  sugars: number[];
  /** The dark tops: glaze and what sits on it (lightness ≤ 0.3) */
  darks: number[];
  icing: number;
  ribbon: number;
  /** The tiers' sides (light; never seen from above) */
  sides: number[];
}

const PALETTES: Record<string, CakePalette> = {
  mixed: {
    darks: [0x3b_24_18, 0x5a_14_24, 0x1f_25_50, 0x1f_3a_22, 0x2a_16_12],
    icing: 0xfa_f3_ea,
    sides: [0xf7_d6_de, 0xd6_ef_e2, 0xf6_e8_b8, 0xe6_dc_f6],
    ribbon: 0xc0_56_6a,
    sugars: [0xf7_d6_de, 0xf6_e3_b0, 0xcf_ec_dd, 0xd3_e2_f6, 0xff_ff_ff],
  },
  chocolate: {
    darks: [0x3b_24_18, 0x2e_1b_12, 0x45_2a_1c, 0x24_14_0e],
    icing: 0xfb_f6_ee,
    sides: [0xf3_e6_d2, 0xee_dc_c4, 0xf6_ee_e2],
    ribbon: 0x9a_6a_2a,
    sugars: [0xf6_e6_c8, 0xff_ff_ff, 0xf0_dc_b8],
  },
  berry: {
    darks: [0x5a_14_24, 0x4a_10_1e, 0x63_1a_2c, 0x3d_10_1c],
    icing: 0xfc_f1_f2,
    sides: [0xf7_d0_da, 0xfa_e0_e6, 0xf4_c4_d0],
    ribbon: 0xb8_2a_4a,
    sugars: [0xfb_dd_e6, 0xff_ff_ff, 0xf7_c6_d4],
  },
  blueberry: {
    darks: [0x1f_25_50, 0x19_1f_44, 0x26_2c_5c, 0x15_1a_38],
    icing: 0xf3_f4_fb,
    sides: [0xdf_dc_f4, 0xd6_e2_f6, 0xe8_e2_f8],
    ribbon: 0x3a_4a_9a,
    sugars: [0xdc_e6_f8, 0xff_ff_ff, 0xe6_dc_f6],
  },
  pistachio: {
    darks: [0x1f_3a_22, 0x1a_33_1e, 0x25_42_26, 0x16_2c_19],
    icing: 0xf7_f8_ee,
    sides: [0xdc_ee_d6, 0xe8_f2_d8, 0xd2_ea_dc],
    ribbon: 0x4a_7a_3a,
    sugars: [0xe2_f2_dc, 0xff_ff_ff, 0xf2_ee_c8],
  },
  noir: {
    darks: [0x1e_1b_1c, 0x26_22_22, 0x18_16_17, 0x2c_26_24],
    icing: 0xf8_f3_e8,
    sides: [0xf3_ee_e2, 0xee_e6_d6, 0xf6_f2_ea],
    ribbon: 0xb0_8a_3a,
    sugars: [0xf2_e2_b4, 0xff_ff_ff, 0xee_dc_a8],
  },
};

/** The candles' glow, by light. */
const GLOW: Record<LightId, number> = { day: 2.4, golden: 6, night: 13 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/**
 * Poured chocolate: soft ripples and a few swirls, never lighter than the
 * glaze's own colour (a dark module stays dark).
 */
function chocolateTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#e4e4e4";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      const y = rand() * 256;
      const amp = 4 + rand() * 8;
      const tone = 190 + Math.round(rand() * 65);
      context.strokeStyle = `rgba(${tone},${tone},${tone},0.6)`;
      context.lineWidth = 2 + rand() * 5;
      context.beginPath();
      for (let x = -10; x <= 266; x += 8) {
        const yy = y + Math.sin(x / (18 + i) + i) * amp;
        if (x === -10) {
          context.moveTo(x, yy);
        } else {
          context.lineTo(x, yy);
        }
      }
      context.stroke();
    }
    for (let i = 0; i < 8; i++) {
      context.strokeStyle = "rgba(255,255,255,0.5)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(
        rand() * 256,
        rand() * 256,
        8 + rand() * 18,
        0,
        Math.PI * (1 + rand()),
      );
      context.stroke();
    }
  });
}

/**
 * Fondant: smooth sugar paste with a soft satin play of light and a few
 * faint smoothing marks (tinted by the material; light values only).
 */
function fondantTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#f4f4f4";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 20 + rand() * 60;
      const glow = context.createRadialGradient(x, y, 0, x, y, r);
      const light = rand() < 0.5;
      glow.addColorStop(
        0,
        light ? "rgba(255,255,255,0.45)" : "rgba(200,200,200,0.12)",
      );
      glow.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = glow;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Faint smoothing marks
    context.strokeStyle = "rgba(255,255,255,0.35)";
    for (let i = 0; i < 10; i++) {
      context.lineWidth = 1 + rand() * 2;
      context.beginPath();
      const y = rand() * 256;
      context.moveTo(0, y);
      context.bezierCurveTo(
        80,
        y + (rand() - 0.5) * 20,
        170,
        y + (rand() - 0.5) * 20,
        256,
        y,
      );
      context.stroke();
    }
  });
}

/** A fine woven cloth (light values only; plain under the code). */
function linenTexture(): THREE.CanvasTexture {
  return paintTexture(64, 64, (context) => {
    context.fillStyle = "#f7f1e8";
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = "rgba(160,130,100,0.08)";
    for (let i = 0; i < 64; i += 4) {
      context.fillRect(i, 0, 1, 64);
      context.fillRect(0, i, 64, 1);
    }
  });
}

export const cake: SceneDefinition = {
  id: "cake",
  limits: { maxW: 1, maxH: 1 },
  angled: { yaw: 45, pitch: 28, fov: 22, zoom: 1, targetY: 0 },
  sun: { azimuth: -50, elevation: 40, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.5 },
  sky: { top: 0xee_eb_e6, horizon: 0xfa_f8_f5 },
  ground: 0xfa_f3_ea,
  snow: 0,
  hero: {
    ao: { intensity: 0.75, radius: 0.6 },
    environment: 0.42,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.6, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice }) {
    const fondant = fondantTexture(rand);
    const icingMap = fondant.clone();
    icingMap.repeat.set(3, 3);
    // The icing on top: smooth, a hair of satin (it is the light modules)
    const icing = standard(0xff_fa_f2, { map: icingMap, roughness: 0.6 });
    const sideMap = fondant.clone();
    sideMap.repeat.set(6, 1);
    const cloth = standard(0xff_ff_ff, {
      map: clothTexture(size, rand),
      roughness: 0.92,
    });
    const sides = [0, 1, 2, 3].map(() =>
      standard(0xf7_d6_de, { map: sideMap, roughness: 0.55 }),
    );
    // Poured chocolate with a soft sheen: a thin clear coat over a matte
    // base, so the top light leaves a gentle highlight, not a grey mirror
    const chocolate = chocolateTexture(rand);
    chocolate.repeat.set(0.5, 0.5);
    const darks = [0, 1, 2, 3, 4].map(
      () =>
        new THREE.MeshPhysicalMaterial({
          color: 0x3b_24_18,
          map: chocolate,
          roughness: 0.58,
          envMapIntensity: 0.35,
          clearcoat: 0.3,
          clearcoatRoughness: 0.45,
        }),
    );
    const sugars = [0, 1, 2, 3, 4].map(() =>
      standard(0xf7_d6_de, { roughness: 0.45 }),
    );
    const ribbon = new THREE.MeshPhysicalMaterial({
      color: 0xc0_56_6a,
      roughness: 0.42,
      sheen: 1,
      sheenColor: new THREE.Color(0xff_e0_e8),
      sheenRoughness: 0.3,
    });
    const gold = standard(0xd6_b0_5a, { metalness: 0.75, roughness: 0.3 });
    const pearl = standard(0xff_fb_f4, { roughness: 0.25 });
    // Glossy accents: deep berries on dark modules, bright dragées and
    // pastel macarons on light ones (in tone with their module)
    const glint = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.3,
        clearcoat: 0.65,
        clearcoatRoughness: 0.35,
      });
    const glintsDark = [0xa0_18_28, 0x28_3c_8a, 0x5a_1a_6a].map(glint);
    const glintsLight = [0xf2_c1_4e, 0xf4_a6_c6, 0x9e_e0_c4, 0xc8_b4_f0].map(
      glint,
    );
    const wax = standard(0xfb_f4_e6, { roughness: 0.5 });
    const flame = new THREE.MeshStandardMaterial({
      color: 0xff_e6_b0,
      emissive: 0xff_b0_50,
      emissiveIntensity: 6,
    });
    const spark = new THREE.MeshStandardMaterial({
      color: 0xff_f4_d0,
      emissive: 0xff_e0_90,
      emissiveIntensity: 8,
    });
    const linen = linenTexture();
    linen.repeat.set(tileHalf(size), tileHalf(size));
    const side = standard(0xff_ff_ff, { map: linen, roughness: 0.95 });

    const group = new THREE.Group();
    const half = size / 2;
    const reserved = dark.map((row) => row.map(() => false));
    const finders = finderOrigins(size);
    for (const f of finders) {
      for (let y = f.y; y < f.y + 7; y++) {
        for (let x = f.x; x < f.x + 7; x++) {
          reserved[y][x] = true;
        }
      }
    }

    // The bottom tier is a square cake under the whole code; the three
    // finder eyes are chocolate boxes perched on its corners. The round
    // tiers above stand where the largest round fits clear of the boxes.
    const finderBoxes = finders.map((f) => ({
      x0: f.x - half - 0.45,
      x1: f.x + 8 - half + 0.45,
      z0: f.y - half - 0.45,
      z1: f.y + 8 - half + 0.45,
    }));
    let centre = { x: 0, z: 0 };
    let bottom = 3.2;
    for (let cx = -half / 2; cx <= half / 2; cx += 0.5) {
      for (let cz = -half / 2; cz <= half / 2; cz += 0.5) {
        let r = half - Math.max(Math.abs(cx), Math.abs(cz)) - 0.6;
        for (const b of finderBoxes) {
          const dx = Math.max(b.x0 - cx, 0, cx - b.x1);
          const dz = Math.max(b.z0 - cz, 0, cz - b.z1);
          r = Math.min(r, Math.hypot(dx, dz));
        }
        if (r > bottom + 0.01) {
          bottom = r;
          centre = { x: cx, z: cz };
        }
      }
    }
    const shares = [1, 0.74, 0.5, 0.3].slice(0, bottom > 9 ? 4 : 3);
    const radii = shares.map((k) => bottom * k);
    // Tall: the cake is the hero
    const baseHeight = Math.min(5.5, Math.max(2.2, size * 0.1));
    const heights = radii.map((_, i) => baseHeight * 0.9 ** (i + 1));
    const base = baseHeight;
    const tops: number[] = [];
    radii.forEach((_, i) => {
      tops.push((i === 0 ? base : tops[i - 1]) + heights[i]);
    });
    const surfaceAt = (x: number, z: number) => {
      const r = Math.hypot(x - centre.x, z - centre.z);
      for (let i = radii.length - 1; i >= 0; i--) {
        if (r < radii[i]) {
          return tops[i];
        }
      }
      return Math.abs(x) <= half && Math.abs(z) <= half ? base : 0;
    };
    const maxIn = (x0: number, z0: number) => {
      let m = 0;
      let lo = Number.POSITIVE_INFINITY;
      for (let i = 0; i <= 4; i++) {
        for (let j = 0; j <= 4; j++) {
          const h = surfaceAt(
            Math.min(half - 1e-3, Math.max(-half + 1e-3, x0 + i / 4)),
            Math.min(half - 1e-3, Math.max(-half + 1e-3, z0 + j / 4)),
          );
          m = Math.max(m, h);
          lo = Math.min(lo, h);
        }
      }
      return { hi: m, lo };
    };
    const isDarkAt = (x: number, z: number) => {
      const mx = Math.floor(x + half);
      const mz = Math.floor(z + half);
      return dark[mz]?.[mx] === true;
    };
    /** Light all round a point (a bead there touches no dark module). */
    const clearAt = (x: number, z: number, margin: number) =>
      !(
        isDarkAt(x - margin, z - margin) ||
        isDarkAt(x + margin, z - margin) ||
        isDarkAt(x - margin, z + margin) ||
        isDarkAt(x + margin, z + margin)
      );
    /**
     * A drip of chocolate down a tier's side: a flat shape on the face, a
     * hair out from it (upright: nothing of it shows from straight above).
     */
    const drip = (material: THREE.Material, width: number, length: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-width / 2, 0);
      shape.lineTo(width / 2, 0);
      shape.lineTo(width / 2, -length * 0.55);
      shape.absarc(0, -length * 0.55, width / 2, 0, Math.PI, true);
      shape.lineTo(-width / 2, 0);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), material);
      mesh.userData.upright = true;
      return mesh;
    };

    // The bottom tier: a square of fondant under the whole code, a ribbon
    // round its foot; pearls along its rim over light modules and drips of
    // chocolate down its sides under dark ones (all flush)
    const square = new THREE.Mesh(new THREE.BoxGeometry(size, base, size), [
      sides[0],
      sides[0],
      icing,
      icing,
      sides[0],
      sides[0],
    ]);
    square.position.y = base / 2;
    group.add(cast(square));
    for (let s = 0; s < 4; s++) {
      const face = new THREE.Group();
      face.rotation.y = (s * Math.PI) / 2;
      const band = new THREE.Mesh(
        new THREE.PlaneGeometry(size, base * 0.14),
        ribbon,
      );
      band.position.set(0, base * 0.1, half + 0.004);
      band.userData.upright = true;
      face.add(band);
      group.add(face);
    }
    for (let i = 0; i < size; i++) {
      // Along each edge: module i of the top row, the right column, the
      // bottom row and the left column, and where its outer edge lies
      for (const [mx, my, ox, oz, angle] of [
        [i, 0, i - half + 0.5, -half, Math.PI],
        [size - 1, i, half, i - half + 0.5, Math.PI / 2],
        [i, size - 1, i - half + 0.5, half, 0],
        [0, i, -half, i - half + 0.5, -Math.PI / 2],
      ] as const) {
        if (reserved[my][mx]) {
          continue;
        }
        const nx = Math.round(Math.sin(angle));
        const nz = Math.round(Math.cos(angle));
        if (dark[my][mx]) {
          const d = drip(
            darks[(mx * 7 + my * 3) % darks.length],
            0.62,
            0.35 + rand() * 0.55,
          );
          d.position.set(ox + nx * 0.004, base + 0.12, oz + nz * 0.004);
          d.rotation.y = angle;
          group.add(d);
        } else {
          for (const t of [-0.3, 0, 0.3]) {
            const bx = ox - nx * 0.12 + (nz !== 0 ? t : 0);
            const bz = oz - nz * 0.12 + (nx !== 0 ? t : 0);
            if (!clearAt(bx, bz, 0.1)) {
              continue;
            }
            const bead = new THREE.Mesh(
              new THREE.SphereGeometry(0.075, 8, 6),
              pearl,
            );
            bead.position.set(bx, base + 0.03, bz);
            group.add(bead);
          }
        }
      }
    }

    // The round tiers
    radii.forEach((r, i) => {
      const floor = i === 0 ? base : tops[i - 1];
      const tier = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, heights[i], 96),
        [sides[(i + 1) % sides.length], icing, icing],
      );
      tier.position.set(centre.x, floor + heights[i] / 2, centre.z);
      group.add(cast(tier));
      // A ribbon round the tier's foot (upright, unseen from above)
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(
          r + 0.004,
          r + 0.004,
          heights[i] * 0.14,
          96,
          1,
          true,
        ),
        ribbon,
      );
      band.position.set(centre.x, floor + heights[i] * 0.1, centre.z);
      band.userData.upright = true;
      group.add(band);
      // Round the rim: pearls where the icing is light, drips where the
      // module under the rim is dark (the glaze runs over the edge)
      const count = Math.round((Math.PI * 2 * r) / 0.24);
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2;
        const bx = centre.x + Math.cos(a) * (r - 0.1);
        const bz = centre.z + Math.sin(a) * (r - 0.1);
        if (clearAt(bx, bz, 0.1)) {
          const bead = new THREE.Mesh(
            new THREE.SphereGeometry(0.075, 8, 6),
            pearl,
          );
          bead.position.set(bx, tops[i] + 0.03, bz);
          group.add(bead);
        } else if (
          k % 3 === 0 &&
          isDarkAt(
            centre.x + Math.cos(a) * (r - 0.05),
            centre.z + Math.sin(a) * (r - 0.05),
          )
        ) {
          const d = drip(darks[k % darks.length], 0.5, 0.3 + rand() * 0.6);
          d.position.set(
            centre.x + Math.cos(a) * (r + 0.006),
            tops[i] + 0.12,
            centre.z + Math.sin(a) * (r + 0.006),
          );
          d.rotation.y = Math.PI / 2 - a;
          group.add(d);
        }
      }
      // Drapes of icing down the side: piped swags lying on the face (a
      // round swag poked a hairline past the rim, a light arc across the
      // dark modules below it from straight above)
      const swags = Math.round((Math.PI * 2 * r) / 1.1);
      for (let k = 0; k < swags; k++) {
        const a = (k / swags) * Math.PI * 2;
        const swag = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.44, 18, 1, Math.PI, Math.PI),
          icing,
        );
        swag.position.set(
          centre.x + Math.cos(a) * (r + 0.006),
          floor + heights[i] * 0.74,
          centre.z + Math.sin(a) * (r + 0.006),
        );
        swag.rotation.y = Math.PI / 2 - a;
        swag.userData.upright = true;
        group.add(swag);
      }
    });

    // The surfaces (largest first): the square tier, then each round one
    const levels = [
      { r: Number.POSITIVE_INFINITY, y: base },
      ...radii.map((r, i) => ({ r, y: tops[i] })),
    ];
    /** A module's square cut to a round about the cake's centre (convex: Sutherland–Hodgman). */
    const clipSquare = (
      x0: number,
      z0: number,
      r: number,
    ): [number, number][] => {
      let poly: [number, number][] = [
        [x0, z0],
        [x0 + 1, z0],
        [x0 + 1, z0 + 1],
        [x0, z0 + 1],
      ];
      if (!Number.isFinite(r)) {
        return poly;
      }
      const sides = 96;
      for (let k = 0; k < sides && poly.length > 0; k++) {
        const a0 = (k / sides) * Math.PI * 2;
        const a1 = ((k + 1) / sides) * Math.PI * 2;
        const ax = centre.x + Math.cos(a0) * r;
        const az = centre.z + Math.sin(a0) * r;
        const bx = centre.x + Math.cos(a1) * r;
        const bz = centre.z + Math.sin(a1) * r;
        const inside = ([px, pz]: [number, number]) =>
          (bx - ax) * (pz - az) - (bz - az) * (px - ax) >= 0;
        const next: [number, number][] = [];
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i];
          const q = poly[(i + 1) % poly.length];
          const pin = inside(p);
          const qin = inside(q);
          if (pin) {
            next.push(p);
          }
          if (pin !== qin) {
            const d1 = (bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax);
            const d2 = (bx - ax) * (q[1] - az) - (bz - az) * (q[0] - ax);
            const t = d1 / (d1 - d2);
            next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
          }
        }
        poly = next;
      }
      return poly;
    };

    // Every dark module: a square of chocolate glaze from the surface below
    // to just above the highest one, with something dark on it
    const pieces = [0, 1, 2, 3];
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`cake-accents:${size}`)),
      (x, y) => !reserved[y][x],
    );
    const accentAt = new Map(accents.map((a, i) => [`${a.x},${a.y}`, i]));
    group.userData.accentCount = accents.length;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!dark[y][x] || reserved[y][x]) {
          continue;
        }
        const x0 = x - half;
        const z0 = y - half;
        const { hi, lo } = maxIn(x0, z0);
        // A thin pour of glaze
        const topY = hi + 0.1;
        const glazeMaterial = darks[(x * 7 + y * 3) % darks.length];
        if (hi - lo < 0.01) {
          const glaze = new THREE.Mesh(
            new THREE.BoxGeometry(1, 0.12, 1),
            glazeMaterial,
          );
          glaze.position.set(x0 + 0.5, lo + 0.05, z0 + 0.5);
          group.add(cast(glaze));
        } else {
          // Across a tier's edge: a tile on each surface the module
          // touches, cut to that surface's round (the lower ones run on
          // under the tier above, unseen), so from above it is all dark
          for (const level of levels) {
            const polygon = clipSquare(x0, z0, level.r);
            if (polygon.length < 3) {
              continue;
            }
            const shape = new THREE.Shape(
              polygon.map(([px, pz]) => new THREE.Vector2(px, -pz)),
            );
            const tile = new THREE.Mesh(
              new THREE.ExtrudeGeometry(shape, {
                depth: 0.12,
                bevelEnabled: false,
              }),
              glazeMaterial,
            );
            tile.geometry.rotateX(-Math.PI / 2);
            tile.position.y = level.y - 0.02;
            group.add(cast(tile));
          }
        }
        const accent = accentAt.get(`${x},${y}`);
        if (accent !== undefined) {
          // An accent: one glossy deep berry, about half a module across
          const berry = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 16, 12),
            glintsDark[accent % glintsDark.length],
          );
          berry.position.set(x0 + 0.5, topY + 0.24, z0 + 0.5);
          berry.userData.accent = true;
          group.add(cast(berry));
          const leaf = new THREE.Mesh(
            new THREE.ConeGeometry(0.1, 0.12, 5),
            darks[3 % darks.length],
          );
          leaf.position.set(x0 + 0.5, topY + 0.55, z0 + 0.5);
          leaf.userData.accent = true;
          group.add(leaf);
          continue;
        }
        // About half the glaze is plain and glossy; the rest carries a
        // small dark piece, turned at random
        if (rand() < 0.5) {
          continue;
        }
        const kind = pieces[Math.floor(rand() * pieces.length)];
        const material = darks[Math.floor(rand() * darks.length)];
        const px = x0 + 0.5 + (rand() - 0.5) * 0.12;
        const pz = z0 + 0.5 + (rand() - 0.5) * 0.12;
        if (kind === 0) {
          // A berry
          const berry = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.24, 1),
            material,
          );
          berry.position.set(px, topY + 0.2, pz);
          group.add(cast(berry));
        } else if (kind === 1) {
          // A truffle
          const truffle = new THREE.Mesh(
            new THREE.SphereGeometry(0.26, 14, 10),
            material,
          );
          truffle.scale.set(1, 0.8, 1);
          truffle.position.set(px, topY + 0.18, pz);
          group.add(cast(truffle));
        } else if (kind === 2) {
          // A shard of chocolate, lying almost flat, turned at random
          const shard = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.05, 0.34),
            material,
          );
          shard.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI, 0.12);
          shard.position.set(px, topY + 0.06, pz);
          group.add(cast(shard));
        } else {
          // A chocolate curl
          const curl = new THREE.Mesh(
            new THREE.TorusGeometry(0.2, 0.07, 6, 14, Math.PI * 1.6),
            material,
          );
          curl.rotation.set(Math.PI / 2, 0, rand() * 6);
          curl.position.set(px, topY + 0.08, pz);
          group.add(cast(curl));
        }
      }
    }

    // The finder eyes: chocolate boxes perched on the bottom tier's corners
    // (a dark rim, a cream liner, a dark stack of truffles in the middle)
    finders.forEach((f, i) => {
      const ox = f.x - half;
      const oz = f.y - half;
      const cx = ox + 3.5;
      const cz = oz + 3.5;
      const rimMaterial = darks[i % darks.length];
      for (const [x, z, w, d] of [
        [cx, oz + 0.5, 7, 1],
        [cx, oz + 6.5, 7, 1],
        [ox + 0.5, cz, 1, 5],
        [ox + 6.5, cz, 1, 5],
      ]) {
        group.add(
          cast(
            new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, d), rimMaterial)
              .translateX(x)
              .translateY(base + 0.31)
              .translateZ(z),
          ),
        );
      }
      const liner = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 5), icing);
      liner.position.set(cx, base + 0.03, cz);
      group.add(liner);
      group.add(
        cast(
          new THREE.Mesh(new THREE.BoxGeometry(3, 0.34, 3), rimMaterial)
            .translateX(cx)
            .translateY(base + 0.17)
            .translateZ(cz),
        ),
      );
      for (const [dx, dz] of [
        [-0.75, -0.75],
        [0.75, -0.75],
        [-0.75, 0.75],
        [0.75, 0.75],
      ]) {
        const truffle = new THREE.Mesh(
          new THREE.SphereGeometry(0.62, 14, 10),
          darks[(i + 1) % darks.length],
        );
        truffle.scale.set(1, 0.8, 1);
        truffle.position.set(cx + dx, base + 0.62, cz + dz);
        group.add(cast(truffle));
      }
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 14, 10),
        darks[(i + 2) % darks.length],
      );
      crown.position.set(cx, base + 1.15, cz);
      group.add(cast(crown));
    });

    // Sugar accents on some light modules (pearls and pale macarons), away
    // from the finder eyes and the timing lines
    const placed: { x: number; z: number }[] = [];
    const cap = Math.round(size * 0.9);
    for (let y = 8; y < size - 8 && placed.length < cap; y++) {
      for (let x = 8; x < size && placed.length < cap; x++) {
        if (
          dark[y][x] ||
          reserved[y][x] ||
          accentAt.has(`${x},${y}`) ||
          x === 6 ||
          y === 6 ||
          rand() > 0.08
        ) {
          continue;
        }
        const wx = x - half + 0.5;
        const wz = y - half + 0.5;
        if (placed.some((p) => Math.hypot(p.x - wx, p.z - wz) < 2.2)) {
          continue;
        }
        placed.push({ x: wx, z: wz });
        const h = surfaceAt(wx, wz);
        const material = sugars[Math.floor(rand() * sugars.length)];
        if (rand() < 0.5) {
          const bead = new THREE.Mesh(
            new THREE.SphereGeometry(0.13, 10, 8),
            pearl,
          );
          bead.position.set(wx, h + 0.12, wz);
          group.add(bead);
        } else {
          for (const dy of [0.06, 0.2]) {
            const shell = new THREE.Mesh(
              new THREE.CylinderGeometry(0.2, 0.21, 0.1, 14),
              material,
            );
            shell.position.set(wx, h + dy, wz);
            group.add(cast(shell));
          }
        }
      }
    }

    // The light accents: a bright glossy dragée or a small pastel macaron
    for (const [i, a] of accents.entries()) {
      if (a.dark) {
        continue;
      }
      const wx = a.x - half + 0.5;
      const wz = a.y - half + 0.5;
      const h = surfaceAt(wx, wz);
      const material = glintsLight[i % glintsLight.length];
      if (i % 3 === 0) {
        for (const dy of [0.07, 0.25]) {
          const shell = new THREE.Mesh(
            new THREE.CylinderGeometry(0.27, 0.29, 0.13, 18),
            material,
          );
          shell.position.set(wx, h + dy, wz);
          shell.userData.accent = true;
          group.add(cast(shell));
        }
        const fill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.25, 0.06, 18),
          pearl,
        );
        fill.position.set(wx, h + 0.16, wz);
        fill.userData.accent = true;
        group.add(fill);
      } else {
        const dragee = new THREE.Mesh(
          new THREE.SphereGeometry(0.27, 16, 12),
          material,
        );
        dragee.scale.set(1, 0.78, 1);
        dragee.position.set(wx, h + 0.2, wz);
        dragee.userData.accent = true;
        group.add(cast(dragee));
      }
    }

    // Sparkler candles on the top tier, on light modules near the middle
    const candleTops: THREE.Vector3[] = [];
    const topR = radii.at(-1) ?? 1;
    const spots: [number, number][] = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const wx = x - half + 0.5;
        const wz = y - half + 0.5;
        if (
          !dark[y][x] &&
          Math.hypot(wx - centre.x, wz - centre.z) < topR - 0.6
        ) {
          spots.push([wx, wz]);
        }
      }
    }
    spots.sort(
      (a, b) =>
        Math.hypot(a[0] - centre.x, a[1] - centre.z) -
        Math.hypot(b[0] - centre.x, b[1] - centre.z),
    );
    for (const [wx, wz] of spots.slice(0, 5)) {
      const base = surfaceAt(wx, wz);
      const height = 0.9 + rand() * 0.35;
      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, height, 10),
        wax,
      );
      candle.position.set(wx, base + height / 2, wz);
      group.add(cast(candle));
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.063, height * 0.94, 10, 1, true),
        sugars[0],
      );
      stripe.position.copy(candle.position);
      stripe.scale.set(1, 1, 1);
      stripe.userData.upright = true;
      group.add(stripe);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), flame);
      fire.position.set(wx, base + height + 0.09, wz);
      group.add(fire);
      candleTops.push(new THREE.Vector3(wx, base + height + 0.1, wz));
      // Sparks round the flame
      for (let k = 0; k < 5; k++) {
        const bit = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.022, 0),
          spark,
        );
        bit.position.set(
          wx + (rand() - 0.5) * 0.3,
          base + height + 0.12 + rand() * 0.25,
          wz + (rand() - 0.5) * 0.3,
        );
        group.add(bit);
      }
    }

    // The tile and its frame
    const tile = tileHalf(size);
    group.add(createTile({ floor: cloth, half: tile, side, trim: ribbon }));
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "macarons";
    const frameContext = {
      flame,
      frame,
      gold,
      pastels: sides,
      pearl,
      rand,
      ribbon,
      size,
      wax,
    };
    if (frameId === "ribbon") {
      frameRibbon(frameContext);
    } else if (frameId === "flowers") {
      frameFlowers(frameContext);
    } else {
      frameMacarons(frameContext);
    }
    group.add(frame);

    const top = new THREE.Vector3(centre.x, (tops.at(-1) ?? 3) + 1.6, centre.z);
    const framePoints: THREE.Vector3[] = [top];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      framePoints.push(
        new THREE.Vector3(sx * tile, 0.6, sz * tile),
        new THREE.Vector3(sx * tile, -SLAB, sz * tile),
      );
    }
    group.userData.framePoints = framePoints;
    group.userData.radius = tile * Math.SQRT2;
    group.userData.faceRadius = tile;
    group.userData.heightAt = surfaceAt;

    let glow = GLOW[(choice?.light as LightId) ?? "night"] ?? GLOW.night;
    let fade = 1;
    const apply = (time: number) => {
      const flicker =
        0.88 + 0.08 * Math.sin(time * 7.3) + 0.04 * Math.sin(time * 13.1);
      flame.emissiveIntensity = glow * fade * flicker;
      spark.emissiveIntensity =
        glow * 1.4 * fade * (0.6 + 0.4 * Math.abs(Math.sin(time * 9)));
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      const palette = PALETTES[options.colour] ?? PALETTES.mixed;
      darks.forEach((m, i) => {
        m.color.setHex(palette.darks[i % palette.darks.length]);
      });
      sides.forEach((m, i) => {
        m.color.setHex(palette.sides[i % palette.sides.length]);
      });
      sugars.forEach((m, i) => {
        m.color.setHex(palette.sugars[i % palette.sugars.length]);
      });
      icing.color.setHex(palette.icing);
      ribbon.color.setHex(palette.ribbon);
      glow = GLOW[options.light] ?? GLOW.night;
      apply(0);
    };
    group.userData.applyOptions({
      colour: choice?.colour ?? "mixed",
      light: (choice?.light as LightId) ?? "night",
    });
    group.userData.onTurn = (t: number) => {
      fade = 1 - 0.6 * Math.min(1, Math.max(0, (t - 0.35) / 0.6));
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};
