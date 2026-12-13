import * as THREE from "three";
import { footprint, grainTexture, paintTexture, worldUVs } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Gifts: wrapped boxes of every size on white paper. Each part is one box
 * whose lid covers its dark modules. The blue ribbon is tied round the box
 * under the lid: at an angle it shows on every side, from above the plain
 * lids are the code.
 */
export const gifts: SceneDefinition = {
  id: "gifts",
  limits: { maxW: 3, maxH: 3 },
  angled: { yaw: 32, pitch: 33, fov: 28, zoom: 1.12, targetY: 0.4 },
  sun: { azimuth: -40, elevation: 34, color: 0xff_f4_e8, intensity: 2.2 },
  hemisphere: { sky: 0xf0_f3_fa, bounce: 0xff_ff_ff, intensity: 2.2 },
  bed: 0x24_26_2c,
  sky: { top: 0xe9_ec_f2, horizon: 0xf7_f6_f3 },
  ground: 0xf6_f6_f7,
  // White tissue paper under the boxes
  groundMap: () => grainTexture("#f7f7f8", Math.random, { spread: 7 }),
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const matte = (color: number, roughness = 0.7) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    // Only the lids show from above, so they are always ink; the boxes
    // under them are wrapped in blue, white or ink, the ribbon in the other
    const lids = [matte(0x1c_1e_24), matte(0x24_27_2e)];
    // Wrapping papers for the sides: dots, stripes or plain, in the house
    // blue, white and ink (the sides vanish from above, so any pattern)
    const paperOf = (
      base: string,
      mark: string,
      kind: "dots" | "stripes" | "plain",
    ) =>
      new THREE.MeshStandardMaterial({
        map: paintTexture(64, 64, (context) => {
          context.fillStyle = base;
          context.fillRect(0, 0, 64, 64);
          context.fillStyle = mark;
          if (kind === "dots") {
            for (const [x, y] of [
              [16, 16],
              [48, 48],
            ]) {
              context.beginPath();
              context.arc(x, y, 5, 0, Math.PI * 2);
              context.fill();
            }
          } else if (kind === "stripes") {
            for (let x = 0; x < 64; x += 16) {
              context.fillRect(x, 0, 5, 64);
            }
          }
        }),
        roughness: 0.62,
      });
    const blue = matte(0x15_5d_fc, 0.5);
    const white = matte(0xf2_f2_f0, 0.6);
    const tagCard = matte(0xfa_f9_f6, 0.8);
    const tagString = matte(0x9a_9c_a3, 0.8);
    // The bows are ink satin: they catch the light at an angle and stay dark
    // from above
    const satin = new THREE.MeshStandardMaterial({
      color: 0x1c_1e_24,
      roughness: 0.32,
      metalness: 0.2,
    });
    const wraps = [
      { paper: paperOf("#155dfc", "#f4f6fb", "dots"), ribbon: white },
      { paper: paperOf("#f4f4f2", "#155dfc", "stripes"), ribbon: blue },
      { paper: paperOf("#f4f4f2", "#1c1e24", "dots"), ribbon: blue },
      { paper: paperOf("#24272e", "#e9e9ec", "stripes"), ribbon: blue },
      { paper: paperOf("#155dfc", "#155dfc", "plain"), ribbon: white },
    ];
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const box = new THREE.Group();
      box.position.set(cx, 0, cz);
      const small = Math.min(w, d);
      const height = 0.4 + rand() * 0.55 + small * 0.22;
      const lidMaterial = lids[Math.floor(rand() * lids.length)];
      const wrap = wraps[Math.floor(rand() * wraps.length)];
      const ribbon = wrap.ribbon;

      const bodyGeometry = new THREE.BoxGeometry(
        w - 0.14,
        height - 0.12,
        d - 0.14,
      );
      worldUVs(
        bodyGeometry,
        { w: w - 0.14, h: height - 0.12, d: d - 0.14 },
        { u: 2.5, v: 2.5 },
      );
      const body = new THREE.Mesh(bodyGeometry, wrap.paper);
      body.position.y = (height - 0.12) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      box.add(body);
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.06, 0.16, d - 0.06),
        lidMaterial,
      );
      lid.position.y = height - 0.08;
      lid.castShadow = true;
      lid.receiveShadow = true;
      box.add(lid);

      // Ribbon round the box under the lid, a band each way: it shows on
      // the sides at an angle and the lid hides it from above
      const band = 0.12 + small * 0.03;
      const bodyHeight = height - 0.12;
      const off = w > d ? (rand() - 0.5) * (w - small) * 0.5 : 0;
      const across = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.13, bodyHeight, band),
        ribbon,
      );
      across.position.y = bodyHeight / 2;
      const down = new THREE.Mesh(
        new THREE.BoxGeometry(band, bodyHeight, d - 0.13),
        ribbon,
      );
      down.position.set(off, bodyHeight / 2, 0);
      box.add(across, down);

      // A bow on the larger lids, where two modules meet
      if (w > 1 && d > 1) {
        const crossX = Math.floor(w / 2) - w / 2;
        const crossZ = Math.floor(d / 2) - d / 2;
        const loop = 0.17 + small * 0.03;
        const tube = loop * 0.26;
        for (const side of [-1, 1]) {
          const bow = new THREE.Mesh(
            new THREE.TorusGeometry(loop, tube, 10, 24),
            satin,
          );
          bow.position.set(
            crossX + side * loop * 0.85,
            height + loop * 0.55,
            crossZ,
          );
          bow.rotation.set(0, side * 0.5, side * 0.55);
          bow.scale.set(1, 0.8, 0.6);
          bow.castShadow = true;
          box.add(bow);
        }
        // Two tails from the bow down the front, under the lid's edge
        for (const side of [-1, 1]) {
          const tail = new THREE.Mesh(
            new THREE.BoxGeometry(band * 0.8, bodyHeight * 0.55, 0.01),
            ribbon,
          );
          tail.position.set(
            crossX + side * band * 0.9,
            bodyHeight * 0.68,
            (d - 0.14) / 2 + 0.008,
          );
          tail.rotation.z = side * 0.16;
          box.add(tail);
        }
      }
      // A white tag on a string on some boxes, on the side under the lid
      if (rand() < 0.22) {
        const tag = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.12, 0.006),
          tagCard,
        );
        tag.position.set(
          (rand() - 0.5) * (w - 0.5),
          bodyHeight * 0.45,
          (d - 0.14) / 2 + 0.012,
        );
        tag.rotation.z = (rand() - 0.5) * 0.5;
        const string = new THREE.Mesh(
          new THREE.BoxGeometry(0.008, bodyHeight * 0.4, 0.004),
          tagString,
        );
        string.position.set(
          tag.position.x,
          bodyHeight * 0.68,
          (d - 0.14) / 2 + 0.01,
        );
        box.add(tag, string);
      }
      group.add(box);
    }
    return group;
  },
};
