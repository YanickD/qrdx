import * as THREE from "three";
import { QUIET_ZONE } from "../matrix";
import { footprint, grainTexture, paintTexture } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Books: stacks of cloth-bound books on a reading table. Each part is one
 * stack; from above only the covers show, and the covers are the dark
 * modules. Each book is built as a book: two thin cover boards a hair larger
 * than a cream page block, and a cloth spine between them with bands and a
 * title. The covers are deep cloth colours of the same darkness (maroon,
 * bottle green, navy, plum, teal, ink), so a person sees colour and a camera
 * sees one even dark. A mug and a pencil sit on the table past the code.
 */

// Cover cloth and its spine: the spine is the same cloth, lit
const CLOTHS = [
  { cover: 0x4e_0b_13, spine: "#7c1a27", ink: "#e9dcc0" },
  { cover: 0x0b_2f_1d, spine: "#1f5a3a", ink: "#e9dcc0" },
  { cover: 0x0d_22_50, spine: "#1d3a78", ink: "#e9dcc0" },
  { cover: 0x2e_14_33, spine: "#4d2a55", ink: "#e9dcc0" },
  { cover: 0x0a_2b_2e, spine: "#1d4f54", ink: "#e9dcc0" },
  { cover: 0x1c_1e_24, spine: "#2e313a", ink: "#d9d2c2" },
  // The one house-blue cloth, rarer than the rest
  { cover: 0x0d_22_50, spine: "#155dfc", ink: "#f4f1ea" },
] as const;

export const books: SceneDefinition = {
  id: "books",
  limits: { maxW: 2, maxH: 2 },
  angled: { yaw: 30, pitch: 25, fov: 30, zoom: 1.06, targetY: 0.35 },
  sun: { azimuth: -70, elevation: 22, color: 0xff_ec_d4, intensity: 2.4 },
  hemisphere: { sky: 0xf3_f2_ef, bounce: 0xf7_f5_f0, intensity: 2.1 },
  // A shade lighter than the covers: the soft shadow edges darken it
  bed: 0x2a_2c_33,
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
    // Page edges: fine lines of paper
    const pageLines = paintTexture(64, 64, (context) => {
      context.fillStyle = "#f2ecdf";
      context.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        context.fillStyle = `rgba(120,100,80,${0.06 + rand() * 0.08})`;
        context.fillRect(0, y, 64, 1);
      }
    });
    pageLines.repeat.set(1, 4);
    const pages = new THREE.MeshStandardMaterial({
      map: pageLines,
      roughness: 0.95,
    });
    const cloths = CLOTHS.map(({ cover, spine, ink }, index) => ({
      cover: matte(cover, 0.8),
      spine: new THREE.MeshStandardMaterial({
        // Bands near each end and a title as lines
        map: paintTexture(128, 32, (context) => {
          context.fillStyle = spine;
          context.fillRect(0, 0, 128, 32);
          context.fillStyle = ink;
          for (const x of [9, 13, 113, 117]) {
            context.fillRect(x, 3, 2, 26);
          }
          if (index % 2 === 0) {
            context.fillRect(44, 13, 40, 2);
            context.fillRect(52, 18, 24, 2);
          } else {
            context.fillRect(50, 11, 28, 10);
          }
        }),
        roughness: 0.75,
      }),
    }));
    const pickCloth = () =>
      rand() < 0.08
        ? cloths[6]
        : cloths[Math.floor(rand() * (cloths.length - 1))];

    const board = 0.022;
    // Books turn a few degrees at most, and stay inside their footprint
    const maxTurn = 0.06;
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const count = 2 + Math.floor(rand() * 4);
      let y = 0;
      for (let i = 0; i < count; i++) {
        const turn = (rand() - 0.5) * 2 * maxTurn;
        const room = 0.06 + Math.max(w, d) * Math.abs(Math.sin(turn));
        const bw = w - room - rand() * 0.08;
        const bd = d - room - rand() * 0.08;
        const thick = 0.09 + rand() * 0.1;
        const cloth = pickCloth();
        const book = new THREE.Group();
        // Two boards, the page block between them (set back on three sides)
        // and the spine on the fourth, under the top board
        for (const at of [board / 2, thick - board / 2]) {
          const plate = new THREE.Mesh(
            new THREE.BoxGeometry(bw, board, bd),
            cloth.cover,
          );
          plate.position.y = at;
          plate.castShadow = true;
          plate.receiveShadow = true;
          book.add(plate);
        }
        const inner = thick - board * 2;
        const spineWidth = 0.035;
        const block2 = new THREE.Mesh(
          new THREE.BoxGeometry(bw - spineWidth - 0.025, inner, bd - 0.05),
          pages,
        );
        block2.position.set(spineWidth / 2 - 0.0125, thick / 2, 0);
        block2.receiveShadow = true;
        const spine = new THREE.Mesh(
          new THREE.BoxGeometry(spineWidth, inner, bd),
          [
            cloth.cover,
            cloth.spine,
            cloth.cover,
            cloth.cover,
            cloth.cover,
            cloth.cover,
          ],
        );
        spine.position.set(-bw / 2 + spineWidth / 2, thick / 2, 0);
        book.add(block2, spine);
        const slide = room / 2 - 0.03;
        book.position.set(
          cx + (rand() - 0.5) * slide,
          y,
          cz + (rand() - 0.5) * slide,
        );
        book.rotation.y = turn + (rand() < 0.5 ? 0 : Math.PI);
        group.add(book);
        y += thick;
      }
    }

    // On the table past the quiet zone: a mug and a pencil
    const half = size / 2 + QUIET_ZONE;
    const ceramic = matte(0xf3_f2_ef, 0.35);
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.4, 0.95, 32, 1, true),
      ceramic,
    );
    const mugBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.04, 32),
      ceramic,
    );
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 32),
      matte(0x3a_26_1a, 0.3),
    );
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.05, 10, 24, Math.PI),
      ceramic,
    );
    const mugGroup = new THREE.Group();
    mug.position.y = 0.475;
    mugBase.position.y = 0.02;
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.8;
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.42, 0.5, 0);
    for (const part of [mug, mugBase, handle]) {
      part.castShadow = true;
    }
    mugGroup.add(mug, mugBase, coffee, handle);
    mugGroup.position.set(half + 1.4, 0, -half * 0.35);
    group.add(mugGroup);
    const pencil = new THREE.Group();
    const wood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6),
      matte(0x2a_2d_35, 0.5),
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.18, 6),
      matte(0xd9_c2_a0, 0.7),
    );
    tip.position.y = 1.19;
    pencil.add(wood, tip);
    pencil.rotation.set(0, 0.4, Math.PI / 2);
    pencil.position.set(-half * 0.2, 0.05, half + 1.3);
    pencil.traverse((part) => {
      part.castShadow = true;
    });
    group.add(pencil);
    return group;
  },
};
