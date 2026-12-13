import * as THREE from "three";
import { footprint } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Books: stacks of books left on a long reading table. Each part is one
 * stack; from above only the covers show, and the covers are the dark
 * modules. At an angle you see what the covers hide: cream page edges,
 * spines, and a ribbon marker hanging out here and there.
 */
export const books: SceneDefinition = {
  id: "books",
  limits: { maxW: 3, maxH: 2 },
  angled: { yaw: 30, pitch: 30, fov: 30, zoom: 1.0, targetY: 0.3 },
  sun: { azimuth: -70, elevation: 22, color: 0xff_ec_d4, intensity: 2.4 },
  hemisphere: { sky: 0xf3_f2_ef, bounce: 0xf7_f5_f0, intensity: 2.1 },
  bed: 0x1c_1d_22,
  ground: 0xf4_f2_ee,
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const matte = (color: number, roughness = 0.75) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    // Covers close to the bed's tone, so a camera sees one dark run
    const covers = [0x17_19_1e, 0x16_1d_30, 0x1c_1e_23, 0x18_21_1c].map(
      (color) => matte(color, 0.7)
    );
    const pages = matte(0xf1_ec_df, 0.95);
    const spines = [matte(0x15_5d_fc, 0.5), matte(0xe9_e7_e2, 0.7)];
    const marker = matte(0x15_5d_fc, 0.5);
    // Books turn a few degrees at most, and stay inside their footprint
    const maxTurn = 0.06;
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const count = 1 + Math.floor(rand() * (w * d > 2 ? 4 : 5));
      let y = 0;
      for (let i = 0; i < count; i++) {
        const turn = (rand() - 0.5) * 2 * maxTurn;
        const room = 0.12 + Math.max(w, d) * Math.abs(Math.sin(turn));
        const bw = w - room - rand() * 0.12;
        const bd = d - room - rand() * 0.12;
        const thick = 0.16 + rand() * 0.18;
        const cover = covers[Math.floor(rand() * covers.length)];
        const spine =
          rand() < 0.3 ? spines[Math.floor(rand() * spines.length)] : cover;
        // Faces +x, -x, +y, -y, +z, -z: the spine on -x, pages on the rest
        const book = new THREE.Mesh(new THREE.BoxGeometry(bw, thick, bd), [
          pages,
          spine,
          cover,
          cover,
          pages,
          pages,
        ]);
        const slide = room / 2 - 0.06;
        book.position.set(
          cx + (rand() - 0.5) * slide,
          y + thick / 2,
          cz + (rand() - 0.5) * slide
        );
        book.rotation.y = turn + (rand() < 0.5 ? 0 : Math.PI);
        book.castShadow = true;
        book.receiveShadow = true;
        group.add(book);
        if (rand() < 0.22) {
          // A ribbon marker down the page edge
          const ribbon = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, thick * 0.5 + 0.18, 0.012),
            marker
          );
          ribbon.position.set(
            (rand() - 0.5) * bw * 0.5,
            -0.09,
            bd / 2 + 0.007
          );
          book.add(ribbon);
        }
        y += thick;
      }
    }
    return group;
  },
};
