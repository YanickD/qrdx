import * as THREE from "three";
import { BAND, quietHalf, tileHalf } from "./tile";
import { squareLoop } from "./village-frames";
import { box, type VillageKit } from "./village-kit";

/**
 * The Lighthouse island's three frames, each filling the band past the
 * quiet zone: a ring of sea with small boats and buoys, a sandbar with
 * shells and driftwood, or a jetty of planks with a rope-and-post edge.
 */

export interface IslandFrameContext {
  frame: THREE.Group;
  kit: VillageKit;
  rand: () => number;
  rocks: THREE.Material[];
  sand: THREE.Material;
  size: number;
  stripes: THREE.Material[];
}

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** A small sailing boat, its bow toward +x. */
function boat(
  hull: THREE.Material,
  sail: THREE.Material,
  wood: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.12, 1.2, 10, 1, false, 0, Math.PI),
    hull,
  );
  body.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  body.position.y = 0.16;
  group.add(body);
  group.add(box(1.0, 0.04, 0.36, wood, 0, 0.18, 0));
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6),
    wood,
  );
  mast.position.set(0.05, 0.72, 0);
  group.add(mast);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.55, 0);
  shape.lineTo(0, 0.85);
  shape.closePath();
  const canvas = new THREE.Mesh(new THREE.ShapeGeometry(shape), sail);
  canvas.position.set(0.07, 0.3, 0);
  group.add(canvas);
  return cast(group);
}

/** A round buoy in two colours, with a little top mark. */
function buoy(a: THREE.Material, b: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const lower = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.22,
      12,
      8,
      0,
      Math.PI * 2,
      Math.PI / 2,
      Math.PI / 2,
    ),
    a,
  );
  lower.position.y = 0.12;
  group.add(lower);
  const upper = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    b,
  );
  upper.position.y = 0.12;
  group.add(upper);
  const mark = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), a);
  mark.position.y = 0.42;
  group.add(mark);
  return cast(group);
}

/** A ring of deeper sea round the shallows, boats and buoys on it. */
export function frameSea(ctx: IslandFrameContext) {
  const { frame, rand, size, stripes } = ctx;
  const tile = tileHalf(size);
  const inner = quietHalf(size) + 0.15;
  const sea = new THREE.MeshPhysicalMaterial({
    color: 0x4a_8a_b4,
    roughness: 0.25,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    envMapIntensity: 0.4,
  });
  const width = tile - inner;
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    side.add(box(tile * 2, 0.04, width, sea, 0, 0.02, inner + width / 2));
    frame.add(side);
  }
  const hulls = [0xc0_28_30, 0x1e_34_6a, 0xf4_f0_e8, 0x2a_5a_3a].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
  );
  const sail = new THREE.MeshStandardMaterial({
    color: 0xfb_f8_f0,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: 0x7a_5a_3a,
    roughness: 0.8,
  });
  const r = (inner + tile) / 2;
  squareLoop(r, Math.max(4, size / 5)).forEach((p, i) => {
    const corner =
      Math.abs(Math.abs(p.x) - r) < 0.01 && Math.abs(Math.abs(p.y) - r) < 0.01;
    if (corner) {
      const b = buoy(stripes[1], stripes[0]);
      b.position.set(p.x, 0.04, p.y);
      frame.add(b);
      return;
    }
    const b = boat(hulls[i % hulls.length], sail, wood);
    b.position.set(
      p.x + (rand() - 0.5) * 0.4,
      0.04,
      p.y + (rand() - 0.5) * 0.3,
    );
    b.rotation.y =
      Math.atan2(p.x, p.y) + (rand() < 0.5 ? 0 : Math.PI) + Math.PI / 2;
    frame.add(b);
  });
  for (const p of squareLoop(r, 2.6, 0.5)) {
    if (rand() < 0.5) {
      const b = buoy(stripes[1], stripes[0]);
      b.scale.setScalar(0.7);
      b.position.set(
        p.x + (rand() - 0.5) * 0.6,
        0.04,
        p.y + (rand() - 0.5) * 0.6,
      );
      frame.add(b);
    }
  }
}

