import * as THREE from "three";
import { paintTexture } from "./parts";
import { BAND, quietHalf, tileHalf } from "./tile";
import { squareLoop } from "./village-frames";

/**
 * The Celebration cake's three frames, each filling the band past the quiet
 * zone so the code sits in a bold border from straight above: a two-row
 * ring of macarons with candles at the corners, a wide satin ribbon with
 * bows, or a dense wreath of sugar flowers. And the tablecloth: damask with
 * a lace edge, light values only.
 */

export interface CakeFrameContext {
  flame: THREE.Material;
  frame: THREE.Group;
  gold: THREE.Material;
  /** The cream filling, the pearls */
  pearl: THREE.Material;
  /** Pastel shells and petals */
  pastels: THREE.Material[];
  rand: () => number;
  /** The palette's ribbon: a satin sheen */
  ribbon: THREE.Material;
  size: number;
  wax: THREE.Material;
}

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** A macaron: two domed shells and a filling, `r` across, standing on y = 0. */
function macaron(
  r: number,
  shell: THREE.Material,
  filling: THREE.Material,
  /** Sides round (fewer when a long link's band holds hundreds of them) */
  sides = 14,
): THREE.Group {
  const group = new THREE.Group();
  const lower = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 0.92, r * 0.42, sides),
    shell,
  );
  lower.position.y = r * 0.21;
  group.add(lower);
  // The "foot": a ruffled ring just above the lower shell
  const foot = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.94, r * 0.07, 4, sides),
    shell,
  );
  foot.rotation.x = Math.PI / 2;
  foot.position.y = r * 0.44;
  group.add(foot);
  const fill = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.9, r * 0.9, r * 0.2, sides, 1, true),
    filling,
  );
  fill.position.y = r * 0.55;
  group.add(fill);
  const upper = new THREE.Mesh(
    new THREE.SphereGeometry(r, sides, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    shell,
  );
  upper.scale.set(1, 0.42, 1);
  upper.position.y = r * 0.65;
  group.add(upper);
  return cast(group);
}

/** A tall striped candle with a flame, standing on y = 0. */
function candle(
  height: number,
  ctx: CakeFrameContext,
  stripe: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.18, height, 16),
    ctx.wax,
  );
  body.position.y = height / 2;
  group.add(body);
  for (let k = 0; k < 4; k++) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.185, 0.07, 16),
      stripe,
    );
    band.position.y = height * (0.2 + k * 0.2);
    group.add(band);
  }
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 10), ctx.flame);
  fire.position.y = height + 0.14;
  group.add(fire);
  return cast(group);
}

/** Two staggered rows of macarons all round, three candles at each corner. */
export function frameMacarons(ctx: CakeFrameContext) {
  const { frame, pearl, rand, size } = ctx;
  // Bakery colours, brighter than the cake's pastels so the ring reads
  const pastels = [
    0xf2_8f_b4, 0x8c_d8_b8, 0xf4_d2_62, 0xb8_a0_ec, 0xf6_a8_82, 0x92_c4_f0,
  ].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
  const tile = tileHalf(size);
  const rows = [tile - BAND * 0.27, tile - BAND * 0.7];
  rows.forEach((r, row) => {
    squareLoop(r, 1.05, row * 0.5).forEach((p, i) => {
      const corner =
        Math.abs(Math.abs(p.x) - r) < 0.6 && Math.abs(Math.abs(p.y) - r) < 0.6;
      if (corner && row === 0) {
        return;
      }
      const m = macaron(
        0.46 + rand() * 0.04,
        pastels[(i + row * 2) % pastels.length],
        pearl,
        size > 33 ? 10 : 14,
      );
      m.position.set(p.x, 0, p.y);
      m.rotation.y = rand() * Math.PI;
      frame.add(m);
    });
  });
  const r = rows[0];
  for (const [x, z] of [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
  ]) {
    [
      [0, 0, 1.6],
      [0.36, 0.22, 1.25],
      [-0.22, 0.36, 1.05],
    ].forEach(([dx, dz, h], k) => {
      const c = candle(h, ctx, pastels[k % pastels.length]);
      c.position.set(x - Math.sign(x) * dx, 0, z - Math.sign(z) * dz);
      frame.add(c);
    });
  }
}

/**
 * A wide satin ribbon round the edge, gently domed, with a gold edge each
 * side and a full bow at each corner.
 */
