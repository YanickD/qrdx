import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { type Block, partitionDark } from "../partition";
import { accentCells, finderOrigins } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { drapedMat, groundAt } from "./ground";
import { frameJetty, frameSandbar, frameSea } from "./lighthouse-frames";
import { paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";
import { findSummit } from "./village";
import {
  bevelBox,
  box,
  createVillageKit,
  gableRoof,
  pine,
} from "./village-kit";
import { createTerrain, type Rect } from "./village-terrain";

/**
 * Lighthouse island: a rocky island rising from pale shallows to a striped
 * lighthouse, its lamp turning and its beam sweeping (the topper). From
 * straight above, the cottages' roofs, the pines and the dark rocks are the
 * dark modules and the sand and the foam are the light ones; the finder
 * eyes are rock pools (a ring of dark rocks round pale water, a dark islet
 * in the middle). Under each pine or rock the sand turns to dark wrack as
 * the code faces you, so every dark square is dark from above.
 */

interface IslandPalette {
  /** Cottage roofs (dark) */
  roofs: number[];
  /** The rocks (dark) */
  rocks: number[];
  /** Sand on the island (light) */
  sand: number;
  /** The lighthouse's two stripes, and its cap (dark) */
  stripes: [number, number];
  cap: number;
  /** Cottage walls (seen at an angle) */
  walls: number[];
}

const PALETTES: Record<string, IslandPalette> = {
  mixed: {
    stripes: [0xf6_f4_ee, 0xc0_28_30],
    cap: 0x2a_22_24,
    roofs: [0x8a_22_20, 0x1e_3a_6a, 0x2a_4a_30, 0x3a_2c_40],
    rocks: [0x2e_2c_2a, 0x3a_34_30, 0x26_2a_2e],
    sand: 0xf6_ee_dc,
    walls: [0xf6_f4_ee, 0xe8_f0_f4, 0xf6_e8_d0, 0xd8_e8_e0],
  },
  classic: {
    stripes: [0xf6_f4_ee, 0xb8_20_28],
    cap: 0x3a_1a_1a,
    roofs: [0x8a_22_20, 0x7a_1c_1c, 0x6a_20_20],
    rocks: [0x2e_2c_2a, 0x36_30_2c],
    sand: 0xf6_ee_dc,
    walls: [0xf6_f4_ee, 0xf2_ee_e6],
  },
  navy: {
    stripes: [0xf6_f4_ee, 0x1e_34_6a],
    cap: 0x1a_22_3a,
    roofs: [0x1e_3a_6a, 0x22_30_58, 0x2a_3a_5a],
    rocks: [0x26_2a_32, 0x2e_32_3a],
    sand: 0xf3_f0_e6,
    walls: [0xf6_f4_ee, 0xe6_ee_f6],
  },
  sage: {
    stripes: [0xf4_f2_ea, 0x3a_5a_40],
    cap: 0x22_30_26,
    roofs: [0x2a_4a_30, 0x34_50_3a, 0x22_3a_2a],
    rocks: [0x2a_2e_2a, 0x34_36_30],
    sand: 0xf4_f0_e0,
    walls: [0xf4_f2_ea, 0xe6_ee_dc],
  },
  sunset: {
    stripes: [0xfb_f0_e0, 0xd0_5a_20],
    cap: 0x3a_22_18,
    roofs: [0x8a_3a_1a, 0x7a_2a_1a, 0x6a_30_1e],
    rocks: [0x34_2c_26, 0x3a_30_2a],
    sand: 0xfa_ee_d8,
    walls: [0xfb_f0_e0, 0xf6_e2_cc],
  },
  noir: {
    stripes: [0xf2_f0_ec, 0x22_22_24],
    cap: 0x1a_1a_1c,
    roofs: [0x22_22_26, 0x2a_2a_2e, 0x1e_20_24],
    rocks: [0x24_24_26, 0x2c_2c_2e],
    sand: 0xf2_f0_ea,
    walls: [0xf2_f0_ec, 0xe6_e6_e4],
  },
};

/** The lamp's and the windows' glow, by light. */
const GLOW: Record<LightId, { lamp: number; windows: number }> = {
  day: { lamp: 3, windows: 0.6 },
  golden: { lamp: 8, windows: 2.6 },
  night: { lamp: 16, windows: 6 },
};

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** Sand with fine grain and a few pale pebbles (light values only). */
function sandTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#f4f0e6";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const v = rand();
      context.fillStyle =
        v < 0.5 ? "rgba(255,255,255,0.5)" : "rgba(200,180,150,0.16)";
      context.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand());
    }
    // Ripples left by the wind
    context.strokeStyle = "rgba(210,190,160,0.18)";
    context.lineWidth = 2;
    for (let y = 8; y < 256; y += 22) {
      context.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        context.lineTo(x, y + Math.sin(x / 20 + y) * 3);
      }
      context.stroke();
    }
  });
}