/** A sandbar round the edge: shells, starfish, driftwood and a few rocks. */
export function frameSandbar(ctx: IslandFrameContext) {
  const { frame, rand, size } = ctx;
  const tile = tileHalf(size);
  const inner = quietHalf(size) + 0.15;
  const width = tile - inner;
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(
        width / 2,
        width / 2,
        tile * 2,
        18,
        1,
        false,
        0,
        Math.PI,
      ),
      ctx.sand,
    );
    bar.rotation.set(0, 0, Math.PI / 2);
    bar.scale.set(0.18, 1, 1);
    bar.position.set(0, 0.0, inner + width / 2);
    side.add(cast(bar));
    frame.add(side);
  }
  const shell = [0xf6_d8_c8, 0xfb_ee_e0, 0xe8_c0_a8].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
  );
  const star = new THREE.MeshStandardMaterial({
    color: 0xe8_80_50,
    roughness: 0.7,
  });
  const drift = new THREE.MeshStandardMaterial({
    color: 0x9a_8a_76,
    roughness: 0.9,
  });
  const r = (inner + tile) / 2;
  for (const p of squareLoop(r, 0.9)) {
    const x = p.x + (rand() - 0.5) * 0.8;
    const z = p.y + (rand() - 0.5) * 0.8;
    const pick = rand();
    if (pick < 0.4) {
      const s = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.3, 7),
        shell[Math.floor(rand() * shell.length)],
      );
      s.rotation.set(Math.PI / 2, 0, rand() * 6);
      s.position.set(x, 0.24, z);
      frame.add(s);
    } else if (pick < 0.55) {
      const st = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const arm = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 5), star);
        arm.rotation.set(0, 0, -Math.PI / 2);
        arm.position.x = 0.13;
        const holder = new THREE.Group();
        holder.rotation.y = (k / 5) * Math.PI * 2;
        holder.add(arm);
        st.add(holder);
      }
      st.position.set(x, 0.24, z);
      st.rotation.y = rand() * 6;
      frame.add(st);
    } else if (pick < 0.75) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.9 + rand() * 0.6, 7),
        drift,
      );
      log.rotation.set(Math.PI / 2, 0, rand() * Math.PI);
      log.position.set(x, 0.26, z);
      frame.add(cast(log));
    } else if (pick < 0.85) {
      const rock = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.3, 0),
        ctx.rocks[0],
      );
      rock.scale.set(1, 0.6, 1);
      rock.position.set(x, 0.22, z);
      frame.add(cast(rock));
    }
  }
}

/** A jetty of planks round the edge, posts with rope between, lanterns on the corners. */
export function frameJetty(ctx: IslandFrameContext) {
  const { frame, kit, rand, size } = ctx;
  const tile = tileHalf(size);
  const inner = quietHalf(size) + 0.2;
  const width = tile - inner - 0.1;
  const plank = [0x9a_74_4e, 0x8a_66_44, 0xa8_80_58].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }),
  );
  const rope = new THREE.MeshStandardMaterial({
    color: 0xd8_c4_98,
    roughness: 0.9,
  });
  const post = new THREE.MeshStandardMaterial({
    color: 0x5a_42_2e,
    roughness: 0.85,
  });
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    const r = inner + width / 2;
    for (let x = -tile; x < tile; x += 0.32) {
      side.add(
        cast(
          box(
            0.3,
            0.1,
            width,
            plank[Math.floor(rand() * plank.length)],
            x + 0.16,
            0.16 + rand() * 0.02,
            r,
          ),
        ),
      );
    }
    const outer = tile - 0.25;
    const posts: number[] = [];
    for (let x = -tile + 0.4; x < tile; x += 1.6) {
      posts.push(x);
      side.add(
        cast(
          new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.0, 8), post)
            .translateX(x)
            .translateY(0.5)
            .translateZ(outer),
        ),
      );
    }
    for (let k = 0; k + 1 < posts.length; k++) {
      const span = posts[k + 1] - posts[k];
      const swag = new THREE.Mesh(
        new THREE.TorusGeometry(span / 2, 0.03, 4, 14, Math.PI),
        rope,
      );
      swag.rotation.set(0, 0, Math.PI);
      swag.scale.set(1, 0.35, 1);
      swag.position.set(posts[k] + span / 2, 0.92, outer);
      side.add(swag);
    }
    frame.add(side);
  }
  const r = tile - BAND * 0.3;
  for (const [x, z] of [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
  ]) {
    const lamp = box(0.2, 0.26, 0.2, kit.lamps[0], x, 1.25, z);
    frame.add(lamp);
    frame.add(
      cast(
        new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 8), post)
          .translateX(x)
          .translateY(0.55)
          .translateZ(z),
      ),
    );
    frame.add(
      new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 4), post)
        .translateX(x)
        .translateY(1.46)
        .translateZ(z),
    );
  }
}
