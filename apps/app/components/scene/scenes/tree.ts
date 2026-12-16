import * as THREE from "three";
import type { LightId } from "../catalog";
import { flattenAsItFaces } from "../flatten";
import { accentCells, finderOrigins } from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { Cards, cardDepth, cardTexture, lushCards } from "./cards";
import { paintTexture } from "./parts";
import { BAND, createTile, quietHalf, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";
import { squareLoop } from "./village-frames";

/**
 * Winter tree: a tall evergreen of six drooping tiers over the whole code,
 * made of tens of thousands of instanced needle sprigs and snow clumps,
 * glossy baubles, a spiral string of warm lights and a glowing snowflake on
 * top, standing on a round knitted skirt on a framed tile.
 *
 * Every module is a bough tip. From straight above, a dark module is green
 * needles over a dark bed exactly its square, and a light module is a cap
 * of snow over a snow bed exactly its square, each at its own height on
 * the tiers; needles fill each column's sides below its bed, round a dense
 * dark core. The finder eyes are wreaths round a dark iron lantern, its
 * glow on its sides (edge-on from above, and fading as it faces you).
 */

interface TreePalette {
  /** Needles on dark modules and down the sides (lightness at most 0.3) */
  needles: number[];
  /** Snow on light modules (light) */
  snow: number[];
  /** Glossy baubles on dark modules (dark) and on light ones (light) */
  baubles: { dark: number[]; light: number[] };
  /** The skirt's two yarns (light) and the frame's colour */
  skirt: [number, number];
  frame: number;
}

const PALETTES: Record<string, TreePalette> = {
  mixed: {
    needles: [0x1c_3a_28, 0x22_44_2e, 0x18_32_24, 0x26_48_30],
    snow: [0xf6_f8_fb, 0xff_ff_ff, 0xee_f2_f8],
    baubles: {
      dark: [0x8a_10_20, 0x1c_2a_6a, 0x5a_14_5a],
      light: [0xf2_d2_7a, 0xe6_e8_ee, 0xf6_c6_d6],
    },
    skirt: [0xf6_ef_e2, 0xe9_dc_c6],
    frame: 0xb4_3a_36,
  },
  alpine: {
    needles: [0x1a_36_26, 0x1e_3e_2a, 0x16_2e_22],
    snow: [0xf8_fa_fc, 0xff_ff_ff],
    baubles: { dark: [0x1a_3a_2a, 0x2a_22_1a], light: [0xf4_f4_f0] },
    skirt: [0xf6_f2_ea, 0xe4_e0_d6],
    frame: 0x6a_5a_48,
  },
  frost: {
    needles: [0x16_34_3c, 0x1a_3c_44, 0x14_2c_34],
    snow: [0xee_f6_fb, 0xf6_fb_ff, 0xe8_f2_fa],
    baubles: {
      dark: [0x1a_2a_5a, 0x22_1c_4a],
      light: [0xd8_ec_fa, 0xf0_f4_fa],
    },
    skirt: [0xf2_f6_fa, 0xdc_e6_f0],
    frame: 0x5a_7a_9a,
  },
  holly: {
    needles: [0x1c_38_22, 0x20_40_26, 0x18_30_1e],
    snow: [0xfa_fa_f6, 0xff_ff_ff],
    baubles: {
      dark: [0x9a_10_1c, 0x7a_0c_16],
      light: [0xf6_e4_c8, 0xfa_d6_d0],
    },
    skirt: [0xf8_f0_e4, 0xec_d0_c4],
    frame: 0xa8_24_2a,
  },
  gilded: {
    needles: [0x22_3a_26, 0x26_40_2a, 0x1c_32_20],
    snow: [0xfb_f5_e8, 0xff_fa_f0],
    baubles: {
      dark: [0x5a_3a_0e, 0x3a_2a_10],
      light: [0xf2_d2_7a, 0xf6_e0_a0],
    },
    skirt: [0xfa_f2_e2, 0xee_dc_b8],
    frame: 0xb8_8a_3a,
  },
  midnight: {
    needles: [0x14_1e_30, 0x18_24_36, 0x10_1a_2a],
    snow: [0xf0_f2_f8, 0xfa_fa_ff],
    baubles: {
      dark: [0x2a_1a_4a, 0x1a_1a_3a],
      light: [0xe6_e8_f0, 0xd6_dc_f0],
    },
    skirt: [0xf0_f0_f6, 0xd8_da_e8],
    frame: 0x2a_30_4a,
  },
};

/** The baubles among the boughs at an angle: deep red, gold, ice blue, plum, silver. */
const BAUBLES = [0xc0_1e_2a, 0xe2_b0_3a, 0x5a_9a_d8, 0x8a_2a_7a, 0xdc_de_e6];

/** The lights', the lanterns' and the snowflake's glow, by light. */
const GLOW: Record<LightId, number> = { day: 1.6, golden: 4, night: 9 };

const standard = (
  color: number,
  extra: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

/** The skirt: cream knit, rows of small V stitches (light values only). */
function knitTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (context) => {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 128, 128);
    context.strokeStyle = "rgba(120,100,80,0.16)";
    context.lineWidth = 2;
    for (let y = 0; y < 128; y += 10) {
      for (let x = 0; x < 128; x += 10) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + 5, y + 8);
        context.lineTo(x + 10, y);
        context.stroke();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export const tree: SceneDefinition = {
  id: "tree",
  limits: { maxW: 1, maxH: 1 },
  angled: { yaw: 38, pitch: 22, fov: 24, zoom: 1, targetY: 0 },
  sun: { azimuth: -50, elevation: 40, color: 0xff_f0_e0, intensity: 2.2 },
  hemisphere: { sky: 0xdc_e6_f6, bounce: 0xff_f4_e8, intensity: 0.6 },
  ground: 0xf7_f4_ee,
  snow: 0,
  hero: {
    environment: 0.5,
    exposure: 1,
    light: { sunAngled: 2.2, sunFaced: 1.02, skyAngled: 0.6, skyFaced: 0.36 },
    bloom: { strength: 0.6, radius: 0.25, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, choice, motion = false }) {
    const half = size / 2;
    const group = new THREE.Group();
    const flatness = { value: 0 };

    // Six tiers, each a drooping skirt wider than the one above; seen from
    // above, every module is the top of the highest tier over it
    const tiers = 6;
    // The lowest tier just covers the code's sides; its corners (the
    // finder eyes) stay low, as wreaths on the skirt
    const reach = half * 1.2;
    const height = size * 1.0;
    const border = 0.6;
    const treeAt = (x: number, z: number) => {
      const r = Math.hypot(x, z);
      let top = border;
      for (let k = 0; k < tiers; k++) {
        const f = k / tiers;
        const radius = reach * (1 - f) ** 0.92;
        if (r >= radius) continue;
        const foot = height * f * 0.92 + border;
        const rise = (height / tiers) * 1.9;
        const u = r / radius;
        // A bough rises from its tip to the trunk, steeper near the tip
        top = Math.max(top, foot + rise * (1 - u) ** 0.75);
      }
      return Math.min(top, height + border);
    };

    const needleMap = cardTexture("needle");
    const needles = new THREE.MeshStandardMaterial({
      map: needleMap,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.75,
    });
    const snowCards = new THREE.MeshStandardMaterial({
      map: cardTexture("snow", true),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.9,
    });
    const bed = standard(0x1c_36_26, { roughness: 0.9 });
    const snowBed = standard(0xf4_f7_fa, {
      roughness: 0.9,
      emissive: 0xf4_f7_fa,
      emissiveIntensity: 0,
    });
    snowCards.emissive.setHex(0xff_ff_ff);
    snowCards.emissiveIntensity = 0;
    const core = standard(0x1a_3a_24, { roughness: 1 });
    const iron = standard(0x1e_1e_22, { roughness: 0.5, metalness: 0.4 });
    const tile = tileHalf(size);
    const floor = standard(0xf8_f5_ef, { roughness: 0.92 });
    const stone = standard(0xe6_e0_d6, { roughness: 0.85 });
    const gold = standard(0xd6_b0_5a, { metalness: 0.7, roughness: 0.3 });
    const knit = knitTexture();
    knit.repeat.set(quietHalf(size) / 1.2, quietHalf(size) / 1.2);
    const skirt = standard(0xf6_ef_e2, { map: knit, roughness: 0.95 });
    const glint = (color: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.22,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      });
    const palette = PALETTES[choice?.colour ?? "mixed"] ?? PALETTES.mixed;
    const glintsDark = [0, 1, 2].map((i) =>
      glint(palette.baubles.dark[i % palette.baubles.dark.length] as number),
    );
    const glintsLight = [0, 1, 2].map((i) =>
      glint(palette.baubles.light[i % palette.baubles.light.length] as number),
    );
    const bulb = new THREE.MeshStandardMaterial({
      color: 0xff_f2_c8,
      emissive: 0xff_c8_70,
      emissiveIntensity: 3,
      transparent: true,
    });
    const pane = new THREE.MeshStandardMaterial({
      color: 0xff_e8_c0,
      emissive: 0xff_b0_50,
      emissiveIntensity: 2,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const flake = new THREE.MeshStandardMaterial({
      color: 0xff_fa_f0,
      emissive: 0xff_e8_c8,
      emissiveIntensity: 2,
      transparent: true,
    });
    flattenAsItFaces(
      [
        needles,
        snowCards,
        bed,
        snowBed,
        core,
        iron,
        floor,
        skirt,
        ...glintsDark,
        ...glintsLight,
      ],
      flatness,
    );

    // At an angle the sprigs take their lush pose, long boughs reaching out
    // and drooping over the tier below; as it faces you they tidy into
    // their modules
    const tidy = { value: 0 };
    lushCards(needles, tidy);
    lushCards(snowCards, tidy);
    const needleShadow = cardDepth(needles.map, tidy);
    const snowShadow = cardDepth(snowCards.map, tidy);
    const modules = size * size;
    const darkNeedles = new Cards(
      needles,
      modules * 10 + 400,
      "dark",
      needleShadow,
    );
    const lightSnow = new Cards(
      snowCards,
      modules * 8 + 400,
      "light",
      snowShadow,
    );
    const underNeedles = new Cards(
      needles,
      modules * 24 + 400,
      "under",
      needleShadow,
    );
    const baubleMap = cardTexture("bauble");
    const baubleMaterial = new THREE.MeshStandardMaterial({
      map: baubleMap,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.35,
      metalness: 0.1,
    });
    lushCards(baubleMaterial, tidy);
    const baubleCards = new Cards(
      baubleMaterial,
      modules + 200,
      "under",
      cardDepth(baubleMap, tidy),
      1,
    );
    const underSnow = new Cards(
      snowCards,
      modules * 6 + 400,
      "under",
      snowShadow,
    );
    const pickOf = (list: number[]) =>
      list[Math.floor(rand() * list.length)] as number;
    /** The boughs' greens at an angle: livelier than the code's dark tips (never seen from above) */
    const boughGreens = (p: TreePalette) =>
      p.needles.map((c) => new THREE.Color(c).multiplyScalar(1.7).getHex());

    // The finder eyes: a wreath round a lantern; the lantern stands on the
    // eye's dark 3 × 3 middle
    const eyes = finderOrigins(size);
    const inEyeMiddle = (x: number, y: number) =>
      eyes.some(
        (e) => x >= e.x + 2 && x <= e.x + 4 && y >= e.y + 2 && y <= e.y + 4,
      );

    // Accents: glossy baubles, dark on dark modules, light on light ones
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`tree-accents:${size}`)),
    );
    const accentAt = new Map(accents.map((a, i) => [`${a.x},${a.y}`, i]));
    group.userData.accentCount = accents.length;

    const bedGeometry = new THREE.PlaneGeometry(1, 1);
    bedGeometry.rotateX(-Math.PI / 2);
    const inside = (i: number, j: number) =>
      i >= 0 && j >= 0 && i < size && j < size;
    const heightOf = (i: number, j: number) =>
      inside(i, j) ? treeAt(i - half + 0.5, j - half + 0.5) : 0;
    const bedTop: number[][] = [];

    for (let y = 0; y < size; y++) {
      bedTop.push([]);
      for (let x = 0; x < size; x++) {
        const x0 = x - half;
        const z0 = y - half;
        const mx = x0 + 0.5;
        const mz = z0 + 0.5;
        const isDark = Boolean(dark[y]?.[x]);
        const accent = accentAt.get(`${x},${y}`);
        const top = treeAt(mx, mz);
        const bedY = top - 0.12;
        bedTop[y]?.push(bedY);
        const columnHeight = Math.max(0.05, bedY - 0.02);
        const column = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, columnHeight, 0.96),
          core,
        );
        column.position.set(mx, columnHeight / 2, mz);
        group.add(column);
        const bough = new THREE.Mesh(bedGeometry, isDark ? bed : snowBed);
        bough.position.set(mx, bedY, mz);
        bough.receiveShadow = true;
        group.add(bough);

        // Each face the column shows (down to a lower neighbour, or the
        // floor past the code's edge) is a bough's edge: sprigs drooping
        // out, snow lying along its top, out of sight from above
        for (const [dx, dz] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as const) {
          const drop = bedY - heightOf(x + dx, y + dz);
          if (drop <= 0.08) continue;
          const count = Math.min(22, 2 + Math.round(drop * 5));
          const facing = Math.atan2(dx, dz);
          for (let k = 0; k < count; k++) {
            const snowy = k < 2 && !isDark;
            const sprig = snowy ? 0.3 + rand() * 0.06 : 0.38 + rand() * 0.16;
            const along = (rand() - 0.5) * 0.6;
            const out = 0.39 + rand() * 0.04;
            const foot = snowy
              ? bedY - 0.04 - sprig
              : bedY - 0.04 - sprig - rand() * Math.max(0, drop - sprig);
            (snowy ? underSnow : underNeedles).add(
              x0,
              z0,
              new THREE.Vector3(
                mx + (dx !== 0 ? dx * out : along),
                foot,
                mz + (dz !== 0 ? dz * out : along),
              ),
              new THREE.Euler(
                0.08 + rand() * 0.18,
                facing + (rand() - 0.5) * 0.5,
                (rand() - 0.5) * 0.5,
                "YXZ",
              ),
              sprig,
              snowy ? pickOf(palette.snow) : pickOf(palette.needles),
              snowy ? 0.95 : 0.7 + rand() * 0.3,
              bedY - 0.01,
              {
                scale: snowy ? 1.6 : 2.3,
                push: new THREE.Vector3(dx * 0.35, -0.12, dz * 0.35),
                droop: snowy ? 0 : 0.45,
              },
            );
          }
        }

        // The garnish: long boughs that crowd the tree at an angle, reaching
        // out and drooping over the tier below, and sink into it as it
        // faces you (tidy, they're inside the column, out of sight)
        const hidden = bedY - 0.04;
        const outwards = Math.atan2(mx, mz);
        const boughs = isDark ? 4 : 2;
        for (let k = 0; k < boughs; k++) {
          const a = outwards + (rand() - 0.5) * 2.4;
          const sprig = 0.26 + rand() * 0.06;
          const foot = hidden - sprig - 0.02;
          underNeedles.add(
            x0,
            z0,
            new THREE.Vector3(
              mx + Math.sin(a) * 0.1,
              foot,
              mz + Math.cos(a) * 0.1,
            ),
            new THREE.Euler(-(0.6 + rand() * 0.4), a, 0, "YXZ"),
            sprig,
            pickOf(palette.needles),
            0.72 + rand() * 0.28,
            hidden,
            {
              scale: 2.8 + rand() * 0.7,
              push: new THREE.Vector3(
                Math.sin(a) * 0.25,
                top - foot - 0.06,
                Math.cos(a) * 0.25,
              ),
              droop: 0.35,
            },
          );
        }
        for (let k = 0; k < (isDark ? 0 : 3); k++) {
          const a = rand() * Math.PI * 2;
          const clump = 0.24;
          const foot = hidden - clump - 0.02;
          underSnow.add(
            x0,
            z0,
            new THREE.Vector3(mx, foot, mz),
            new THREE.Euler(-0.9, a, 0, "YXZ"),
            clump,
            pickOf(palette.snow),
            0.96,
            hidden,
            {
              scale: 2.6 + rand() * 0.8,
              push: new THREE.Vector3(
                (rand() - 0.5) * 0.5,
                top - foot + 0.08 + rand() * 0.1,
                (rand() - 0.5) * 0.5,
              ),
            },
          );
        }

        // Now and then a bauble among the boughs, a round card turned to
        // the angled view so it reads as a ball (sunk as it faces you)
        if (rand() < 0.16) {
          const size = 0.2;
          const foot = hidden - size - 0.02;
          baubleCards.add(
            x0,
            z0,
            new THREE.Vector3(mx, foot, mz),
            new THREE.Euler(0, (tree.angled.yaw * Math.PI) / 180, 0, "YXZ"),
            size,
            pickOf(BAUBLES),
            0.9 + rand() * 0.1,
            hidden,
            {
              scale: 2.4 + rand() * 0.8,
              push: new THREE.Vector3(
                (rand() - 0.5) * 0.4,
                top - foot - 0.1,
                (rand() - 0.5) * 0.4,
              ),
              // Tilted back to face the angled view's eye
              droop: (-tree.angled.pitch * Math.PI) / 180,
            },
          );
        }

        if (inEyeMiddle(x, y)) {
          continue;
        }
        if (accent !== undefined) {
          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 18, 14),
            isDark
              ? glintsDark[accent % glintsDark.length]
              : glintsLight[accent % glintsLight.length],
          );
          ball.position.set(mx, top + 0.12, mz);
          ball.userData.accent = true;
          group.add(ball);
          continue;
        }
        if (isDark) {
          // A bough tip: sprigs fanning out over the bed, lying low
          const count = 5 + Math.floor(rand() * 3);
          const turn = rand() * Math.PI * 2;
          for (let k = 0; k < count; k++) {
            const a = turn + (k / count) * Math.PI * 2;
            darkNeedles.add(
              x0,
              z0,
              new THREE.Vector3(mx, bedY + 0.02 + rand() * 0.06, mz),
              new THREE.Euler(-1.25 - rand() * 0.2, a, 0, "YXZ"),
              0.36 + rand() * 0.08,
              pickOf(palette.needles),
              0.75 + rand() * 0.25,
              Number.POSITIVE_INFINITY,
              // Sunk at an angle, under the garnish's livelier boughs; they
              // rise into the code as it faces you
              { scale: 0.3, push: new THREE.Vector3(0, -0.9, 0) },
            );
          }
        } else {
          // Snow settled on the tip: soft clumps over the snow bed
          const count = 3 + Math.floor(rand() * 2);
          for (let k = 0; k < count; k++) {
            const a = rand() * Math.PI * 2;
            lightSnow.add(
              x0,
              z0,
              new THREE.Vector3(
                mx + Math.cos(a) * 0.08,
                bedY + 0.02,
                mz + Math.sin(a) * 0.08,
              ),
              new THREE.Euler(-1.35 - rand() * 0.15, a, 0, "YXZ"),
              0.34 + rand() * 0.08,
              pickOf(palette.snow),
              0.95 + rand() * 0.05,
              Number.POSITIVE_INFINITY,
              // Sunk at an angle: the snow there is the garnish's, placed
              // at random; these rise into the code as it faces you
              { scale: 0.3, push: new THREE.Vector3(0, -0.9, 0) },
            );
          }
        }
      }
    }
    const cardSets = [
      darkNeedles,
      lightSnow,
      underNeedles,
      underSnow,
      baubleCards,
    ];
    for (const cards of cardSets) {
      cards.finish();
      group.add(cards.mesh);
    }
    group.userData.droppedCards = cardSets.reduce(
      (total, cards) => total + cards.dropped,
      0,
    );

    // The lanterns in the eyes: dark iron, a warm glow on their sides
    const glowing: THREE.Object3D[] = [];
    for (const eye of eyes) {
      let base = 0;
      for (let y = eye.y + 2; y <= eye.y + 4; y++) {
        for (let x = eye.x + 2; x <= eye.x + 4; x++) {
          base = Math.max(base, bedTop[y]?.[x] ?? 0);
        }
      }
      const lantern = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 2.4), iron);
      body.position.y = 0.55;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.62, 0.6, 4), iron);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.4;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.06, 8, 16),
        iron,
      );
      ring.position.y = 1.78;
      lantern.add(body, roof, ring);
      // Its panes: upright, so edge-on from above
      for (let s = 0; s < 4; s++) {
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.8), pane);
        glass.rotation.y = (s * Math.PI) / 2;
        glass.position.set(
          Math.sin((s * Math.PI) / 2) * 1.21,
          0.55,
          Math.cos((s * Math.PI) / 2) * 1.21,
        );
        glass.userData.upright = true;
        glass.userData.keep = true;
        lantern.add(glass);
        glowing.push(glass);
      }
      lantern.position.set(eye.x + 3.5 - half, base, eye.y + 3.5 - half);
      lantern.traverse((o) => {
        o.castShadow = true;
      });
      group.add(lantern);
    }

    // The knitted skirt round the trunk, light, in the quiet zone and under
    // the lowest boughs
    const skirtDisc = new THREE.Mesh(
      new THREE.CircleGeometry(quietHalf(size) - 0.1, 72),
      skirt,
    );
    skirtDisc.rotation.x = -Math.PI / 2;
    skirtDisc.position.y = 0.012;
    skirtDisc.receiveShadow = true;
    group.add(skirtDisc);

    // A string of warm lights spiralling down the tiers, and a glowing
    // snowflake on top (they fade as the code faces you)
    const lights = new THREE.Group();
    const turns = 4.2;
    const steps = Math.round(size * 6);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = f * turns * Math.PI * 2;
      const r = half * (0.08 + 0.86 * f);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bulb);
      b.position.set(x, treeAt(x, z) + 0.28, z);
      lights.add(b);
    }
    lights.userData.keep = true;
    group.add(lights);
    const snowflake = new THREE.Group();
    for (let arm = 0; arm < 3; arm++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), flake);
      bar.rotation.z = (arm * Math.PI) / 3;
      snowflake.add(bar);
      for (const end of [-1, 1]) {
        for (const tick of [-1, 1]) {
          const twig = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.55, 0.1),
            flake,
          );
          const along = new THREE.Vector3(0, end * 0.85, 0).applyAxisAngle(
            new THREE.Vector3(0, 0, 1),
            (arm * Math.PI) / 3,
          );
          twig.position.copy(along);
          twig.rotation.z = (arm * Math.PI) / 3 + tick * 0.75;
          snowflake.add(twig);
        }
      }
    }
    snowflake.position.set(0, height + border + 1.4, 0);
    snowflake.userData.keep = true;
    group.add(snowflake);

    // The tile, and the frame round it
    group.add(createTile({ floor, half: tile, side: stone, trim: gold }));
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "knit";
    const frameColour = standard(palette.frame, { roughness: 0.7 });
    const cream = standard(palette.skirt[0], { roughness: 0.9 });
    const r = tile - BAND * 0.5;
    if (frameId === "birch") {
      const bark = standard(0xee_ea_e2, { roughness: 0.8 });
      const mark = standard(0x2a_26_22, { roughness: 0.9 });
      for (const p of squareLoop(r, 0.7)) {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.32, 0.5 + rand() * 0.7, 12),
          bark,
        );
        log.position.set(p.x + (rand() - 0.5) * 0.3, 0.4, p.y);
        frame.add(log);
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.305, 0.305, 0.05, 12),
          mark,
        );
        band.position.set(log.position.x, 0.25 + rand() * 0.3, p.y);
        frame.add(band);
      }
    } else if (frameId === "lanterns") {
      // A low stone ledge round the band, a lantern on it every few steps
      for (let s = 0; s < 4; s++) {
        const ledge = new THREE.Mesh(
          new THREE.BoxGeometry(r * 2 + 1.4, 0.3, 1.4),
          frameColour,
        );
        ledge.rotation.y = (s * Math.PI) / 2;
        ledge.position.set(
          Math.sin((s * Math.PI) / 2) * r,
          0.15,
          Math.cos((s * Math.PI) / 2) * r,
        );
        frame.add(ledge);
      }
      for (const p of squareLoop(r, 2.4)) {
        const small = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), iron);
        box.position.y = 0.6;
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.44, 0.42),
          pane,
        );
        glass.position.y = 0.6;
        glass.userData.keep = true;
        glowing.push(glass);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 4), iron);
        cap.rotation.y = Math.PI / 4;
        cap.position.y = 1.05;
        small.add(box, glass, cap);
        small.position.set(p.x, 0, p.y);
        frame.add(small);
      }
    } else {
      // A chunky knitted border: rounded stitches in two yarns
      for (const [i, p] of squareLoop(r, 0.62).entries()) {
        const stitch = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.26, 0.5, 4, 10),
          i % 6 < 3 ? frameColour : cream,
        );
        stitch.rotation.set(
          Math.PI / 2,
          0,
          Math.abs(p.x) > Math.abs(p.y) ? 0 : Math.PI / 2,
        );
        stitch.position.set(p.x, 0.27, p.y);
        frame.add(stitch);
      }
    }
    frame.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    group.add(frame);

    const framePoints: THREE.Vector3[] = [
      new THREE.Vector3(0, height + border + 2.8, 0),
    ];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      framePoints.push(
        new THREE.Vector3((sx as number) * tile, 0.6, (sz as number) * tile),
        new THREE.Vector3((sx as number) * tile, -SLAB, (sz as number) * tile),
      );
    }
    group.userData.framePoints = framePoints;
    group.userData.radius = tile * Math.SQRT2;
    group.userData.faceRadius = tile;
    group.userData.heightAt = treeAt;

    let glow = GLOW[(choice?.light as LightId) ?? "day"] ?? GLOW.day;
    let away = 0;
    const apply = (time: number) => {
      const breath = 0.85 + 0.15 * Math.sin(time * 2.1);
      bulb.emissiveIntensity = glow * breath;
      bulb.opacity = 1 - away;
      pane.emissiveIntensity = glow * 0.5 * breath;
      pane.opacity = 1 - away;
      flake.emissiveIntensity = glow * 0.7 * breath;
      flake.opacity = 1 - away;
      lights.visible = away < 0.99;
      snowflake.visible = away < 0.99;
      for (const object of glowing) object.visible = away < 0.99;
      if (motion) {
        snowflake.rotation.y = time * 0.3;
      }
    };
    // The snow beds are needle green at an angle (the tiers one green
    // body, snow only where the garnish lies) and turn white as it faces you
    const bedAngled = new THREE.Color();
    const bedFaced = new THREE.Color();
    let bedTurn = 0;
    const darkAngled = new THREE.Color();
    const darkFaced = new THREE.Color();
    const applyBed = () => {
      snowBed.color.copy(bedAngled).lerp(bedFaced, bedTurn);
      snowBed.emissive.copy(bedFaced);
      bed.color.copy(darkAngled).lerp(darkFaced, bedTurn);
    };
    // The cards' tone comes from the palette through their instance colours
    const recolour = (p: TreePalette) => {
      const colour = new THREE.Color();
      const reRoll = createRandom(seedFrom(`tree-tones:${size}`));
      for (const [cards, list, from] of [
        [darkNeedles, p.needles, 0.75],
        [lightSnow, p.snow, 0.95],
        [underNeedles, boughGreens(p), 0.7],
        [underSnow, p.snow, 0.95],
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
      darkAngled.setHex(boughGreens(p)[0] as number);
      darkFaced.setHex(p.needles[0] as number);
      bedAngled.setHex(boughGreens(p)[0] as number);
      bedFaced.setHex(p.snow[0] as number);
      applyBed();
      skirt.color.setHex(p.skirt[0]);
      cream.color.setHex(p.skirt[0]);
      frameColour.color.setHex(p.frame);
      glintsDark.forEach((m, i) => {
        m.color.setHex(p.baubles.dark[i % p.baubles.dark.length] as number);
      });
      glintsLight.forEach((m, i) => {
        m.color.setHex(p.baubles.light[i % p.baubles.light.length] as number);
      });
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
      // The sprigs tidy into their modules over the middle of the turn
      const g = Math.min(1, Math.max(0, (t - 0.3) / 0.55));
      tidy.value = g * g * (3 - 2 * g);
      const k = Math.min(1, Math.max(0, (t - 0.45) / 0.45));
      bedTurn = k * k * (3 - 2 * k);
      applyBed();
      // Facing you, the baubles go matte: with the light and the eye both
      // straight above, a gloss would put a white spot on a dark module.
      // And the pale parts glow a touch, so they stay light in any light
      for (const glossy of [...glintsDark, ...glintsLight]) {
        glossy.clearcoat = 0.9 * (1 - flatness.value);
        glossy.roughness = 0.24 + 0.76 * flatness.value;
      }
      for (const lightPart of [snowCards, snowBed]) {
        lightPart.emissiveIntensity = 0.38 * flatness.value;
      }
      away = Math.min(1, Math.max(0, (t - 0.55) / 0.35));
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};
