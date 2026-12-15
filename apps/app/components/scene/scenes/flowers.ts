import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { frameHedge, framePetals, frameTrellis } from "./flowers-frames";
import { drapedMat, drawHeightfield, groundAt, largestRound } from "./ground";
import { paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Flower dome: a big dome of blooms (peonies, roses, hydrangeas,
 * ranunculus) rising from a square stone planter that spans the code,
 * with two glowing butterflies over the top. From straight above, the dark
 * modules are deep blooms on dark leaves and the light ones are pale
 * petals: every module's square is one tone. The finder eyes are three
 * square planters perched on the planter's corners, each with a dark
 * clipped ball in it. At an angle the leaves under the deep blooms are the
 * pale petal carpet (they turn dark as the code faces you), so no square
 * edges show: only blooms of many heights.
 */

interface FlowerPalette {
  /** Pale petals: the carpet and the pale blooms (light) */
  carpet: number;
  /** Deep blooms on dark modules (lightness at most 0.3) */
  deep: number[];
  /** The planters' walls round the finder eyes (dark) */
  planter: number;
  /** Pale blooms on light modules (light) */
  pale: number[];
  /** The stone planter's sides (seen at an angle only) */
  stone: number;
}

const PALETTES: Record<string, FlowerPalette> = {
  mixed: {
    deep: [0x7a_10_2a, 0x4a_1a_5e, 0x1e_3a_6a, 0x8a_1e_3a, 0x2a_4a_22],
    pale: [0xfb_e6_ec, 0xf6_f0_ff, 0xff_f4_dc, 0xe8_f6_ee, 0xfd_ee_e0],
    carpet: 0xfb_f4_ee,
    planter: 0x2c_2a_30,
    stone: 0xe4_dd_d2,
  },
  rose: {
    deep: [0x8a_10_2c, 0x6a_0e_22, 0x9a_1c_3a, 0x5a_12_24],
    pale: [0xfc_e2_ea, 0xfb_ee_f2, 0xf8_dc_e4, 0xff_f2_f0],
    carpet: 0xfd_f2_f2,
    planter: 0x3a_20_26,
    stone: 0xee_dc_d8,
  },
  lilac: {
    deep: [0x4a_1a_5e, 0x3a_1a_58, 0x5c_22_6e, 0x2c_22_5a],
    pale: [0xee_e6_fb, 0xf6_f0_ff, 0xe8_e4_f8, 0xfb_f4_ff],
    carpet: 0xf8_f4_fd,
    planter: 0x2a_26_3a,
    stone: 0xe2_de_ea,
  },
  sunset: {
    deep: [0x8a_2a_12, 0x7a_1a_10, 0x6a_2a_0e, 0x8e_3a_10],
    pale: [0xff_ee_d8, 0xff_f4_dc, 0xfd_e6_d0, 0xff_f0_e4],
    carpet: 0xff_f6_ea,
    planter: 0x3a_26_1c,
    stone: 0xee_e0_cc,
  },
  meadow: {
    deep: [0x1e_4a_2a, 0x1e_3a_6a, 0x2a_4a_22, 0x16_3a_4a],
    pale: [0xff_fa_dc, 0xf0_fa_ec, 0xff_f6_e6, 0xee_f6_fb],
    carpet: 0xfa_fb_f0,
    planter: 0x22_30_26,
    stone: 0xdc_e2_d6,
  },
  ink: {
    deep: [0x1e_20_2e, 0x2a_1e_2e, 0x1a_26_2e, 0x2e_22_22],
    pale: [0xf6_f4_f0, 0xff_ff_ff, 0xee_ec_e6, 0xfa_f6_ee],
    carpet: 0xfa_f8_f4,
    planter: 0x1e_1e_22,
    stone: 0xe0_de_da,
  },
};

/** The topper's glow, by light. */
const GLOW: Record<LightId, number> = { day: 1.2, golden: 3, night: 6 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** Scattered petals on a cream ground, light values only (the carpet). */
function petalTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#f6f2ee";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      context.save();
      context.translate(x, y);
      context.rotate(rand() * Math.PI);
      context.fillStyle =
        rand() < 0.5 ? "rgba(255,255,255,0.8)" : "rgba(236,214,214,0.45)";
      context.beginPath();
      context.ellipse(
        0,
        0,
        5 + rand() * 6,
        2.5 + rand() * 3,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.restore();
    }
  });
}

