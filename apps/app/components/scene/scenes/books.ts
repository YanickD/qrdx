import * as THREE from "three";
import { footprint, grainTexture, paintTexture } from "./parts";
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
  angled: { yaw: 30, pitch: 30, fov: 30, zoom: 1.1, targetY: 0.3 },
  sun: { azimuth: -70, elevation: 22, color: 0xff_ec_d4, intensity: 2.4 },
  hemisphere: { sky: 0xf3_f2_ef, bounce: 0xf7_f5_f0, intensity: 2.1 },
  bed: 0x1c_1d_22,
  sky: { top: 0xe4_e1_db, horizon: 0xf4_f1_ea },
  ground: 0xf5_f3_ef,
  // A pale oak table: long, very faint grain (strong grain inside a light
  // module reads as an edge to a camera)
  groundMap: () =>
    grainTexture("#f4f2ee", Math.random, { spread: 3, streaks: true }),
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const matte = (color: number, roughness = 0.75) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    // Covers close to the bed's tone, so a camera sees one dark run
    const covers = [0x17_19_1e, 0x16_1d_30, 0x1c_1e_23, 0x18_21_1c].map(
      (color) => matte(color, 0.7)
    );
    // Page edges: fine lines of paper
    const pageLines = paintTexture(64, 64, (context) => {
      context.fillStyle = "#f2ecdf";
      context.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        context.fillStyle = `rgba(120,100,80,${0.05 + rand() * 0.07})`;
        context.fillRect(0, y, 64, 1);
      }
    });
    pageLines.repeat.set(1, 3);
    const pages = new THREE.MeshStandardMaterial({
      map: pageLines,
      roughness: 0.95,
    });
    // Cloth spines: two bands near each end and a title block; the house
    // blue on a few, the rest ink, graphite, stone and cream
    const spineCloths = [
      ["#1f2228", "#d9d2c2"],
      ["#3a3d44", "#e6dfcf"],
      ["#b9b3a7", "#2a2d35"],
      ["#e7e0d2", "#2a2d35"],
      ["#1f2c4d", "#d9d2c2"],
      ["#155dfc", "#f4f1ea"],
    ] as const;
    const spines = spineCloths.map(([cloth, ink], index) =>
      new THREE.MeshStandardMaterial({
        map: paintTexture(128, 32, (context) => {
          context.fillStyle = cloth;
          context.fillRect(0, 0, 128, 32);
          context.fillStyle = ink;
          for (const x of [10, 15, 110, 115]) {
            context.fillRect(x, 4, 2, 24);
          }
          if (index % 2 === 0) {
            context.fillRect(48, 12, 32, 8);
          } else {
            context.fillRect(40, 14, 48, 2);
            context.fillRect(52, 18, 24, 2);
          }
        }),
        roughness: 0.8,
      })
    );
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
        // The blue spine is the rare one
        const spine =
          rand() < 0.1
            ? spines[5]
            : spines[Math.floor(rand() * (spines.length - 1))];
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
