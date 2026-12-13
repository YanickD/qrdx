import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { footprint } from "./parts";
import type { SceneDefinition } from "./types";

/**
 * Garden: a formal garden in high summer. Each part is a clipped hedge or a
 * clipped ball of box on dark soil; the gravel paths between are the light
 * modules. It starts at the garden's edge, close to the ground, and rises
 * until the beds read as the code.
 */
export const garden: SceneDefinition = {
  id: "garden",
  limits: { maxW: 5, maxH: 3 },
  angled: { yaw: -18, pitch: 24, fov: 36, zoom: 0.95, targetY: 0.2 },
  sun: { azimuth: 120, elevation: 30, color: 0xff_f4_e2, intensity: 2.4 },
  hemisphere: { sky: 0xf3_f5_f4, bounce: 0xf6_f5_f1, intensity: 2.2 },
  bed: 0x2e_2a_26,
  ground: 0xf1_f0_ec,
  snow: 0,
  build({ blocks, rand, size }) {
    const group = new THREE.Group();
    const leaves = leafTexture(rand);
    const hedge = [0x46_66_4e, 0x3f_5e_47, 0x4d_6d_55].map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color,
          map: leaves,
          bumpMap: leaves,
          bumpScale: 1.4,
          roughness: 0.92,
        })
    );
    for (const block of blocks) {
      const { cx, cz, w, d } = footprint(block, size);
      const material = hedge[Math.floor(rand() * hedge.length)];
      if (w === 1 && d === 1 && rand() < 0.3) {
        // A clipped cone of yew
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.46, 1.4 + rand() * 0.8, 24),
          material
        );
        cone.position.set(cx, cone.geometry.parameters.height / 2, cz);
        cone.castShadow = true;
        cone.receiveShadow = true;
        group.add(cone);
        continue;
      }
      if (w === 1 && d === 1 && rand() < 0.55) {
        // A clipped ball, or a ball on a short clipped base
        const radius = 0.44;
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(radius, 20, 14),
          material
        );
        ball.position.set(cx, radius + (rand() < 0.3 ? 0.18 : 0.02), cz);
        ball.castShadow = true;
        ball.receiveShadow = true;
        group.add(ball);
        continue;
      }
      // Low clipped edges, a few tall walls of yew
      const tall = rand() < 0.22;
      const height = tall
        ? 1.3 + rand() * 0.9
        : 0.4 + rand() * 0.35 + Math.min(w, d) * 0.08;
      const inset = 0.05;
      const geometry = new RoundedBoxGeometry(
        w - inset * 2,
        height,
        d - inset * 2,
        3,
        0.12
      );
      const box = new THREE.Mesh(geometry, material);
      box.position.set(cx, height / 2, cz);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);
    }
    return group;
  },
};

/** Grey noise for clipped leaves: drives the colour and the bump. */
function leafTexture(rand: () => number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#c8c8c8";
    context.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1400; i++) {
      const shade = 150 + Math.floor(rand() * 105);
      context.fillStyle = `rgb(${shade},${shade},${shade})`;
      context.fillRect(rand() * 128, rand() * 128, 2 + rand() * 3, 2 + rand() * 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
