import * as THREE from "three";
import { footprint } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Gifts: wrapped boxes of every size on white paper. Each part is one box
 * whose lid covers its dark modules; the blue ribbon crossing the lid stays
 * dark enough for a camera, so from above the code reads through the
 * wrapping. The ribbon down the sides and the bows' loops are what the
 * angle shows.
 */
export const gifts: SceneDefinition = {
  id: "gifts",
  limits: { maxW: 3, maxH: 3 },
  angled: { yaw: 32, pitch: 42, fov: 28, zoom: 0.78, targetY: 0.4 },
  sun: { azimuth: -40, elevation: 34, color: 0xff_f4_e8, intensity: 2.2 },
  hemisphere: { sky: 0xee_f1_f8, bounce: 0xff_ff_ff, intensity: 1.7 },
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
      roughness: 0.38,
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

      // Ribbon: one band each way over the lid and down the sides
      const band = 0.1 + small * 0.04;
      const lift = 0.006;
      const across = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.05, height + lift, band),
        ribbon
      );
      across.position.y = (height + lift) / 2;
      const down = new THREE.Mesh(
        new THREE.BoxGeometry(band, height + lift, d - 0.05),
        ribbon
      );
      down.position.y = (height + lift) / 2;
      // On long boxes the ribbon sits off-centre, as wrapped by hand
      const off = w > d ? (rand() - 0.5) * (w - small) * 0.6 : 0;
      down.position.x = off;
      across.castShadow = true;
      down.castShadow = true;
      box.add(across, down);

      // A bow where the bands cross: two loops and a knot, inside the lid
      const loop = small * 0.16 + 0.05;
      const tube = loop * 0.28;
      for (const side of [-1, 1]) {
        const bow = new THREE.Mesh(
          new THREE.TorusGeometry(loop, tube, 10, 24),
          ribbon
        );
        bow.position.set(off + side * loop * 0.85, height + loop * 0.55, 0);
        bow.rotation.set(0, side * 0.5, side * 0.55);
        bow.scale.set(1, 0.8, 0.6);
        bow.castShadow = true;
        box.add(bow);
      }
      const knot = new THREE.Mesh(
        new THREE.SphereGeometry(tube * 1.5, 12, 10),
        ribbon
      );
      knot.position.set(off, height + tube, 0);
      box.add(knot);
      group.add(box);
    }
    return group;
  },
};
