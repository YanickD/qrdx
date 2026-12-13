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
  angled: { yaw: 32, pitch: 42, fov: 28, zoom: 1.0, targetY: 0.3 },
  sun: { azimuth: -40, elevation: 34, color: 0xff_f4_e8, intensity: 2.2 },
  hemisphere: { sky: 0xf0_f3_fa, bounce: 0xff_ff_ff, intensity: 2.2 },
  bed: 0x24_26_2c,
  ground: 0xf6_f6_f7,
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const paper = [0x1c_1e_24, 0x2a_2d_35, 0x23_26_2d].map(
      (color) =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0 })
    );
    const ribbon = new THREE.MeshStandardMaterial({
      color: 0x15_5d_fc,
      roughness: 0.55,
      metalness: 0.05,
    });
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const box = new THREE.Group();
      box.position.set(cx, 0, cz);
      const small = Math.min(w, d);
      const height = 0.4 + rand() * 0.55 + small * 0.22;
      const material = paper[Math.floor(rand() * paper.length)];

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.14, height - 0.12, d - 0.14),
        material
      );
      body.position.y = (height - 0.12) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      box.add(body);
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.06, 0.16, d - 0.06),
        material
      );
      lid.position.y = height - 0.08;
      lid.castShadow = true;
      lid.receiveShadow = true;
      box.add(lid);

      // Ribbon round the box under the lid, a band each way: it shows on
      // the sides at an angle and the lid hides it from above
      const band = 0.08 + small * 0.025;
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
        const loop = 0.13 + small * 0.03;
        const tube = loop * 0.26;
        for (const side of [-1, 1]) {
          const bow = new THREE.Mesh(
            new THREE.TorusGeometry(loop, tube, 10, 24),
            ribbon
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