/** Dressed stone with carved panels, for the planter's sides. */
function stoneTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 128, (context) => {
    context.fillStyle = "#e6e2dc";
    context.fillRect(0, 0, 256, 128);
    context.strokeStyle = "rgba(120,110,100,0.35)";
    context.lineWidth = 3;
    for (let x = 8; x < 256; x += 64) {
      context.strokeRect(x, 22, 48, 84);
    }
    context.fillStyle = "rgba(255,255,255,0.4)";
    context.fillRect(0, 0, 256, 10);
    context.fillStyle = "rgba(90,80,70,0.22)";
    context.fillRect(0, 118, 256, 10);
    for (let i = 0; i < 500; i++) {
      context.fillStyle = `rgba(${150 + rand() * 60},${140 + rand() * 60},${130 + rand() * 60},0.15)`;
      context.fillRect(rand() * 256, rand() * 128, 2, 2);
    }
  });
}

/** A bloom, `r` across, standing on y = 0, of one kind (0 to 3). */
function bloom(
  kind: number,
  r: number,
  petal: THREE.Material,
  heart: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  if (kind === 0) {
    // A rose: rings of petals closing to a bud
    for (let k = 0; k < 3; k++) {
      const share = 1 - k * 0.28;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r * share * 0.68, r * share * 0.3, 6, 12),
        petal,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = r * (0.28 + k * 0.24);
      group.add(ring);
    }
    const bud = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.32, 10, 8),
      heart,
    );
    bud.position.y = r * 0.95;
    group.add(bud);
  } else if (kind === 1) {
    // A peony: a full round head with a ring of open petals under it
    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r * 0.72, 1),
      petal,
    );
    head.scale.set(1, 0.75, 1);
    head.position.y = r * 0.6;
    group.add(head);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.36, 8, 6),
        petal,
      );
      leaf.scale.set(1, 0.4, 0.7);
      leaf.position.set(
        Math.cos(a) * r * 0.62,
        r * 0.3,
        Math.sin(a) * r * 0.62,
      );
      leaf.rotation.y = -a;
      group.add(leaf);
    }
  } else if (kind === 2) {
    // A hydrangea: a dome of small florets
    for (let k = 0; k < 9; k++) {
      const a = (k / 7) * Math.PI * 2;
      const d = k < 7 ? r * 0.55 : r * 0.12;
      const floret = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r * 0.34, 0),
        petal,
      );
      floret.position.set(
        Math.cos(a) * d,
        r * (k < 7 ? 0.45 : 0.85),
        Math.sin(a) * d,
      );
      floret.rotation.set(a, a * 2, 0);
      group.add(floret);
    }
  } else {
    // A ranunculus: tight discs narrowing upward
    for (let k = 0; k < 4; k++) {
      const share = 1 - k * 0.2;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(r * share, r * share * 0.95, r * 0.22, 14),
        petal,
      );
      disc.position.y = r * (0.12 + k * 0.22);
      group.add(disc);
    }
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.25, 8, 6),
      petal,
    );
    heart.position.y = r * 1.0;
    group.add(heart);
  }
  return cast(group);
}

/** A butterfly: two pairs of wings (flat), a body; `span` across. */
function butterfly(
  span: number,
  wing: THREE.Material,
  body: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(
      side * span * 0.25,
      span * 0.45,
      side * span * 0.55,
      span * 0.3,
      side * span * 0.48,
      0,
    );
    shape.bezierCurveTo(
      side * span * 0.5,
      -span * 0.3,
      side * span * 0.2,
      -span * 0.32,
      0,
      0,
    );
    const w = new THREE.Mesh(new THREE.ShapeGeometry(shape, 6), wing);
    w.rotation.x = -Math.PI / 2;
    w.userData.wing = side;
    group.add(w);
  }
  const b = new THREE.Mesh(
    new THREE.CapsuleGeometry(span * 0.04, span * 0.3, 2, 6),
    body,
  );
  b.rotation.x = Math.PI / 2;
  group.add(b);
  return group;
}

