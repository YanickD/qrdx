import * as THREE from "three";
import { footprint, gableRoof, pane } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Rooftops: a village under snow in the last light. Each run of dark modules
 * is a row house; its slate roof covers exactly those modules, the snowy
 * lanes between are the light ones. Lit windows, doors, chimneys and white
 * gables sit on walls, which vanish when you look straight down.
 */
export const rooftops: SceneDefinition = {
  id: "rooftops",
  limits: { maxW: 4, maxH: 2 },
  angled: { yaw: 28, pitch: 40, fov: 30, zoom: 1.02, targetY: 0.4 },
  sun: { azimuth: -62, elevation: 18, color: 0xff_e2_c4, intensity: 2.3 },
  hemisphere: { sky: 0xea_ef_fa, bounce: 0xff_ff_ff, intensity: 2.3 },
  bed: 0x36_38_3e,
  angledLight: 0.62,
  ground: 0xf4_f5_f7,
  snow: 260,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const slate = new THREE.MeshStandardMaterial({
      color: 0x44_4a_56,
      roughness: 0.82,
      flatShading: true,
    });
    const plaster = new THREE.MeshStandardMaterial({
      color: 0xee_eb_e5,
      roughness: 0.95,
    });
    const lit = new THREE.MeshStandardMaterial({
      color: 0xff_e2_b0,
      emissive: 0xff_cf_8a,
      emissiveIntensity: 1.6,
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x3b_40_4a,
      roughness: 0.4,
    });
    const door = new THREE.MeshStandardMaterial({
      color: 0x2e_2a_28,
      roughness: 0.8,
    });
    // A hair inside the footprint, so neighbouring roofs read as one dark run
    const gap = 0.03;
    const inset = 0.08;
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const along = w >= d;
      const wall = 0.55 + rand() * 0.55;
      const house = new THREE.Group();
      house.position.set(cx, 0, cz);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(w - inset * 2, wall, d - inset * 2),
        plaster
      );
      body.position.y = wall / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);

      // Ridge along the longer side; pitch steep enough to read at an angle
      const span = along ? d : w;
      const length = along ? w : d;
      const rise = span * (0.42 + rand() * 0.22);
      const roof = new THREE.Mesh(
        gableRoof(length - gap * 2, span - gap * 2, rise),
        [slate, plaster]
      );
      roof.position.y = wall;
      if (!along) {
        roof.rotation.y = Math.PI / 2;
      }
      roof.castShadow = true;
      roof.receiveShadow = true;
      house.add(roof);

      if (block.w * block.h >= 2 && rand() < 0.65) {
        const chimney = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, rise * 0.9 + 0.25, 0.2),
          slate
        );
        const offset = (rand() - 0.5) * (length - 0.6);
        chimney.position.set(
          along ? offset : span * 0.18,
          wall + rise * 0.55,
          along ? span * 0.18 : offset
        );
        chimney.castShadow = true;
        house.add(chimney);
      }

      // Windows on the four walls, one per module, about half of them lit
      const faces: [number, number, number, number][] = [
        [0, d / 2 - inset + 0.012, 0, w],
        [0, -(d / 2 - inset + 0.012), Math.PI, w],
        [w / 2 - inset + 0.012, 0, Math.PI / 2, d],
        [-(w / 2 - inset + 0.012), 0, -Math.PI / 2, d],
      ];
      let doorPlaced = false;
      for (const [fx, fz, turn, across] of faces) {
        for (let i = 0; i < across; i++) {
          const along2 = i - across / 2 + 0.5;
          const isDoor = !doorPlaced && fz > 0 && rand() < 0.35;
          const glass = isDoor ? door : rand() < 0.55 ? lit : dark;
          const item = isDoor
            ? pane(0.24, Math.min(0.46, wall - 0.08), glass)
            : pane(0.2, 0.24, glass);
          doorPlaced ||= isDoor;
          item.rotation.y = turn;
          const lateral = new THREE.Vector3(along2, 0, 0).applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            turn
          );
          item.position.set(
            fx + lateral.x,
            isDoor ? Math.min(0.46, wall - 0.08) / 2 : wall * 0.58,
            fz + lateral.z
          );
          house.add(item);
        }
      }
      group.add(house);
    }
    return group;
  },
};
