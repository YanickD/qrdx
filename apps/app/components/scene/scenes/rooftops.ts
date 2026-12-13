import * as THREE from "three";
import { QUIET_ZONE } from "../matrix";
import {
  footprint,
  gableRoof,
  grainTexture,
  isDark,
  paintTexture,
  pane,
  perimeterLamps,
} from "./parts";
import type { SceneDefinition } from "./types";

const smooth = (from: number, to: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/**
 * Rooftops: a village under snow at dusk. Each run of dark modules is a row
 * house whose slate roof covers exactly those modules; the snowy lanes
 * between are the light ones. At an angle the roofs carry snow, the eaves
 * hang with it and the windows glow onto the lanes. Turn it to face you and
 * the sun climbs: the snow slides off the roofs, the glow fades into day,
 * and the dark slate reads as the code. Snow stays only where the code is
 * light (the lanes, the eaves over them, the fields round the village).
 */
export const rooftops: SceneDefinition = {
  id: "rooftops",
  limits: { maxW: 4, maxH: 2 },
  angled: { yaw: 28, pitch: 40, fov: 30, zoom: 1.24, targetY: 0.4 },
  sun: { azimuth: -62, elevation: 18, color: 0xff_dc_bc, intensity: 2.3 },
  hemisphere: { sky: 0xe6_ec_f8, bounce: 0xff_ff_ff, intensity: 2.3 },
  sky: { top: 0x9c_ab_c8, horizon: 0xf3_e4_d6 },
  bed: 0x36_38_3e,
  angledLight: 0.86,
  ground: 0xf7_f8_fb,
  groundMap: () => grainTexture("#f6f7fa", Math.random, { spread: 5 }),
  snow: 260,
  build({ blocks, dark, rand, size }) {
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
    const timber = new THREE.MeshStandardMaterial({
      color: 0x3a_34_30,
      roughness: 0.8,
    });
    const lit = new THREE.MeshStandardMaterial({
      color: 0xff_dd_a6,
      emissive: 0xff_c9_7e,
      emissiveIntensity: 2.1,
    });
    const unlit = new THREE.MeshStandardMaterial({
      color: 0x3b_40_4a,
      roughness: 0.35,
    });
    const snow = new THREE.MeshStandardMaterial({
      color: 0xfb_fc_ff,
      roughness: 0.9,
    });
    // Snow on the roofs and chimneys: it slides off as the scene faces you
    const roofSnow = new THREE.MeshStandardMaterial({
      color: 0xfb_fc_ff,
      roughness: 0.9,
      transparent: true,
    });
    // Window light on the snow, gone by day
    const pool = new THREE.MeshBasicMaterial({
      map: paintTexture(64, 64, (context) => {
        const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, "rgba(255,196,120,0.55)");
        gradient.addColorStop(1, "rgba(255,196,120,0)");
        context.fillStyle = gradient;
        context.fillRect(0, 0, 64, 64);
      }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const roofCaps: THREE.Object3D[] = [];
    const pools: THREE.Object3D[] = [];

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
        plaster,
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
        [slate, plaster],
      );
      roof.position.y = wall;
      roof.castShadow = true;
      roof.receiveShadow = true;
      // Snow over the upper part of both slopes, the same pitch, a hair above
      const share = 0.46;
      const cap = new THREE.Mesh(
        gableRoof(
          length - gap * 2 - 0.02,
          (span - gap * 2) * share,
          rise * share,
        ),
        roofSnow,
      );
      cap.position.y = wall + rise * (1 - share) + 0.014;
      cap.castShadow = true;
      roofCaps.push(cap);
      const roofGroup = new THREE.Group();
      roofGroup.add(roof, cap);
      if (!along) {
        roofGroup.rotation.y = Math.PI / 2;
      }
      house.add(roofGroup);

      if (block.w * block.h >= 2 && rand() < 0.7) {
        const tall = rise * 0.9 + 0.25;
        const chimney = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, tall, 0.2),
          slate,
        );
        const offset = (rand() - 0.5) * (length - 0.6);
        const cxLocal = along ? offset : span * 0.18;
        const czLocal = along ? span * 0.18 : offset;
        chimney.position.set(cxLocal, wall + rise * 0.55, czLocal);
        chimney.castShadow = true;
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.05, 0.22),
          roofSnow,
        );
        top.position.set(
          cxLocal,
          wall + rise * 0.55 + tall / 2 + 0.02,
          czLocal,
        );
        roofCaps.push(top);
        house.add(chimney, top);
      }

      // Each wall, one window (or the door) per module; a lit window throws
      // light on the lane in front when that module is a light one
      const walls = [
        { n: [0, 1], across: w },
        { n: [0, -1], across: w },
        { n: [1, 0], across: d },
        { n: [-1, 0], across: d },
      ] as const;
      let doorPlaced = false;
      for (const side of walls) {
        const [nx, nz] = side.n;
        const turn = Math.atan2(nx, nz);
        const reach = (nx !== 0 ? w : d) / 2 - inset + 0.012;
        for (let i = 0; i < side.across; i++) {
          const along2 = i - side.across / 2 + 0.5;
          // along the wall: perpendicular to its normal
          const px = nx * reach + nz * along2;
          const pz = nz * reach - nx * along2;
          // The module just outside this window
          const ox =
            nx > 0
              ? block.x + block.w
              : nx < 0
                ? block.x - 1
                : block.x + Math.floor(px + w / 2);
          const oy =
            nz > 0
              ? block.y + block.h
              : nz < 0
                ? block.y - 1
                : block.y + Math.floor(pz + d / 2);
          const lane = !isDark(dark, ox, oy);
          const isDoor: boolean = !doorPlaced && nz > 0 && lane && rand() < 0.4;
          const on = !isDoor && rand() < 0.6;
          const height = Math.min(0.46, wall - 0.08);
          const item = isDoor
            ? pane(0.24, height, timber)
            : pane(0.2, 0.24, on ? lit : unlit);
          doorPlaced ||= isDoor;
          item.rotation.y = turn;
          item.position.set(px, isDoor ? height / 2 : wall * 0.58, pz);
          house.add(item);
          if (on && lane) {
            const glow = new THREE.Mesh(
              new THREE.PlaneGeometry(0.8, 0.6),
              pool,
            );
            glow.rotation.x = -Math.PI / 2;
            glow.rotation.z = -turn;
            glow.position.set(
              px + nx * (inset + 0.3),
              0.01,
              pz + nz * (inset + 0.3),
            );
            pools.push(glow);
            house.add(glow);
          }
        }
      }

      // Snow hanging from each eave, only over a lane (a light module)
      const eaves = along
        ? [
            {
              dir: 1,
              count: w,
              cell: (i: number) => [block.x + i, block.y + block.h],
            },
            {
              dir: -1,
              count: w,
              cell: (i: number) => [block.x + i, block.y - 1],
            },
          ]
        : [
            {
              dir: 1,
              count: d,
              cell: (i: number) => [block.x + block.w, block.y + i],
            },
            {
              dir: -1,
              count: d,
              cell: (i: number) => [block.x - 1, block.y + i],
            },
          ];
      for (const eave of eaves) {
        for (let i = 0; i < eave.count; i++) {
          const [ex, ey] = eave.cell(i);
          if (isDark(dark, ex, ey)) {
            continue;
          }
          const lip = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.045, 0.86, 4, 8),
            snow,
          );
          lip.rotation.z = Math.PI / 2;
          const edge = (along ? d : w) / 2 + 0.055;
          const step = i - eave.count / 2 + 0.5;
          if (along) {
            lip.position.set(step, wall - 0.02, eave.dir * edge);
          } else {
            lip.rotation.y = Math.PI / 2;
            lip.position.set(eave.dir * edge, wall - 0.02, step);
          }
          lip.castShadow = true;
          house.add(lip);
        }
      }
      group.add(house);
    }

    // Round the village, past the quiet zone: drifts and a few lamps
    const half = size / 2 + QUIET_ZONE;
    for (let i = 0; i < 40; i++) {
      const angle = rand() * Math.PI * 2;
      const r = half + 0.7 + rand() * 3.5;
      const drift = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), snow);
      drift.scale.set(
        0.5 + rand() * 0.8,
        0.08 + rand() * 0.1,
        0.4 + rand() * 0.5,
      );
      drift.position.set(
        Math.max(-r, Math.min(r, Math.cos(angle) * r * 1.3)),
        0,
        Math.max(-r, Math.min(r, Math.sin(angle) * r * 1.3)),
      );
      drift.rotation.y = rand() * Math.PI;
      drift.receiveShadow = true;
      drift.castShadow = true;
      group.add(drift);
    }
    group.add(perimeterLamps(half, rand, { count: 8, height: 0.9 }));

    group.userData.onTurn = (t: number) => {
      const left = 1 - smooth(0.35, 0.8, t);
      roofSnow.opacity = left;
      for (const cap of roofCaps) {
        cap.visible = left > 0.01;
      }
      pool.opacity = 1 - smooth(0.2, 0.7, t);
      lit.emissiveIntensity = 2.1 * (1 - 0.85 * smooth(0.3, 0.9, t));
      for (const glow of pools) {
        glow.visible = pool.opacity > 0.01;
      }
    };
    return group;
  },
};