export const flowers: SceneDefinition = {
  id: "flowers",
  limits: { maxW: 1, maxH: 1 },
  angled: { yaw: 45, pitch: 28, fov: 22, zoom: 1, targetY: 0 },
  sun: { azimuth: -50, elevation: 40, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.5 },
  sky: { top: 0xee_eb_e6, horizon: 0xfa_f8_f5 },
  ground: 0xfa_f3_ea,
  snow: 0,
  hero: {
    ao: { intensity: 0.8, radius: 0.6 },
    environment: 0.42,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.6, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const group = new THREE.Group();
    const carpet = standard(0xff_ff_ff, {
      map: (() => {
        const map = petalTexture(rand);
        map.repeat.set(1 / 3, 1 / 3);
        return map;
      })(),
      roughness: 0.85,
    });
    // Under the deep blooms: the pale carpet at an angle, dark leaves as the
    // code faces you (the faced picture needs every dark square dark)
    const leaves = standard(0xff_ff_ff, { map: carpet.map, roughness: 0.85 });
    const deep = [0, 1, 2, 3, 4].map(() =>
      standard(0x7a_10_2a, { roughness: 0.55 }),
    );
    const pale = [0, 1, 2, 3, 4].map(() =>
      standard(0xfb_e6_ec, { roughness: 0.6 }),
    );
    const leafGreen = standard(0x1f_3a_26, {
      roughness: 0.6,
      flatShading: true,
    });
    const planter = standard(0x2c_2a_30, { roughness: 0.6 });
    const gravel = standard(0xf3_ef_e8, { roughness: 0.95 });
    const stoneMap = stoneTexture(rand);
    stoneMap.repeat.set(size / 6, 1);
    const stone = standard(0xe4_dd_d2, { map: stoneMap, roughness: 0.9 });
    const gold = standard(0xd6_b0_5a, { metalness: 0.7, roughness: 0.3 });
    const glint = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.3,
      });
    const glintsDark = [0x9a_10_22, 0x5a_12_6a, 0x1e_3a_8a].map(glint);
    const glintsLight = [0xf6_d2_5a, 0xf8_b0_d0, 0xa8_e0_f6, 0xc8_f0_b8].map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.5,
          side: THREE.DoubleSide,
        }),
    );
    const wingGlow = new THREE.MeshStandardMaterial({
      color: 0xff_f0_d8,
      emissive: 0xff_c8_70,
      emissiveIntensity: 2,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const flatness = { value: 0 };
    flattenAsItFaces(
      [
        carpet,
        leaves,
        ...deep,
        ...pale,
        gravel,
        planter,
        ...glintsDark,
        ...glintsLight,
      ],
      flatness,
    );

    // The finder eyes, and the dome where the largest round fits clear of them
    const finders = finderOrigins(size);
    const reserved = dark.map((row) => row.map(() => false));
    for (const f of finders) {
      for (let y = f.y; y < f.y + 7; y++) {
        for (let x = f.x; x < f.x + 7; x++) {
          reserved[y][x] = true;
        }
      }
    }
    const { centre, radius } = largestRound(size, finders, { margin: 0.4 });
    const base = Math.min(4, Math.max(1.6, size * 0.075));
    const domeHeight = size * 0.33;
    // A dome: a paraboloid over the round, a little fuller at the shoulder
    const shape = (x: number, z: number) => {
      if (Math.abs(x) > half || Math.abs(z) > half) {
        return 0;
      }
      const u = Math.hypot(x - centre.x, z - centre.z) / radius;
      const dome = u < 1 ? domeHeight * (1 - u * u) ** 0.85 : 0;
      return base + dome;
    };
    const ground = drawHeightfield({ half, material: carpet, shape });
    group.add(ground.object);
    const heightAt = ground.surfaceAt;

    // The stone planter's sides, flush with the code's edge
    for (let s = 0; s < 4; s++) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(size, base), stone);
      const holder = new THREE.Group();
      holder.rotation.y = (s * Math.PI) / 2;
      face.position.set(0, base / 2, half);
      face.userData.upright = true;
      holder.add(face);
      // A gilded band along the top of each side
      const band = new THREE.Mesh(new THREE.PlaneGeometry(size, 0.12), gold);
      band.position.set(0, base - 0.18, half + 0.003);
      band.userData.upright = true;
      holder.add(band);
      group.add(holder);
    }

    // Accents: glossy rose hips on dark modules, butterflies on light ones
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`flower-accents:${size}`)),
      (x, y) => !reserved[y][x],
    );
    const accentAt = new Map(accents.map((a, i) => [`${a.x},${a.y}`, i]));
    group.userData.accentCount = accents.length;

    // Every module: a draped mat and a bloom or two of its own tone
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (reserved[y][x]) {
          continue;
        }
        const x0 = x - half;
        const z0 = y - half;
        const mx = x0 + 0.5;
        const mz = z0 + 0.5;
        const accent = accentAt.get(`${x},${y}`);
        if (dark[y][x]) {
          group.add(drapedMat(heightAt, x0, z0, leaves));
          const top = groundAt(heightAt, mx, mz, 0.42);
          if (accent !== undefined) {
            const hip = new THREE.Mesh(
              new THREE.SphereGeometry(0.27, 14, 10),
              glintsDark[accent % glintsDark.length],
            );
            hip.scale.set(1, 0.9, 1);
            hip.position.set(mx, top + 0.24, mz);
            hip.userData.accent = true;
            group.add(cast(hip));
            continue;
          }
          // One big deep bloom, or two smaller ones with a sprig of leaves
          if (rand() < 0.6) {
            const b = bloom(
              Math.floor(rand() * 4),
              0.39 + rand() * 0.03,
              deep[Math.floor(rand() * deep.length)],
              deep[0],
            );
            b.position.set(
              mx + (rand() - 0.5) * 0.06,
              top - 0.02,
              mz + (rand() - 0.5) * 0.06,
            );
            b.rotation.y = rand() * Math.PI * 2;
            b.scale.y = 0.9 + rand() * 0.7;
            b.userData.cell = [x0, z0];
            group.add(b);
          } else {
            for (const [dx, dz] of [
              [-0.13, -0.12],
              [0.13, 0.12],
            ]) {
              const b = bloom(
                Math.floor(rand() * 4),
                0.22 + rand() * 0.04,
                deep[Math.floor(rand() * deep.length)],
                deep[0],
              );
              b.position.set(mx + dx, top - 0.02 + rand() * 0.15, mz + dz);
              b.rotation.y = rand() * Math.PI * 2;
              b.scale.y = 0.9 + rand() * 0.8;
              b.userData.cell = [x0, z0];
              group.add(b);
            }
            const sprig = new THREE.Mesh(
              new THREE.SphereGeometry(0.16, 6, 4),
              leafGreen,
            );
            sprig.scale.set(1.6, 0.35, 0.7);
            sprig.position.set(mx + 0.08, top + 0.05, mz - 0.1);
            sprig.rotation.y = rand() * Math.PI;
            sprig.userData.cell = [x0, z0];
            group.add(cast(sprig));
          }
        } else {
          const top = groundAt(heightAt, mx, mz, 0.42, 0.01);
          if (accent !== undefined) {
            const wing = glintsLight[accent % glintsLight.length];
            const b = butterfly(0.56, wing, wing);
            b.position.set(mx, top + 0.12, mz);
            b.rotation.y = rand() * Math.PI * 2;
            b.traverse((o) => {
              o.userData.accent = true;
            });
            b.userData.cell = [x0, z0];
            group.add(b);
            continue;
          }
          // Pale blooms on nearly every light module, so the dome is all flowers
          if (rand() < 0.9) {
            const b = bloom(
              Math.floor(rand() * 4),
              0.36 + rand() * 0.05,
              pale[Math.floor(rand() * pale.length)],
              pale[0],
            );
            b.position.set(mx, top - 0.02, mz);
            b.rotation.y = rand() * Math.PI * 2;
            b.scale.y = 0.8 + rand() * 0.6;
            b.userData.cell = [x0, z0];
            group.add(b);
          }
        }
      }
    }

    // The finder eyes: square planters on the planter's corners (dark walls,
    // pale gravel, a dark clipped ball in a dark box in the middle)
    for (const f of finders) {
      const ox = f.x - half;
      const oz = f.y - half;
      const cx = ox + 3.5;
      const cz = oz + 3.5;
      for (const [x, z, w, d] of [
        [cx, oz + 0.5, 7, 1],
        [cx, oz + 6.5, 7, 1],
        [ox + 0.5, cz, 1, 5],
        [ox + 6.5, cz, 1, 5],
      ]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), planter);
        wall.position.set(x, base + 0.35, z);
        group.add(cast(wall));
      }
      const bed = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 5), gravel);
      bed.position.set(cx, base + 0.05, cz);
      group.add(bed);
      const box = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 3), planter);
      box.position.set(cx, base + 0.25, cz);
      group.add(cast(box));
      const ball = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.25, 2),
        leafGreen,
      );
      ball.position.set(cx, base + 1.5, cz);
      group.add(cast(ball));
    }

    // The topper: two glowing butterflies over the dome's top (they fly off
    // as the code faces you)
    const summit = new THREE.Vector3(centre.x, base + domeHeight, centre.z);
    const toppers: THREE.Group[] = [];
    for (const [dx, dy, dz, s] of [
      [-0.5, 1.6, 0.2, 1.3],
      [0.6, 2.3, -0.3, 1.0],
    ]) {
      const b = butterfly(s, wingGlow, wingGlow);
      b.position.set(summit.x + dx, summit.y + dy, summit.z + dz);
      b.userData.keep = true;
      b.userData.home = b.position.clone();
      toppers.push(b);
      group.add(b);
    }

    // The tile and its frame
    const tile = tileHalf(size);
    const floorMap = petalTexture(rand);
    floorMap.repeat.set(tile / 1.5, tile / 1.5);
    group.add(
      createTile({
        floor: standard(0xff_ff_ff, { map: floorMap, roughness: 0.9 }),
        half: tile,
        side: stone,
        trim: gold,
      }),
    );
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "petals";
    const frameContext = {
      deep,
      frame,
      leafGreen,
      pale,
      rand,
      size,
      stone,
      gold,
    };
    if (frameId === "trellis") {
      frameTrellis(frameContext);
    } else if (frameId === "hedge") {
      frameHedge(frameContext);
    } else {
      framePetals(frameContext);
    }
    group.add(frame);

    const framePoints: THREE.Vector3[] = [summit.clone().setY(summit.y + 2.6)];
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
    group.userData.heightAt = heightAt;

    let glow = GLOW[(choice?.light as LightId) ?? "night"] ?? GLOW.night;
    let away = 0;
    const snowColour = new THREE.Color(0xff_ff_ff);
    const leafColour = new THREE.Color(0x1f_3a_26);
    const apply = (time: number) => {
      wingGlow.emissiveIntensity = glow * (0.85 + 0.15 * Math.sin(time * 2.2));
      wingGlow.opacity = 1 - away;
      for (const b of toppers) {
        b.visible = away < 0.99;
      }
      if (motion) {
        toppers.forEach((b, i) => {
          const home = b.userData.home as THREE.Vector3;
          b.position.set(
            home.x + Math.sin(time * 0.7 + i * 2) * 0.5,
            home.y + Math.sin(time * 1.3 + i) * 0.25 + away * 6,
            home.z + Math.cos(time * 0.6 + i * 2) * 0.5,
          );
          b.rotation.y = time * 0.4 + i * 3;
          for (const w of b.children) {
            if (w.userData.wing) {
              w.rotation.z =
                (w.userData.wing as number) *
                (0.25 + 0.55 * Math.abs(Math.sin(time * 9 + i)));
            }
          }
        });
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      const palette = PALETTES[options.colour] ?? PALETTES.mixed;
      deep.forEach((m, i) => {
        m.color.setHex(palette.deep[i % palette.deep.length]);
      });
      pale.forEach((m, i) => {
        m.color.setHex(palette.pale[i % palette.pale.length]);
      });
      carpet.color.setHex(palette.carpet);
      snowColour.setHex(palette.carpet);
      planter.color.setHex(palette.planter);
      stone.color.setHex(palette.stone);
      glow = GLOW[options.light] ?? GLOW.night;
      apply(0);
    };
    group.userData.applyOptions({
      colour: choice?.colour ?? "mixed",
      light: (choice?.light as LightId) ?? "night",
    });
    group.userData.onTurn = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - 0.3) / 0.5));
      leaves.color.copy(snowColour).lerp(leafColour, k * k * (3 - 2 * k));
      const f = Math.min(1, Math.max(0, (t - 0.5) / 0.42));
      flatness.value = f * f * (3 - 2 * f);
      away = Math.min(1, Math.max(0, (t - 0.25) / 0.5));
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};