/** Pale shallows with foam lines (the tile; light values only). */
function shallowsTexture(rand: () => number): THREE.CanvasTexture {
  return paintTexture(256, 256, (context) => {
    context.fillStyle = "#e2f1f0";
    context.fillRect(0, 0, 256, 256);
    context.strokeStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 26; i++) {
      context.lineWidth = 1 + rand() * 2.5;
      const y = rand() * 256;
      context.beginPath();
      for (let x = -10; x <= 266; x += 12) {
        context.lineTo(x, y + Math.sin(x / (14 + i) + i) * 4);
      }
      context.stroke();
    }
  });
}

export const lighthouse: SceneDefinition = {
  id: "lighthouse",
  limits: { maxW: 3, maxH: 3 },
  angled: { yaw: 45, pitch: 28, fov: 22, zoom: 1, targetY: 0 },
  sun: { azimuth: -50, elevation: 40, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xd4_e6_f6, bounce: 0xf6_ee_dc, intensity: 0.5 },
  sky: { top: 0xe6_ee_f2, horizon: 0xf6_f8_f8 },
  ground: 0xe2_f1_f0,
  snow: 0,
  hero: {
    ao: { intensity: 0.8, radius: 0.7 },
    environment: 0.4,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.5, skyFaced: 0.36 },
    bloom: { strength: 0.75, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const kit = createVillageKit(createRandom(11));
    const group = new THREE.Group();
    const sandMap = sandTexture(rand);
    sandMap.repeat.set(1 / 4, 1 / 4);
    const sand = standard(0xf6_ee_dc, { map: sandMap, roughness: 0.95 });
    // Under the pines and rocks: sand at an angle, dark wrack faced
    const wrack = standard(0xf6_ee_dc, { map: sandMap, roughness: 0.95 });
    const rocks = [0, 1, 2].map(() =>
      standard(0x2e_2c_2a, { flatShading: true, roughness: 0.9 }),
    );
    const pool = standard(0xd8_ee_ee, { roughness: 0.25 });
    const stripes = [
      standard(0xf6_f4_ee, { roughness: 0.5 }),
      standard(0xc0_28_30, { roughness: 0.5 }),
    ];
    const cap = standard(0x2a_22_24, { roughness: 0.45, metalness: 0.3 });
    const iron = standard(0x24_24_28, { roughness: 0.5, metalness: 0.4 });
    const lampGlass = new THREE.MeshStandardMaterial({
      color: 0xff_f2_d0,
      emissive: 0xff_d0_80,
      emissiveIntensity: 8,
    });
    // The beam: brightest at the lamp, fading to nothing along its length
    const beamMap = paintTexture(4, 128, (context) => {
      const fadeOut = context.createLinearGradient(0, 0, 0, 128);
      // The canvas's top is the cone's narrow end, at the lamp; an alpha
      // map reads grey levels (green), so the fade is painted opaque
      fadeOut.addColorStop(0, "#ffffff");
      fadeOut.addColorStop(0.25, "#5a5a5a");
      fadeOut.addColorStop(1, "#000000");
      context.fillStyle = fadeOut;
      context.fillRect(0, 0, 4, 128);
    });
    beamMap.wrapT = THREE.ClampToEdgeWrapping;
    const beam = new THREE.MeshBasicMaterial({
      color: 0xff_e8_b0,
      alphaMap: beamMap,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glint = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.3,
      });
    const glintsDark = [0xa0_14_20, 0x1a_2e_7a, 0x14_5a_32].map(glint);
    const glintsLight = [0xf8_d8_5a, 0xf8_b4_a8, 0xb8_e0_f8, 0xff_ff_ff].map(
      glint,
    );
    const flatness = { value: 0 };
    flattenAsItFaces(
      [
        wrack,
        ...rocks,
        pool,
        ...glintsDark,
        ...glintsLight,
        ...kit.slates,
        cap,
        iron,
      ],
      flatness,
    );

    // Where things stand
    const reserved = dark.map((row) => row.map(() => false));
    const finders = finderOrigins(size);
    for (const f of finders) {
      for (let y = f.y; y < f.y + 7; y++) {
        for (let x = f.x; x < f.x + 7; x++) {
          reserved[y][x] = true;
        }
      }
    }
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`island-accents:${size}`)),
      (x, y) => !reserved[y][x],
    );
    for (const a of accents) {
      if (a.dark) {
        reserved[a.y][a.x] = true;
      }
    }
    const towerCell = findSummit(dark, reserved);
    if (towerCell) {
      for (let y = towerCell.y; y < towerCell.y + 2; y++) {
        for (let x = towerCell.x; x < towerCell.x + 2; x++) {
          reserved[y][x] = true;
        }
      }
    }
    const summit = towerCell
      ? { x: towerCell.x + 1 - half, z: towerCell.y + 1 - half }
      : { x: 0, z: 0 };
    const rectOf = (x: number, y: number, w: number, h: number): Rect => ({
      x0: x - half,
      x1: x + w - half,
      z0: y - half,
      z1: y + h - half,
    });
    const islandHeight = size * 0.28;
    const terrain = createTerrain({
      flats: finders.map((f) => rectOf(f.x - 1, f.y - 1, 9, 9)),
      materials: { ground: sand, platformSide: sand, platformTop: pool },
      rand,
      size,
      // The island centred on the code (the lighthouse stands on its
      // dark 2 x 2 near the top, wherever that is), so the beach runs out
      // evenly to the code's edge all round
      summit: { x: 0, z: 0 },
      shape: {
        // A squarish foot reaching nearly the code's edge: the whole code is
        // island, beach to summit, with the shallows round it
        exponent: 4,
        foot: half - 0.05,
        shelf: 0.1,
        height: islandHeight,
        ledges: Math.max(5, Math.round(islandHeight / 1.4)),
      },
    });
    group.add(terrain.object);
    const heightAt = terrain.heightAt;

    // The finder eyes: rock pools (a ring of dark rocks, pale water, a
    // dark islet with a pine in the middle)
    finders.forEach((f, i) => {
      const top = terrain.flatTops[i];
      for (let y = f.y; y < f.y + 7; y++) {
        for (let x = f.x; x < f.x + 7; x++) {
          const ring = x === f.x || x === f.x + 6 || y === f.y || y === f.y + 6;
          const centre =
            x >= f.x + 2 && x <= f.x + 4 && y >= f.y + 2 && y <= f.y + 4;
          if (!ring && !centre) {
            continue;
          }
          const slab = new THREE.Mesh(
            new THREE.BoxGeometry(1, 0.22, 1),
            rocks[(x + y) % rocks.length],
          );
          slab.position.set(x - half + 0.5, top + 0.08, y - half + 0.5);
          group.add(cast(slab));
          if (ring && rand() < 0.7) {
            const boulder = new THREE.Mesh(
              new THREE.IcosahedronGeometry(0.34 + rand() * 0.08, 0),
              rocks[(x * 3 + y) % rocks.length],
            );
            boulder.scale.set(1, 0.7 + rand() * 0.6, 1);
            boulder.rotation.set(rand() * 3, rand() * 3, rand() * 3);
            boulder.position.set(x - half + 0.5, top + 0.3, y - half + 0.5);
            group.add(cast(boulder));
          }
        }
      }
      const tree = pine(kit, 1.2, 3.2, rand, null);
      tree.position.set(f.x + 3.5 - half, top + 0.18, f.y + 3.5 - half);
      group.add(cast(tree));
    });

    // Dark modules: cottages on level blocks of three or more, otherwise a
    // pine or a cluster of rocks, each on its own mat
    const free = dark.map((row, y) =>
      row.map((on, x) => on && !reserved[y][x]),
    );
    const blocks = partitionDark(free, lighthouse.limits, rand);
    const single = (x: number, y: number) => {
      const x0 = x - half;
      const z0 = y - half;
      group.add(drapedMat(heightAt, x0, z0, wrack));
      const mx = x0 + 0.5;
      const mz = z0 + 0.5;
      const top = groundAt(heightAt, mx, mz, 0.4);
      // Pines on the island, rocks at the water's edge and a few among them
      // On the island (any sand under it), not out in the shallows
      const inland = heightAt(mx, mz) > 0.001;
      if (inland && rand() < 0.8) {
        const r = 0.36 + rand() * 0.1;
        const tree = pine(kit, r, r * (2.4 + rand() * 2), rand, null);
        tree.position.set(mx, top, mz);
        tree.userData.cell = [x0, z0];
        group.add(cast(tree));
      } else {
        const count = 1 + Math.floor(rand() * 3);
        for (let k = 0; k < count; k++) {
          const r = count === 1 ? 0.36 : 0.22 + rand() * 0.06;
          const rock = new THREE.Mesh(
            new THREE.IcosahedronGeometry(r, 0),
            rocks[Math.floor(rand() * rocks.length)],
          );
          rock.scale.set(1, 0.6 + rand() * 0.9, 1);
          // Turned about the upright only a little, so its height stays up
          // and its footprint inside the module
          rock.rotation.set(
            (rand() - 0.5) * 0.4,
            rand() * 3,
            (rand() - 0.5) * 0.4,
          );
          const a = rand() * Math.PI * 2;
          const d = count === 1 ? 0 : 0.16;
          rock.position.set(
            mx + Math.cos(a) * d,
            top + r * 0.4,
            mz + Math.sin(a) * d,
          );
          rock.userData.cell = [x0, z0];
          group.add(cast(rock));
        }
      }
    };
    const cottage = (block: Block) => {
      const rect = rectOf(block.x, block.y, block.w, block.h);
      const base = terrain.minIn(rect);
      const floor = terrain.maxIn(rect) + 0.08;
      const wall = kit.plasters[Math.floor(rand() * kit.plasters.length)];
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(block.w, floor - base + 0.05, block.h),
        [wall, wall, wrack, wrack, wall, wall],
      );
      plinth.position.set(
        (rect.x0 + rect.x1) / 2,
        (floor + base - 0.05) / 2,
        (rect.z0 + rect.z1) / 2,
      );
      group.add(cast(plinth));
      const w = block.w - 0.16;
      const d = block.h - 0.16;
      const height = 0.55 + rand() * 0.25;
      const cx = (rect.x0 + rect.x1) / 2;
      const cz = (rect.z0 + rect.z1) / 2;
      group.add(cast(bevelBox(w, height, d, wall, cx, floor + height / 2, cz)));
      const along = block.w >= block.h;
      const length = (along ? block.w : block.h) - 0.05;
      const span = (along ? block.h : block.w) - 0.05;
      const roof = new THREE.Mesh(
        gableRoof(length, span, Math.min(1.1, span * 0.7)),
        [kit.slates[Math.floor(rand() * kit.slates.length)], wall],
      );
      roof.position.set(cx, floor + height, cz);
      if (!along) {
        roof.rotation.y = Math.PI / 2;
      }
      group.add(cast(roof));
      // Windows on the long sides
      for (const side of [-1, 1]) {
        const count = Math.max(1, Math.round((along ? w : d) / 0.9));
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5) / count - 0.5;
          const win = box(
            0.18,
            0.22,
            0.03,
            kit.lights[k % kit.lights.length],
            0,
            0,
            0,
          );
          if (along) {
            win.position.set(
              cx + t * w,
              floor + height * 0.55,
              cz + side * (d / 2 + 0.01),
            );
          } else {
            win.position.set(
              cx + side * (w / 2 + 0.01),
              floor + height * 0.55,
              cz + t * d,
            );
            win.rotation.y = Math.PI / 2;
          }
          group.add(win);
        }
      }
    };
    for (const block of blocks) {
      const rect = rectOf(block.x, block.y, block.w, block.h);
      const level = terrain.maxIn(rect) - terrain.minIn(rect) <= 0.35;
      if (block.w * block.h >= 3 && level && terrain.minIn(rect) > 0.5) {
        cottage(block);
      } else {
        for (let j = 0; j < block.h; j++) {
          for (let i = 0; i < block.w; i++) {
            single(block.x + i, block.y + j);
          }
        }
      }
    }

    // Accents: glossy fishing floats on dark modules, pale buoys on light ones
    accents.forEach((a, i) => {
      const x0 = a.x - half;
      const z0 = a.y - half;
      const mx = x0 + 0.5;
      const mz = z0 + 0.5;
      if (a.dark) {
        group.add(drapedMat(heightAt, x0, z0, wrack));
      }
      const top = groundAt(heightAt, mx, mz, 0.3, a.dark ? 0.04 : 0.01);
      const float = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 16, 12),
        a.dark
          ? glintsDark[i % glintsDark.length]
          : glintsLight[i % glintsLight.length],
      );
      float.position.set(mx, top + 0.26, mz);
      float.userData.accent = true;
      group.add(cast(float));
    });
    group.userData.accentCount = accents.length;

    // The lighthouse on the summit: striped, its lamp room and dark cap on
    // a gallery as wide as the tower's foot (so from above all of it is the
    // dark gallery and cap)
    let top = new THREE.Vector3(summit.x, islandHeight + 4, summit.z);
    const sweep = new THREE.Group();
    if (towerCell) {
      for (let y = towerCell.y; y < towerCell.y + 2; y++) {
        for (let x = towerCell.x; x < towerCell.x + 2; x++) {
          group.add(drapedMat(heightAt, x - half, y - half, wrack));
        }
      }
      const rect = rectOf(towerCell.x, towerCell.y, 2, 2);
      const foot = terrain.maxIn(rect) + 0.04;
      const towerHeight = Math.min(14, Math.max(6, size * 0.24));
      const bands = 6;
      for (let k = 0; k < bands; k++) {
        const h = towerHeight / bands;
        const r0 = 0.92 - (0.32 * k) / bands;
        const r1 = 0.92 - (0.32 * (k + 1)) / bands;
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(r1, r0, h, 28),
          stripes[k % 2],
        );
        band.position.set(summit.x, foot + h * (k + 0.5), summit.z);
        group.add(cast(band));
      }
      const deck = foot + towerHeight;
      group.add(
        cast(
          new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.12, 28), iron)
            .translateX(summit.x)
            .translateY(deck + 0.06)
            .translateZ(summit.z),
        ),
      );
      const rail = new THREE.Mesh(
        new THREE.TorusGeometry(0.9, 0.025, 4, 28),
        iron,
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.set(summit.x, deck + 0.42, summit.z);
      group.add(rail);
      const room = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.8, 12),
        lampGlass,
      );
      room.position.set(summit.x, deck + 0.52, summit.z);
      group.add(room);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        cap,
      );
      dome.scale.set(1, 0.7, 1);
      dome.position.set(summit.x, deck + 0.92, summit.z);
      group.add(cast(dome));
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 8), cap);
      finial.position.set(summit.x, deck + 1.54, summit.z);
      group.add(finial);
      top = new THREE.Vector3(summit.x, deck + 1.8, summit.z);
      // The beam: two soft cones from the lamp, turning
      for (const side of [0, Math.PI]) {
        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 2.6, 16, 20, 1, true),
          beam,
        );
        cone.rotation.z = Math.PI / 2;
        cone.position.x = 8.1;
        const arm = new THREE.Group();
        arm.rotation.y = side;
        arm.add(cone);
        sweep.add(arm);
      }
      sweep.position.set(summit.x, deck + 0.52, summit.z);
      sweep.userData.keep = true;
      group.add(sweep);
    }

    // The tile (pale shallows) and its frame
    const tile = tileHalf(size);
    const shallows = shallowsTexture(rand);
    shallows.repeat.set(tile / 3, tile / 3);
    group.add(
      createTile({
        floor: standard(0xff_ff_ff, { map: shallows, roughness: 0.35 }),
        half: tile,
        side: sand,
        trim: iron,
      }),
    );
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "sea";
    const frameContext = { frame, kit, rand, size, rocks, sand, stripes };
    if (frameId === "sandbar") {
      frameSandbar(frameContext);
    } else if (frameId === "jetty") {
      frameJetty(frameContext);
    } else {
      frameSea(frameContext);
    }
    group.add(frame);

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
    group.userData.heightAt = heightAt;

    let glow = GLOW[(choice?.light as LightId) ?? "night"] ?? GLOW.night;
    let fade = 1;
    let away = 0;
    const sandColour = new THREE.Color(0xf6_ee_dc);
    const wrackColour = new THREE.Color(0x2a_2a_26);
    const apply = (time: number) => {
      lampGlass.emissiveIntensity = glow.lamp * fade;
      for (const m of kit.lights) {
        m.emissiveIntensity = glow.windows * fade;
      }
      for (const m of kit.lamps) {
        m.emissiveIntensity = glow.lamp * 0.6 * fade;
      }
      beam.opacity = (0.05 + glow.lamp * 0.012) * (1 - away);
      sweep.visible = away < 0.99;
      if (motion) {
        sweep.rotation.y = time * 0.55;
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      const palette = PALETTES[options.colour] ?? PALETTES.mixed;
      stripes[0].color.setHex(palette.stripes[0]);
      stripes[1].color.setHex(palette.stripes[1]);
      cap.color.setHex(palette.cap);
      kit.slates.forEach((m, i) => {
        m.color.setHex(palette.roofs[i % palette.roofs.length]);
      });
      kit.plasters.forEach((m, i) => {
        m.color.setHex(palette.walls[i % palette.walls.length]);
      });
      rocks.forEach((m, i) => {
        m.color.setHex(palette.rocks[i % palette.rocks.length]);
      });
      sand.color.setHex(palette.sand);
      sandColour.setHex(palette.sand);
      glow = GLOW[options.light] ?? GLOW.night;
      apply(0);
    };
    group.userData.applyOptions({
      colour: choice?.colour ?? "mixed",
      light: (choice?.light as LightId) ?? "night",
    });
    group.userData.onTurn = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - 0.3) / 0.5));
      wrack.color.copy(sandColour).lerp(wrackColour, k * k * (3 - 2 * k));
      const f = Math.min(1, Math.max(0, (t - 0.5) / 0.42));
      flatness.value = f * f * (3 - 2 * f);
      terrain.setFlatness(flatness.value);
      fade = 1 - 0.6 * Math.min(1, Math.max(0, (t - 0.35) / 0.6));
      away = Math.min(1, Math.max(0, (t - 0.2) / 0.5));
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};
