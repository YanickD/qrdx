import * as THREE from "three";
import { footprint, grainTexture, worldUVs } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Towers: a city block at blue hour. Each part is a tower of its own
 * height with its own pattern of lit windows and a lit shopfront at street
 * level; at an angle the skyline has depth and the low sun throws long
 * shadows across the pale streets. Turned to face you, the perspective
 * flattens, the towers stack straight, and their dark roofs are the code.
 */
export const towers: SceneDefinition = {
  id: "towers",
  limits: { maxW: 3, maxH: 3 },
  angled: { yaw: -24, pitch: 32, fov: 34, zoom: 1.3, targetY: 1.6 },
  sun: { azimuth: 50, elevation: 20, color: 0xff_ea_d2, intensity: 2.6 },
  hemisphere: { sky: 0xe4_ea_f8, bounce: 0xff_ff_ff, intensity: 2.2 },
  bed: 0x2a_2c_32,
  sky: { top: 0x9a_a7_c2, horizon: 0xee_e6_e1 },
  ground: 0xf1_f2_f4,
  groundMap: () => grainTexture("#f0f1f3", Math.random, { spread: 6 }),
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const windows = windowTexture(rand);
    const facade = new THREE.MeshStandardMaterial({
      color: 0xff_ff_ff,
      map: windows.color,
      emissive: 0xff_e7_c0,
      emissiveMap: windows.glow,
      emissiveIntensity: 1,
      roughness: 0.55,
      metalness: 0.1,
    });
    const roof = new THREE.MeshStandardMaterial({
      color: 0x1d_1f_25,
      roughness: 0.9,
    });
    const plant = new THREE.MeshStandardMaterial({
      color: 0x2a_2d_34,
      roughness: 0.7,
    });
    const storefront = new THREE.MeshStandardMaterial({
      color: 0xf6_e2_c0,
      emissive: 0xff_d9_a4,
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    const reach = size / 2;
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      // Taller towers towards the middle of the block, a few landmarks
      const centre = 1 - Math.hypot(cx, cz) / (reach * 1.42);
      const landmark = rand() < 0.06 ? 1.6 : 1;
      const height =
        (0.7 + rand() ** 1.8 * 5.5 + centre * 2.6) *
        landmark *
        (0.8 + 0.12 * Math.min(w, d));
      const inset = 0.05;
      const bw = w - inset * 2;
      const bd = d - inset * 2;
      const geometry = new THREE.BoxGeometry(bw, height, bd);
      // Each tower starts the window grid somewhere else, so no two match
      worldUVs(
        geometry,
        { w: bw, h: height, d: bd },
        { u: 1, v: 1 },
        { u: Math.floor(rand() * 16) * 0.5, v: Math.floor(rand() * 16) * 0.5 },
      );
      // Sides get the window grid, top and bottom the dark roof
      const tower = new THREE.Mesh(geometry, [
        facade,
        facade,
        roof,
        roof,
        facade,
        facade,
      ]);
      tower.position.set(cx, height / 2, cz);
      tower.castShadow = true;
      tower.receiveShadow = true;
      group.add(tower);

      // Street level: a lit shopfront band a hair proud of the tower, still
      // inside the footprint (its top is dark like the roof)
      const shop = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.05, 0.3, bd + 0.05),
        [storefront, storefront, roof, roof, storefront, storefront],
      );
      shop.position.set(cx, 0.15, cz);
      shop.receiveShadow = true;
      group.add(shop);
      // A slim parapet round the roof
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.02, 0.08, bd + 0.02),
        plant,
      );
      rim.position.set(cx, height + 0.02, cz);
      group.add(rim);

      // Rooftop plant, inside the footprint so it reads as roof from above
      if (bw * bd >= 1.5 && rand() < 0.7) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.4, 0.22, bd * 0.35),
          plant,
        );
        box.position.set(
          cx + (rand() - 0.5) * bw * 0.4,
          height + 0.11,
          cz + (rand() - 0.5) * bd * 0.4,
        );
        box.castShadow = true;
        group.add(box);
      }
      if (landmark > 1) {
        const mast = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.04, 1.6, 6),
          plant,
        );
        mast.position.set(cx, height + 0.8, cz);
        mast.castShadow = true;
        group.add(mast);
      }
    }
    // By day (facing you) the windows and shops stop glowing
    group.userData.onTurn = (t: number) => {
      facade.emissiveIntensity = 1 - 0.85 * t;
      storefront.emissiveIntensity = 1.1 * (1 - 0.85 * t);
    };
    return group;
  },
};

/**
 * A repeating façade: two floors of four bays per world unit, glass dark,
 * about a third of the windows lit. `color` is the façade, `glow` the lit
 * windows only.
 */
function windowTexture(rand: () => number) {
  const cells = 8;
  const px = 32;
  const make = () => {
    const canvas = document.createElement("canvas");
    canvas.width = cells * px;
    canvas.height = cells * px;
    return canvas;
  };
  const colorCanvas = make();
  const glowCanvas = make();
  const color = colorCanvas.getContext("2d");
  const glow = glowCanvas.getContext("2d");
  if (color && glow) {
    color.fillStyle = "#2a2d35";
    color.fillRect(0, 0, colorCanvas.width, colorCanvas.height);
    // floor slabs, a touch lighter than the façade
    color.fillStyle = "#353943";
    for (let row = 0; row < cells; row++) {
      color.fillRect(0, row * px, colorCanvas.width, 3);
    }
    glow.fillStyle = "#000";
    glow.fillRect(0, 0, glowCanvas.width, glowCanvas.height);
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const x = col * px + 5;
        const y = row * px + 6;
        const on = rand() < 0.3;
        color.fillStyle = on ? "#f3dcb0" : "#3c414b";
        color.fillRect(x, y, px - 10, px - 12);
        // a mullion down the middle of each window
        color.fillStyle = "#2a2d35";
        color.fillRect(x + (px - 10) / 2 - 1, y, 2, px - 12);
        if (on) {
          glow.fillStyle = `rgba(255,255,255,${0.55 + rand() * 0.45})`;
          glow.fillRect(x, y, px - 10, px - 12);
        }
      }
    }
  }
  const toTexture = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(0.5, 0.25);
    texture.anisotropy = 4;
    if (srgb) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    return texture;
  };
  return {
    color: toTexture(colorCanvas, true),
    glow: toTexture(glowCanvas, true),
  };
}
