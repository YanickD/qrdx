import * as THREE from "three";
import { footprint, grainTexture, paintTexture, worldUVs } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Gifts: wrapped presents on white tissue. Each part is one box whose lid
 * covers its dark modules. The lids, the ribbon crossing them and the bows
 * are deep festive colours of the same darkness (bottle green, maroon,
 * navy, ink): a person sees colour, a camera sees one even dark. The bright
 * patterned papers and the ribbon down each side are on the upright faces,
 * which vanish from above.
 */

// Deep tones, all about as dark as ink (sRGB luminance ≈ 0.12–0.13)
const DEEP = {
  green: 0x0b_2f_1d,
  maroon: 0x4e_0b_13,
  navy: 0x0d_22_50,
  ink: 0x1c_1e_24,
} as const;

type Pattern = "dots" | "stripes" | "checks" | "stars";

/** A patterned wrapping paper (the sides only). */
function wrappingPaper(base: string, mark: string, pattern: Pattern) {
  return paintTexture(64, 64, (context) => {
    context.fillStyle = base;
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = mark;
    if (pattern === "dots") {
      for (const [x, y] of [
        [16, 16],
        [48, 48],
      ]) {
        context.beginPath();
        context.arc(x, y, 4.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (pattern === "stripes") {
      for (let x = 0; x < 64; x += 16) {
        context.fillRect(x, 0, 4, 64);
      }
    } else if (pattern === "checks") {
      context.globalAlpha = 0.45;
      for (let i = 0; i < 64; i += 16) {
        context.fillRect(i, 0, 8, 64);
        context.fillRect(0, i, 64, 8);
      }
      context.globalAlpha = 1;
    } else {
      // Small four-point stars
      for (const [x, y] of [
        [16, 18],
        [46, 46],
      ]) {
        context.beginPath();
        context.moveTo(x, y - 7);
        context.lineTo(x + 2, y - 2);
        context.lineTo(x + 7, y);
        context.lineTo(x + 2, y + 2);
        context.lineTo(x, y + 7);
        context.lineTo(x - 2, y + 2);
        context.lineTo(x - 7, y);
        context.lineTo(x - 2, y - 2);
        context.closePath();
        context.fill();
      }
    }
  });
}

export const gifts: SceneDefinition = {
  id: "gifts",
  limits: { maxW: 2, maxH: 2 },
  angled: { yaw: 32, pitch: 27, fov: 28, zoom: 1.1, targetY: 0.5 },
  sun: { azimuth: -40, elevation: 30, color: 0xff_f2_e4, intensity: 2.3 },
  hemisphere: { sky: 0xf0_f3_fa, bounce: 0xff_ff_ff, intensity: 2.2 },
  bed: 0x1c_1e_24,
  sky: { top: 0xe9_ec_f2, horizon: 0xf7_f6_f3 },
  ground: 0xf6_f6_f7,
  // White tissue paper round the boxes
  groundMap: () => grainTexture("#f7f7f8", Math.random, { spread: 7 }),
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const matte = (color: number, roughness = 0.7) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    const paper = (base: string, mark: string, pattern: Pattern) =>
      new THREE.MeshStandardMaterial({
        map: wrappingPaper(base, mark, pattern),
        roughness: 0.6,
      });
    // Each wrap: paper for the sides, the lid's deep tone, and a ribbon that
    // is bright on the sides and deep (same darkness as the lid) on top
    const wraps = [
      {
        paper: paper("#b3202f", "#f1d9a6", "stripes"),
        lid: DEEP.maroon,
        side: 0x2e_7d_4a,
        top: DEEP.green,
      },
      {
        paper: paper("#1f6b40", "#f5f1e8", "dots"),
        lid: DEEP.green,
        side: 0xc8_28_3a,
        top: DEEP.maroon,
      },
      {
        paper: paper("#155dfc", "#f4f6fb", "stars"),
        lid: DEEP.navy,
        side: 0xf4_f1_ea,
        top: DEEP.maroon,
      },
      {
        paper: paper("#efe6d6", "#b3202f", "checks"),
        lid: DEEP.green,
        side: 0xc8_28_3a,
        top: DEEP.maroon,
      },
      {
        paper: paper("#c9a24a", "#f6ecd2", "dots"),
        lid: DEEP.ink,
        side: 0xc8_28_3a,
        top: DEEP.maroon,
      },
    ].map((wrap) => ({
      paper: wrap.paper,
      lid: matte(wrap.lid, 0.75),
      side: matte(wrap.side, 0.45),
      top: matte(wrap.top, 0.6),
    }));
    const tagCard = matte(0xfa_f9_f6, 0.8);
    const tagString = matte(0x9a_9c_a3, 0.8);

    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const box = new THREE.Group();
      box.position.set(cx, 0, cz);
      const small = Math.min(w, d);
      // Close to cubes: a present, not a slab
      const height = 0.55 + rand() * 0.45 + small * 0.25;
      const wrap = wraps[Math.floor(rand() * wraps.length)];
      const lidHeight = 0.18;
      const bodyHeight = height - lidHeight + 0.04;

      const bw = w - 0.16;
      const bd = d - 0.16;
      const bodyGeometry = new THREE.BoxGeometry(bw, bodyHeight, bd);
      worldUVs(
        bodyGeometry,
        { w: bw, h: bodyHeight, d: bd },
        { u: 2.5, v: 2.5 },
      );
      const body = new THREE.Mesh(bodyGeometry, wrap.paper);
      body.position.y = bodyHeight / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      box.add(body);

      // The lid overhangs the box a little, so it reads as a lid
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.04, lidHeight, d - 0.04),
        wrap.lid,
      );
      lid.position.y = height - lidHeight / 2;
      lid.castShadow = true;
      lid.receiveShadow = true;
      box.add(lid);

      // The ribbon: bright down the middle of every side (under the lid)…
      const band = 0.1 + small * 0.03;
      const across = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.02, bodyHeight - 0.02, band),
        wrap.side,
      );
      across.position.y = bodyHeight / 2;
      const down = new THREE.Mesh(
        new THREE.BoxGeometry(band, bodyHeight - 0.02, bd + 0.02),
        wrap.side,
      );
      down.position.y = bodyHeight / 2;
      box.add(across, down);

      // …and deep across the lid, then a bow standing where the bands cross
      const lift = 0.012;
      const topAcross = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.04, lift, band),
        wrap.top,
      );
      const topDown = new THREE.Mesh(
        new THREE.BoxGeometry(band, lift, d - 0.04),
        wrap.top,
      );
      topAcross.position.y = height + lift / 2;
      topDown.position.y = height + lift / 2;
      box.add(topAcross, topDown);

      const loop = 0.11 + small * 0.04;
      const tube = loop * 0.24;
      for (const side of [-1, 1]) {
        const bow = new THREE.Mesh(
          new THREE.TorusGeometry(loop, tube, 10, 28),
          wrap.top,
        );
        // Standing up, splayed out a little either side of the knot
        bow.rotation.set(0, side * 0.6, side * 0.35);
        bow.position.set(side * loop * 0.8, height + loop * 0.75, 0);
        bow.scale.set(1, 0.85, 0.7);
        bow.castShadow = true;
        box.add(bow);
        const tail = new THREE.Mesh(
          new THREE.BoxGeometry(band * 0.7, lift, loop * 1.5),
          wrap.top,
        );
        tail.position.set(side * band * 0.6, height + lift * 1.5, loop * 0.7);
        tail.rotation.y = side * 0.35;
        box.add(tail);
      }
      const knot = new THREE.Mesh(
        new THREE.SphereGeometry(tube * 1.6, 14, 10),
        wrap.top,
      );
      knot.position.set(0, height + tube * 1.2, 0);
      box.add(knot);

      // A white tag on a string on some boxes, on a side under the lid
      if (rand() < 0.3) {
        const tag = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.12, 0.006),
          tagCard,
        );
        tag.position.set(
          (rand() - 0.5) * (w - 0.5) + band,
          bodyHeight * 0.45,
          bd / 2 + 0.012,
        );
        tag.rotation.z = (rand() - 0.5) * 0.5;
        const string = new THREE.Mesh(
          new THREE.BoxGeometry(0.008, bodyHeight * 0.4, 0.004),
          tagString,
        );
        string.position.set(tag.position.x, bodyHeight * 0.68, bd / 2 + 0.01);
        box.add(tag, string);
      }
      group.add(box);
    }
    return group;
  },
};