export function frameRibbon(ctx: CakeFrameContext) {
  const { frame, gold, ribbon, size } = ctx;
  const tile = tileHalf(size);
  const r = tile - BAND * 0.5;
  const width = BAND * 0.72;
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    // The band: a flattened round, domed like a ribbon pulled taut (its
    // axis along the side; local x becomes up once it is turned)
    const length = r * 2 + width;
    const strip = new THREE.Mesh(
      new THREE.CylinderGeometry(width / 2, width / 2, length, 32),
      ribbon,
    );
    strip.rotation.z = Math.PI / 2;
    strip.scale.set(0.14, 1, 1);
    strip.position.set(0, 0.02, r);
    side.add(cast(strip));
    for (const e of [-1, 1]) {
      const edge = new THREE.Mesh(
        new THREE.BoxGeometry(length, 0.05, 0.07),
        gold,
      );
      edge.position.set(0, 0.06, r + e * (width / 2 + 0.04));
      side.add(edge);
    }
    frame.add(side);
  }
  for (const [x, z] of [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
  ]) {
    const bowGroup = new THREE.Group();
    for (const sgn of [-1, 1]) {
      const loop = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.2, 10, 20),
        ribbon,
      );
      loop.scale.set(1.1, 0.55, 1);
      loop.rotation.set(-Math.PI / 2 + 0.4, 0, sgn * 0.45);
      loop.position.set(sgn * 0.66, 0.26, 0);
      bowGroup.add(loop);
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.05, 1.3),
        ribbon,
      );
      tail.position.set(sgn * 0.34, 0.08, 0.72);
      tail.rotation.y = sgn * 0.4;
      bowGroup.add(tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), ribbon);
    knot.scale.set(1, 0.7, 1);
    knot.position.y = 0.32;
    bowGroup.add(knot);
    bowGroup.scale.setScalar(1.45);
    bowGroup.position.set(x, 0.12, z);
    bowGroup.rotation.y = Math.atan2(x, z);
    frame.add(cast(bowGroup));
  }
}

/** A five-petal sugar flower, `r` across, with a gold heart. */
function flower(
  r: number,
  petal: THREE.Material,
  heart: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.55, 10, 6),
      petal,
    );
    leaf.scale.set(1, 0.32, 0.68);
    const a = (k / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * r * 0.45, r * 0.18, Math.sin(a) * r * 0.45);
    leaf.rotation.y = -a;
    group.add(leaf);
  }
  const centre = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.22, 10, 8),
    heart,
  );
  centre.position.y = r * 0.3;
  group.add(centre);
  return group;
}

/** A dense wreath of sugar flowers, leaves and pearls filling the band. */
export function frameFlowers(ctx: CakeFrameContext) {
  const { frame, gold, pastels, pearl, rand, ribbon, size } = ctx;
  const tile = tileHalf(size);
  const inner = quietHalf(size) + 0.3;
  const outer = tile - 0.2;
  const leafMaterial = new THREE.MeshStandardMaterial({
    color: 0x7f_ae_7a,
    roughness: 0.55,
  });
  const petals = [...pastels, ribbon];
  // A jittered grid over the band, so the wreath is full with no gaps
  const step = 0.62;
  for (let x = -outer; x <= outer; x += step) {
    for (let z = -outer; z <= outer; z += step) {
      const px = x + (rand() - 0.5) * step * 0.7;
      const pz = z + (rand() - 0.5) * step * 0.7;
      const m = Math.max(Math.abs(px), Math.abs(pz));
      if (m < inner + 0.3 || m > outer) {
        continue;
      }
      const pick = rand();
      if (pick < 0.62) {
        const r = 0.36 + rand() * 0.22;
        const f = flower(
          r,
          petals[Math.floor(rand() * petals.length)],
          rand() < 0.7 ? gold : pearl,
        );
        f.position.set(px, 0.04 + rand() * 0.08, pz);
        f.rotation.y = rand() * 6;
        frame.add(cast(f));
      } else if (pick < 0.88) {
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 6),
          leafMaterial,
        );
        leaf.scale.set(1.7, 0.22, 0.62);
        leaf.position.set(px, 0.04, pz);
        leaf.rotation.y = rand() * 6;
        frame.add(cast(leaf));
      } else {
        for (let k = 0; k < 3; k++) {
          const bead = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 8, 6),
            pearl,
          );
          bead.position.set(px + (k - 1) * 0.15, 0.08, pz + (k % 2) * 0.12);
          frame.add(bead);
        }
      }
    }
  }
}

/**
 * The tablecloth over the whole tile: a cream damask (tonal medallions and
 * scrolls) with a band of lace round the code's quiet zone. Light values
 * only, so the quiet zone and the light modules stay light.
 */
