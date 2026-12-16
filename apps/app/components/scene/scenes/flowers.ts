import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { Cards, cardDepth, cardTexture, lushCards } from "./cards";
import { frameHedge, framePetals, frameTrellis } from "./flowers-frames";
import { paintTexture } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";

/**
 * Flower dome: one big, full, soft dome of blossoms and leaves over the
 * whole code, rising from a low planted border at its corners, made of tens
 * of thousands of small cards (instanced petals and leaves, each with its
 * own tilt and tone), a string of small warm lights spiralling it and a
 * glowing bloom on top, on a light patterned floor in a bold frame.
 *
 * Every module is planted. From straight above, a dark module is deep
 * blossoms and dark leaves over a dark leaf bed exactly its square, and a
 * light module pale blossoms over a pale bed exactly its square, each at
 * its own height on the dome; leaves fill each column's sides below its
 * bed, round a dense dark core, so at an angle it reads as one lush canopy
 * of two kinds of flower. Every card stays inside its module's square, and
 * the cards under a bed stay under it (the build drops any that wouldn't;
 * the top-view test checks each one).
 */

interface FlowerPalette {
  /** Deep blossoms on dark modules (lightness at most 0.3) */
  deep: number[];
  /** Leaves (dark) */
  leaves: number[];
  /** Pale petals on the floor and the frame's pale blooms (light) */
  pale: number[];
  /** The frame's stone and its gilt */
  stone: number;
}

const PALETTES: Record<string, FlowerPalette> = {
  mixed: {
    deep: [0x8a_14_30, 0x5a_1a_6a, 0x24_3a_7a, 0x9a_1e_3a, 0x6a_10_24],
    leaves: [0x1e_4a_2a, 0x24_52_30, 0x18_3e_24, 0x2a_5a_34],
    pale: [0xfb_e6_ec, 0xf6_f0_ff, 0xff_f4_dc, 0xe8_f6_ee],
    stone: 0xe4_dd_d2,
  },
  rose: {
    deep: [0x9a_12_30, 0x7a_0e_24, 0xa8_1c_3e, 0x6a_10_22],
    leaves: [0x22_4a_2c, 0x1c_42_26, 0x2a_52_32],
    pale: [0xfc_e2_ea, 0xfb_ee_f2, 0xf8_dc_e4],
    stone: 0xee_dc_d8,
  },
  lilac: {
    deep: [0x5a_1e_72, 0x46_1a_66, 0x6a_26_7e, 0x34_22_6a],
    leaves: [0x24_44_32, 0x1e_3c_2c, 0x2c_4c_38],
    pale: [0xee_e6_fb, 0xf6_f0_ff, 0xe8_e4_f8],
    stone: 0xe2_de_ea,
  },
  sunset: {
    deep: [0x8a_2a_10, 0x7a_1c_10, 0x6a_2a_0e, 0x8a_32_0e],
    leaves: [0x2a_44_22, 0x24_3c_1e, 0x32_4c_26],
    pale: [0xff_ee_d8, 0xff_f4_dc, 0xfd_e6_d0],
    stone: 0xee_e0_cc,
  },
  meadow: {
    deep: [0x1e_3a_7a, 0x26_2e_6a, 0x16_44_5a, 0x30_2a_70],
    leaves: [0x1e_50_2a, 0x24_5a_30, 0x18_44_24],
    pale: [0xff_fa_dc, 0xf0_fa_ec, 0xee_f6_fb],
    stone: 0xdc_e2_d6,
  },
  ink: {
    deep: [0x2a_22_30, 0x22_20_2e, 0x30_24_2a, 0x1e_26_30],
    leaves: [0x1e_2e_26, 0x24_32_2a, 0x1a_28_22],
    pale: [0xf6_f4_f0, 0xff_ff_ff, 0xee_ec_e6],
    stone: 0xe0_de_da,
  },
};

