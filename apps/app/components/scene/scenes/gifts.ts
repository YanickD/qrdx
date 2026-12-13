import * as THREE from "three";
import { footprint } from "./parts";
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
  angled: { yaw: 32, pitch: 33, fov: 28, zoom: 1.0, targetY: 0.4 },
  sun: { azimuth: -40, elevation: 34, color: 0xff_f4_e8, intensity: 2.2 },
  hemisphere: { sky: 0xf0_f3_fa, bounce: 0xff_ff_ff, intensity: 2.2 },
  bed: 0x24_26_2c,
  ground: 0xf6_f6_f7,
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const matte = (color: number, roughness = 0.7) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    // Only the lids show from above, so they are always ink; the boxes
    // under them are wrapped in blue, white or ink, the ribbon in the other
    const lids = [matte(0x1c_1e_24), matte(0x24_27_2e)];
    const blue = matte(0x15_5d_fc, 0.5);
    const white = matte(0xf2_f2_f0, 0.6);
    const ink = matte(0x2a_2d_35);
    // The bows are ink satin: they catch the light at an angle and stay dark
    // from above
    const satin = new THREE.MeshStandardMaterial({
      color: 0x1c_1e_24,
      roughness: 0.32,
      metalness: 0.2,
    });
    const wraps = [
      { paper: blue, ribbon: white },
      { paper: white, ribbon: blue },
      { paper: ink, ribbon: blue },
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

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.14, height - 0.12, d - 0.14),
        wrap.paper
      );
      body.position.y = (height - 0.12) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      box.add(body);
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.06, 0.16, d - 0.06),
        lidMaterial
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
        ribbon
      );
      across.position.y = bodyHeight / 2;
      const down = new THREE.Mesh(
        new THREE.BoxGeometry(band, bodyHeight, d - 0.13),
        ribbon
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
            satin
          );
          bow.position.set(
            crossX + side * loop * 0.85,
            height + loop * 0.55,
            crossZ
          );
          bow.rotation.set(0, side * 0.5, side * 0.55);
          bow.scale.set(1, 0.8, 0.6);
          bow.castShadow = true;
          box.add(bow);
        }
      }
      group.add(box);
    }
    return group;
  },
};