export function clothTexture(
  size: number,
  rand: () => number,
): THREE.CanvasTexture {
  const tile = tileHalf(size);
  const unit = 24;
  const px = Math.round(tile * 2 * unit);
  const at = (v: number) => (v + tile) * unit;
  return paintTexture(px, px, (context) => {
    context.fillStyle = "#f8f2e8";
    context.fillRect(0, 0, px, px);
    // A fine weave
    context.fillStyle = "rgba(150,120,90,0.05)";
    for (let i = 0; i < px; i += 3) {
      context.fillRect(i, 0, 1, px);
      context.fillRect(0, i, px, 1);
    }
    // Damask: a medallion every four modules, offset by turns, drawn in a
    // slightly deeper and a slightly brighter cream
    const period = 4 * unit;
    for (let row = -1; row * period < px + period; row++) {
      for (let col = -1; col * period < px + period; col++) {
        const cx = col * period + (row % 2 === 0 ? 0 : period / 2);
        const cy = row * period;
        context.save();
        context.translate(cx, cy);
        context.strokeStyle = "rgba(196,160,118,0.22)";
        context.lineWidth = 2;
        for (let k = 0; k < 8; k++) {
          context.rotate(Math.PI / 4);
          context.beginPath();
          context.ellipse(
            0,
            period * 0.2,
            period * 0.07,
            period * 0.17,
            0,
            0,
            Math.PI * 2,
          );
          context.stroke();
          context.beginPath();
          context.arc(
            period * 0.12,
            period * 0.34,
            period * 0.06,
            0,
            Math.PI * 1.5,
          );
          context.stroke();
        }
        context.fillStyle = "rgba(255,255,255,0.55)";
        context.beginPath();
        context.arc(0, 0, period * 0.08, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "rgba(196,160,118,0.2)";
        context.beginPath();
        context.arc(0, 0, period * 0.12, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }
    }
    // A lace doily under the cake, as wide as the code: scalloped rings with
    // eyelets and loops of petals between them, in pale rose and gilt (light
    // values only: it lies on the light modules)
    {
      const R = (size / 2) * unit * 0.97;
      context.save();
      context.translate(px / 2, px / 2);
      const rose = "rgba(222,150,142,0.5)";
      const gilt = "rgba(200,156,84,0.55)";
      for (const [k, f] of [1, 0.74, 0.48, 0.24].entries()) {
        const r = R * f;
        // A soft band, then its two fine edges
        context.strokeStyle = "rgba(244,200,192,0.42)";
        context.lineWidth = unit * 0.5;
        context.beginPath();
        context.arc(0, 0, r - unit * 0.3, 0, Math.PI * 2);
        context.stroke();
        context.strokeStyle = k % 2 === 0 ? gilt : rose;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(0, 0, r - unit * 0.58, 0, Math.PI * 2);
        context.stroke();
        // Scallops along its outer edge, an eyelet in each
        const scallops = Math.max(
          8,
          Math.round((r * 2 * Math.PI) / (unit * 1.5)),
        );
        for (let i = 0; i < scallops; i++) {
          const a = (i / scallops) * Math.PI * 2;
          const cx = Math.cos(a) * r;
          const cy = Math.sin(a) * r;
          context.strokeStyle = k % 2 === 0 ? rose : gilt;
          context.beginPath();
          context.arc(cx, cy, unit * 0.62, a - Math.PI / 2, a + Math.PI / 2);
          context.stroke();
          context.beginPath();
          context.arc(cx, cy, unit * 0.17, 0, Math.PI * 2);
          context.stroke();
        }
        // Loops of petals reaching in towards the next ring
        const petals = Math.max(6, Math.round(scallops / 2));
        for (let i = 0; i < petals; i++) {
          context.save();
          context.rotate(((i + 0.5) / petals) * Math.PI * 2);
          context.strokeStyle = rose;
          context.beginPath();
          context.ellipse(
            0,
            r - unit * 1.6,
            unit * 0.5,
            unit * 0.95,
            0,
            0,
            Math.PI * 2,
          );
          context.stroke();
          context.restore();
        }
      }
      context.restore();
    }
    // Lace round the quiet zone: a scalloped edge with eyelets, all white
    const q = quietHalf(size);
    const laceIn = at(-q) + 0.2 * unit;
    const laceOut = at(-q - 0.9);
    context.fillStyle = "rgba(255,255,255,0.9)";
    context.strokeStyle = "rgba(190,160,130,0.3)";
    context.lineWidth = 1.2;
    for (let s = 0; s < 4; s++) {
      context.save();
      context.translate(px / 2, px / 2);
      context.rotate((s * Math.PI) / 2);
      context.translate(-px / 2, -px / 2);
      const y0 = laceOut;
      const y1 = laceIn;
      const scallop = unit * 0.9;
      const end = px - laceOut;
      context.beginPath();
      context.moveTo(laceOut, y1);
      for (let x = laceOut; x + scallop <= end + 0.5; x += scallop) {
        context.arc(x + scallop / 2, y0 + 4, scallop / 2, Math.PI, 0);
      }
      context.lineTo(end, y1);
      context.closePath();
      context.fill();
      context.stroke();
      for (let x = laceOut + scallop / 2; x < end; x += scallop) {
        context.beginPath();
        context.arc(x, (y0 + y1) / 2 + 3, unit * 0.12, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }
    // Faint highlights across the weave, so the cloth isn't flat
    for (let i = 0; i < 40; i++) {
      context.fillStyle = "rgba(255,255,255,0.08)";
      context.beginPath();
      context.ellipse(
        rand() * px,
        rand() * px,
        40 + rand() * 120,
        8 + rand() * 20,
        rand() * 3,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  });
}