/** The lights' and the topper's glow, by light. */
const GLOW: Record<LightId, number> = { day: 1.6, golden: 4, night: 9 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

/** The floor: cream with a faint lattice of small diamonds (light values only). */
function floorTexture(): THREE.CanvasTexture {
  return paintTexture(128, 128, (context) => {
    context.fillStyle = "#f7f4ee";
    context.fillRect(0, 0, 128, 128);
    context.strokeStyle = "rgba(210,170,160,0.35)";
    context.lineWidth = 1.2;
    for (const [x, y] of [
      [32, 32],
      [96, 96],
    ]) {
      context.beginPath();
      context.moveTo(x, y - 10);
      context.lineTo(x + 10, y);
      context.lineTo(x, y + 10);
      context.lineTo(x - 10, y);
      context.closePath();
      context.stroke();
    }
    context.strokeStyle = "rgba(170,190,170,0.22)";
    context.beginPath();
    context.moveTo(0, 64);
    context.lineTo(64, 0);
    context.moveTo(64, 128);
    context.lineTo(128, 64);
    context.stroke();
  });
}

export const flowers: SceneDefinition = {
  id: "flowers",
  limits: { maxW: 1, maxH: 1 },
  angled: { yaw: 45, pitch: 30, fov: 22, zoom: 1, targetY: 0 },
  sun: { azimuth: -50, elevation: 42, color: 0xff_f4_e6, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
  ground: 0xf7_f4_ee,
  snow: 0,
  hero: {
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
    bloom: { strength: 0.5, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const group = new THREE.Group();
    const flatness = { value: 0 };

    // The dome: a full, round canopy over the whole code, rising from a low
    // planted border at its corners to about half the code's width
    // A rounded-square dome: its foot follows the code's edge all round
    // (a squircle), so no side rises as a cliff; it swells to its crown
    const height = size * 0.7;
    const border = 0.6;
    const reachOut = half + 0.6;
    const domeAt = (x: number, z: number) => {
      const d = (Math.abs(x) ** 4 + Math.abs(z) ** 4) ** 0.25 / reachOut;
      return border + (d >= 1 ? 0 : (height - border) * (1 - d * d) ** 1.1);
    };

    const petals = new THREE.MeshStandardMaterial({
      map: cardTexture("petal"),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    // Pale petals, shaded lighter, so a light module stays light from above
    const palePetals = new THREE.MeshStandardMaterial({
      map: cardTexture("petal", true),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.55,
    });
    const leaves = new THREE.MeshStandardMaterial({
      map: cardTexture("leaf"),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.7,
    });
    const bed = standard(0x1e_3a_26, { roughness: 0.9 });
    const paleBed = standard(0xf6_f0_e8, {
      roughness: 0.85,
      emissive: 0xf6_f0_e8,
      emissiveIntensity: 0,
    });
    palePetals.emissive.setHex(0xff_ff_ff);
    palePetals.emissiveIntensity = 0;
    // The dense heart of the dome, seen only between the columns at an angle
    const core = standard(0x14_2a_1a, { roughness: 1 });
    const floorMap = floorTexture();
    const tile = tileHalf(size);
    floorMap.repeat.set(tile / 2, tile / 2);
    const floor = standard(0xff_ff_ff, { map: floorMap, roughness: 0.92 });
    const stone = standard(0xe4_dd_d2, { roughness: 0.85 });
    const gold = standard(0xd6_b0_5a, { metalness: 0.7, roughness: 0.3 });
    const glint = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.25,
        clearcoat: 0.9,
        clearcoatRoughness: 0.15,
      });
    const glintsDark = [0xa0_10_24, 0x2a_2a_8a, 0x6a_14_6a].map(glint);
    const glintsLight = [0xf6_d2_5a, 0xf8_b0_d0, 0xa8_e0_f6, 0xff_ff_ff].map(
      glint,
    );
    const bulb = new THREE.MeshStandardMaterial({
      color: 0xff_f2_c8,
      emissive: 0xff_c8_70,
      emissiveIntensity: 3,
      transparent: true,
    });
    const glowPetal = new THREE.MeshStandardMaterial({
      color: 0xff_f0_e0,
      emissive: 0xff_b8_90,
      emissiveIntensity: 2,
      map: petals.map,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      transparent: true,
    });
    flattenAsItFaces(
      [
        petals,
        palePetals,
        leaves,
        bed,
        paleBed,
        core,
        floor,
        ...glintsDark,
        ...glintsLight,
      ],
      flatness,
    );

    // At an angle the cards take their lush pose, bigger and spilling over
    // their neighbours; as it faces you they tidy into their modules
    const tidy = { value: 0 };
    for (const material of [petals, palePetals, leaves]) {
      lushCards(material, tidy);
    }
    const petalShadow = cardDepth(petals.map, tidy);
    const leafShadow = cardDepth(leaves.map, tidy);
    const modules = size * size;
    const darkPetals = new Cards(
      petals,
      modules * 16 + 400,
      "dark",
      petalShadow,
    );
    const darkLeaves = new Cards(leaves, modules * 6 + 400, "dark", leafShadow);
    const lightPetals = new Cards(
      palePetals,
      modules * 40 + 400,
      "light",
      petalShadow,
    );
    const underLeaves = new Cards(
      leaves,
      modules * 10 + 400,
      "under",
      leafShadow,
    );
    const blooms = new THREE.MeshStandardMaterial({
      map: cardTexture("bloom"),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const heads = new THREE.MeshStandardMaterial({
      map: cardTexture("cluster"),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.7,
    });
    lushCards(blooms, tidy);
    lushCards(heads, tidy);
    const underBlooms = new Cards(
      blooms,
      modules * 4 + 400,
      "under",
      cardDepth(blooms.map, tidy),
      1,
    );
    const underHeads = new Cards(
      heads,
      modules + 400,
      "under",
      cardDepth(heads.map, tidy),
      1,
    );
    const underPetals = new Cards(
      petals,
      modules * 14 + 400,
      "under",
      petalShadow,
    );
    const palette = () => PALETTES[choice?.colour ?? "mixed"] ?? PALETTES.mixed;

    // Accents: glossy berries on dark modules, bright baubles on light ones
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`flower-accents:${size}`)),
    );
    const accentAt = new Map(accents.map((a, i) => [`${a.x},${a.y}`, i]));
    group.userData.accentCount = accents.length;

    const tint = palette();
    const pickOf = (list: number[]) =>
      list[Math.floor(rand() * list.length)] as number;
    /** A blossom: rings of petals round a centre, cupped, opening up */
    const blossom = (
      cards: Cards,
      x0: number,
      z0: number,
      at: { lift: number; r: number; x: number; z: number },
      colour: number,
      shadeFrom: number,
      lush: { push: THREE.Vector3; scale: number } = {
        scale: 1.7,
        push: new THREE.Vector3(0, 0.12, 0),
      },
      ceiling = Number.POSITIVE_INFINITY,
    ) => {
      const rings = at.r > 0.3 ? 3 : 2;
      const turn = rand() * Math.PI;
      for (let ring = 0; ring < rings; ring++) {
        const count = 6 - ring;
        const spread = at.r * (1 - ring * 0.28);
        for (let k = 0; k < count; k++) {
          const a = turn + (k / count) * Math.PI * 2 + ring * 0.5;
          cards.add(
            x0,
            z0,
            new THREE.Vector3(at.x, at.lift + ring * 0.05, at.z),
            new THREE.Euler(-(1.05 - ring * 0.28), a, 0, "YXZ"),
            spread,
            colour,
            shadeFrom + rand() * (1 - shadeFrom),
            ceiling,
            lush,
          );
        }
      }
    };
    /**
     * The code's own blossoms and leaves at an angle: shrunk and sunk under
     * the skin, out of sight, so the dome reads as a natural bed of flowers;
     * they rise into place as it faces you, and the code assembles
     */
    const sunk = () => ({ scale: 0.3, push: new THREE.Vector3(0, -0.9, 0) });
    const inside = (i: number, j: number) =>
      i >= 0 && j >= 0 && i < size && j < size;

    // The dome's skin: one smooth surface over the code, a quad per module
    // whose corners sit on the dome, so neighbours meet with no step. From
    // above each quad is exactly its module's square, dark or pale
    const skin = { dark: [] as number[], pale: [] as number[] };
    const skinAt = (x: number, z: number) => domeAt(x, z) - 0.12;
    const quad = (list: number[], x0: number, z0: number) => {
      const a = [x0, skinAt(x0, z0), z0];
      const b = [x0, skinAt(x0, z0 + 1), z0 + 1];
      const c = [x0 + 1, skinAt(x0 + 1, z0 + 1), z0 + 1];
      const d = [x0 + 1, skinAt(x0 + 1, z0), z0];
      list.push(...a, ...b, ...c, ...a, ...c, ...d);
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const x0 = x - half;
        const z0 = y - half;
        const mx = x0 + 0.5;
        const mz = z0 + 0.5;
        const isDark = Boolean(dark[y]?.[x]);
        const accent = accentAt.get(`${x},${y}`);
        const surface = skinAt(mx, mz);
        quad(isDark ? skin.dark : skin.pale, x0, z0);

        // Round the code's edge the dome stands a little proud of the floor:
        // a dark heart under it, and a hedge of leaves and blossoms down
        // each outer face, out of sight from above
        const lowCorner = Math.min(
          skinAt(x0, z0),
          skinAt(x0 + 1, z0),
          skinAt(x0, z0 + 1),
          skinAt(x0 + 1, z0 + 1),
        );
        const outer = (
          [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ] as const
        ).filter(([dx, dz]) => !inside(x + dx, y + dz));
        if (outer.length > 0) {
          const columnHeight = Math.max(0.05, lowCorner - 0.02);
          const column = new THREE.Mesh(
            new THREE.BoxGeometry(0.96, columnHeight, 0.96),
            core,
          );
          column.position.set(mx, columnHeight / 2, mz);
          group.add(column);
        }
        for (const [dx, dz] of outer) {
          const facing = Math.atan2(dx, dz);
          const count = 3 + Math.round(lowCorner * 4);
          for (let k = 0; k < count; k++) {
            const flower = rand() < 0.35;
            const cardSize = flower ? 0.26 + rand() * 0.1 : 0.3 + rand() * 0.12;
            const along = (rand() - 0.5) * 0.62;
            const out = 0.39 + rand() * 0.04;
            (flower ? underPetals : underLeaves).add(
              x0,
              z0,
              new THREE.Vector3(
                mx + (dx !== 0 ? dx * out : along),
                Math.max(0.02, lowCorner - 0.03 - cardSize - rand() * 0.3),
                mz + (dz !== 0 ? dz * out : along),
              ),
              new THREE.Euler(
                0.05 + rand() * 0.2,
                facing + (rand() - 0.5) * 0.5,
                (rand() - 0.5) * 0.6,
                "YXZ",
              ),
              cardSize,
              flower
                ? pickOf(rand() < 0.5 ? tint.deep : tint.pale)
                : pickOf(tint.leaves),
              0.72 + rand() * 0.28,
              lowCorner - 0.01,
              {
                scale: 1.6,
                push: new THREE.Vector3(dx * 0.3, -0.05, dz * 0.3),
                droop: 0.3,
              },
            );
          }
        }

        // The garnish: big leaves and blossoms that crowd the dome at an
        // angle, hiding its grid, and sink into it as it faces you (tidy,
        // they're under the skin, out of sight from above)
        const hidden = lowCorner - 0.04;
        const leafCount = 4;
        for (let k = 0; k < leafCount; k++) {
          const a = rand() * Math.PI * 2;
          const leafSize = 0.26 + rand() * 0.06;
          const foot = hidden - leafSize - 0.02;
          underLeaves.add(
            x0,
            z0,
            new THREE.Vector3(
              mx + Math.sin(a) * 0.12,
              foot,
              mz + Math.cos(a) * 0.12,
            ),
            new THREE.Euler(
              -(0.5 + rand() * 0.5),
              a,
              (rand() - 0.5) * 0.4,
              "YXZ",
            ),
            leafSize,
            pickOf(tint.leaves),
            0.75 + rand() * 0.25,
            hidden,
            {
              scale: 3 + rand() * 1,
              push: new THREE.Vector3(
                Math.sin(a) * 0.3,
                surface - foot - 0.05,
                Math.cos(a) * 0.3,
              ),
              droop: -0.2,
            },
          );
        }
        // Whole blossoms and round heads of florets, big and many, at
        // random over the module and spilling past it, each facing out from
        // the dome's surface where it sits
        const blooms = 3;
        for (let k = 0; k < blooms + 1; k++) {
          const head = k === blooms;
          if (head && rand() < 0.4) continue;
          const tidySize = 0.2;
          const tidyFoot = new THREE.Vector3(mx, hidden - tidySize - 0.02, mz);
          const spot = new THREE.Vector3(
            mx + (rand() - 0.5) * 0.9,
            0,
            mz + (rand() - 0.5) * 0.9,
          );
          spot.y = skinAt(spot.x, spot.z);
          const reachBy = 0.3;
          const normal = new THREE.Vector3(
            -(
              skinAt(spot.x + reachBy, spot.z) -
              skinAt(spot.x - reachBy, spot.z)
            ) /
              (2 * reachBy),
            1,
            -(
              skinAt(spot.x, spot.z + reachBy) -
              skinAt(spot.x, spot.z - reachBy)
            ) /
              (2 * reachBy),
          ).normalize();
          const elevation = Math.asin(normal.y) + (rand() - 0.5) * 0.5;
          const yaw = Math.atan2(normal.x, normal.z) + (rand() - 0.5) * 0.9;
          const scale = (head ? 7 : 5.5) + rand() * 2.5;
          const lushSize = tidySize * scale;
          // The card's own "up", to centre the blossom on its spot
          const up = new THREE.Vector3(
            -Math.sin(elevation) * Math.sin(yaw),
            Math.cos(elevation),
            -Math.sin(elevation) * Math.cos(yaw),
          );
          const lushFoot = spot
            .clone()
            .addScaledVector(normal, 0.05 + rand() * 0.1)
            .addScaledVector(up, -0.5 * lushSize);
          const colour = head
            ? pickOf(rand() < 0.5 ? tint.pale : tint.deep)
            : rand() < (isDark ? 0.65 : 0.35)
              ? pickOf(tint.deep)
              : pickOf(tint.pale);
          (head ? underHeads : underBlooms).add(
            x0,
            z0,
            tidyFoot,
            new THREE.Euler(-elevation, yaw, 0, "YXZ"),
            tidySize,
            colour,
            0.85 + rand() * 0.15,
            hidden,
            { scale, push: lushFoot.sub(tidyFoot) },
          );
        }

        if (accent !== undefined) {
          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.27, 16, 12),
            isDark
              ? glintsDark[accent % glintsDark.length]
              : glintsLight[accent % glintsLight.length],
          );
          ball.position.set(mx, surface + 0.22, mz);
          ball.userData.accent = true;
          group.add(ball);
          continue;
        }
        // A big cupped blossom on a short stem: deep on a dark module, pale
        // on a light one, leaves (or pale buds) round it
        blossom(
          isDark ? darkPetals : lightPetals,
          x0,
          z0,
          {
            x: mx + (rand() - 0.5) * 0.05,
            z: mz + (rand() - 0.5) * 0.05,
            lift: surface + 0.1 + rand() * 0.08,
            r: 0.46,
          },
          isDark ? pickOf(tint.deep) : pickOf(tint.pale),
          isDark ? 0.8 : 0.93,
          sunk(),
        );
        if (isDark) {
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + rand() * 0.5;
            darkLeaves.add(
              x0,
              z0,
              new THREE.Vector3(mx, surface + 0.02, mz),
              new THREE.Euler(-1.05 - rand() * 0.25, a, 0, "YXZ"),
              0.44 + rand() * 0.04,
              pickOf(tint.leaves),
              0.75 + rand() * 0.25,
              Number.POSITIVE_INFINITY,
              sunk(),
            );
          }
        } else {
          for (let k = 0; k < 2; k++) {
            const a = rand() * Math.PI * 2;
            blossom(
              lightPetals,
              x0,
              z0,
              {
                x: mx + Math.cos(a) * 0.27,
                z: mz + Math.sin(a) * 0.27,
                lift: surface + 0.04,
                r: 0.15,
              },
              pickOf(tint.pale),
              0.93,
              sunk(),
            );
          }
        }
      }
    }
    for (const [list, material] of [
      [skin.dark, bed],
      [skin.pale, paleBed],
    ] as const) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(list, 3),
      );
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    const cardSets = [
      darkPetals,
      darkLeaves,
      lightPetals,
      underLeaves,
      underPetals,
      underBlooms,
      underHeads,
    ];
    for (const cards of cardSets) {
      cards.finish();
      group.add(cards.mesh);
    }
    group.userData.droppedCards = cardSets.reduce(
      (total, cards) => total + cards.dropped,
      0,
    );

    // A string of small warm lights spiralling down the dome, and a glowing
    // bloom on top (they fade as the code faces you)
    const lights = new THREE.Group();
    const turns = 3.2;
    const steps = Math.round(size * 5);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = f * turns * Math.PI * 2;
      const r = half * (0.1 + 0.85 * f);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bulb);
      b.position.set(x, domeAt(x, z) + 0.3, z);
      lights.add(b);
    }
    lights.userData.keep = true;
    group.add(lights);
    const topper = new THREE.Group();
    for (let ring = 0; ring < 3; ring++) {
      const count = 7 - ring;
      for (let k = 0; k < count; k++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowPetal);
        card.geometry.translate(0, 0.5, 0);
        const a = (k / count) * Math.PI * 2 + ring * 0.4;
        card.rotation.set(-(1.1 - ring * 0.3), a, 0, "YXZ");
        card.scale.set(0.9 - ring * 0.2, 1.4 - ring * 0.3, 1);
        topper.add(card);
      }
    }
    topper.position.set(0, height + 0.6, 0);
    topper.userData.keep = true;
    group.add(topper);

    // The tile: light patterned floor, and the frame
    group.add(
      createTile({
        floor,
        half: tile,
        side: stone,
        trim: gold,
      }),
    );
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "petals";
    const deepFrame = tint.deep.map((c) => standard(c, { roughness: 0.6 }));
    const paleFrame = tint.pale.map((c) => standard(c, { roughness: 0.6 }));
    const frameContext = {
      deep: deepFrame,
      frame,
      gold,
      leafGreen: standard(tint.leaves[0], {
        roughness: 0.7,
        flatShading: true,
      }),
      pale: paleFrame,
      rand,
      size,
      stone,
    };
    if (frameId === "trellis") {
      frameTrellis(frameContext);
    } else if (frameId === "hedge") {
      frameHedge(frameContext);
    } else {
      framePetals(frameContext);
    }
    group.add(frame);

    const framePoints: THREE.Vector3[] = [
      new THREE.Vector3(0, height + 2.2, 0),
    ];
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
    group.userData.heightAt = domeAt;

    let glow = GLOW[(choice?.light as LightId) ?? "day"] ?? GLOW.day;
    let away = 0;
    const apply = (time: number) => {
      const breath = 0.85 + 0.15 * Math.sin(time * 2.1);
      bulb.emissiveIntensity = glow * breath;
      bulb.opacity = 1 - away;
      glowPetal.emissiveIntensity = glow * 0.8 * breath;
      glowPetal.opacity = 1 - away;
      lights.visible = away < 0.99;
      topper.visible = away < 0.99;
      if (motion) {
        topper.rotation.y = time * 0.25;
      }
    };
    // The pale skin is leaf green at an angle (the whole dome one leafy
    // body) and turns pale as it faces you
    const skinAngled = new THREE.Color();
    const skinFaced = new THREE.Color();
    let skinTurn = 0;
    const applySkin = () => {
      paleBed.color.copy(skinAngled).lerp(skinFaced, skinTurn);
      paleBed.emissive.copy(skinFaced);
    };
    // The cards' tone comes from the palette through their instance colours
    const recolour = (p: FlowerPalette) => {
      const colour = new THREE.Color();
      const reRoll = createRandom(seedFrom(`flower-tones:${size}`));
      for (const [cards, list, from] of [
        [darkPetals, p.deep, 0.75],
        [darkLeaves, p.leaves, 0.75],
        [lightPetals, p.pale, 0.93],
        // Livelier greens for the leaves only seen at an angle
        [
          underLeaves,
          p.leaves.map((c) => new THREE.Color(c).multiplyScalar(1.8).getHex()),
          0.7,
        ],
        [underPetals, [...p.deep, ...p.pale], 0.72],
        [underBlooms, [...p.deep, ...p.pale, ...p.pale], 0.85],
        [underHeads, [...p.pale, ...p.deep], 0.88],
      ] as const) {
        for (let i = 0; i < cards.count; i++) {
          colour
            .setHex(list[Math.floor(reRoll() * list.length)] as number)
            .multiplyScalar(from + reRoll() * (1 - from));
          cards.mesh.setColorAt(i, colour);
        }
        if (cards.mesh.instanceColor) {
          cards.mesh.instanceColor.needsUpdate = true;
        }
      }
      skinAngled.setHex(p.leaves[0] as number);
      skinFaced.setHex(p.pale[0] as number);
      applySkin();
      bed.color.setHex(p.leaves[0]);
      stone.color.setHex(p.stone);
      deepFrame.forEach((m, i) => {
        m.color.setHex(p.deep[i % p.deep.length]);
      });
      paleFrame.forEach((m, i) => {
        m.color.setHex(p.pale[i % p.pale.length]);
      });
      // The lightest a dark card can be (shades only darken it)
      let lightest = 0;
      for (const c of [...p.deep, ...p.leaves]) {
        colour.setHex(c).convertLinearToSRGB();
        lightest = Math.max(
          lightest,
          0.299 * colour.r + 0.587 * colour.g + 0.114 * colour.b,
        );
      }
      group.userData.decorLightness = lightest;
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      recolour(PALETTES[options.colour] ?? PALETTES.mixed);
      glow = GLOW[options.light] ?? GLOW.day;
      apply(0);
    };
    group.userData.applyOptions({
      colour: choice?.colour ?? "mixed",
      light: (choice?.light as LightId) ?? "day",
    });
    group.userData.onTurn = (t: number) => {
      const f = Math.min(1, Math.max(0, (t - 0.5) / 0.42));
      flatness.value = f * f * (3 - 2 * f);
      // The cards tidy into their modules over the middle of the turn
      const g = Math.min(1, Math.max(0, (t - 0.3) / 0.55));
      tidy.value = g * g * (3 - 2 * g);
      const k = Math.min(1, Math.max(0, (t - 0.45) / 0.45));
      skinTurn = k * k * (3 - 2 * k);
      applySkin();
      // Facing you, the baubles go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module.
      // And the pale parts glow a touch, so they stay light in any light
      for (const glossy of [...glintsDark, ...glintsLight]) {
        glossy.clearcoat = 0.9 * (1 - flatness.value);
        glossy.roughness = 0.24 + 0.76 * flatness.value;
      }
      for (const lightPart of [palePetals, paleBed]) {
        lightPart.emissiveIntensity = 0.38 * flatness.value;
      }
      // The lights and the topper settle away over the last part of the turn
      away = Math.min(1, Math.max(0, (t - 0.55) / 0.35));
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};
