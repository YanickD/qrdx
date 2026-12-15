import * as THREE from "three";
import type { LightId } from "../catalog";
import { createSmoke, type Effect } from "../effects";
import { type Block, partitionDark } from "../partition";
import {
  accentCells,
  alignmentCentres,
  type Cell,
  finderOrigins,
  timingCells,
} from "../qr-layout";
import { createRandom, seedFrom } from "../random";
import { drapedMat, groundAt } from "./ground";
import { footprint, isDark, worldUVs } from "./parts";
import { createTile, SLAB, tileHalf } from "./tile";
import type { SceneDefinition } from "./types";
import { frameGarland, frameMoat, frameWall } from "./village-frames";
import {
  archPanel,
  bevelBox,
  box,
  createVillageKit,
  gableRoof,
  hipRoof,
  lantern,
  pine,
  ringRoof,
  type VillageKit,
} from "./village-kit";
import { createTerrain, type Rect, type Terrain } from "./village-terrain";

const smooth = (from: number, to: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/** Gap between a roof's eaves and the edge of its modules. */
const EAVE = 0.025;
/** Walls stand this far in from the edge of their modules. */
const INSET = 0.08;

interface Place {
  /** The code's modules, row by row, `true` for dark */
  dark: readonly (readonly boolean[])[];
  group: THREE.Group;
  kit: VillageKit;
  rand: () => number;
  size: number;
  /** Chimney tops, for the smoke */
  smoke: THREE.Vector3[];
  terrain: Terrain;
}

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** World rectangle of modules [x, x + w) × [y, y + h). */
const rectOf = (x: number, y: number, w: number, h: number, size: number) => ({
  x0: x - size / 2,
  x1: x + w - size / 2,
  z0: y - size / 2,
  z1: y + h - size / 2,
});

/** A stone footing over exactly the rectangle; its top is dark. */
function footing(
  place: Place,
  rect: Rect,
  bottom: number,
  top: number,
  sides?: THREE.Material,
) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const h = top - bottom;
  const geometry = new THREE.BoxGeometry(w, h, d);
  worldUVs(geometry, { w, h, d }, { u: 0.5, v: 0.5 });
  const { ground } = place.kit;
  const mesh = new THREE.Mesh(
    geometry,
    sides ? [sides, sides, ground, ground, sides, sides] : place.kit.footing,
  );
  mesh.position.set(
    (rect.x0 + rect.x1) / 2,
    bottom + h / 2,
    (rect.z0 + rect.z1) / 2,
  );
  place.group.add(cast(mesh));
}

/**
 * Windows (and one door) on an upright wall: `count` bays along a wall of
 * `length`, its face `out` from the house's centre, turned to `angle`.
 */
function windows(
  place: Place,
  target: THREE.Group,
  {
    angle,
    count,
    door,
    floorY,
    out,
    rows,
    wall,
  }: {
    angle: number;
    count: number;
    door: boolean;
    floorY: number;
    out: number;
    rows: number;
    wall: number;
  },
) {
  const { kit, rand } = place;
  const shutter = kit.shutters[Math.floor(rand() * kit.shutters.length)];
  const hasShutters = rand() < 0.4;
  const doorAt = door ? Math.floor(rand() * count) : -1;
  for (let i = 0; i < count; i++) {
    const along = i - count / 2 + 0.5;
    for (let row = 0; row < rows; row++) {
      const bay = new THREE.Group();
      const isDoor = row === 0 && i === doorAt;
      if (isDoor) {
        const height = Math.min(0.36, wall * 0.6);
        bay.add(
          box(
            0.22,
            height,
            0.025,
            kit.doors[Math.floor(rand() * kit.doors.length)],
            0,
            height / 2,
            0.012,
          ),
          box(0.26, 0.03, 0.04, kit.trim, 0, height + 0.015, 0.02),
          box(
            0.05,
            0.05,
            0.03,
            kit.lights[Math.floor(rand() * 4)],
            0,
            height + 0.08,
            0.02,
          ),
        );
        bay.position.set(along, floorY, out);
      } else {
        const lit = rand() < 0.55;
        const y = rows === 2 ? wall * (row === 0 ? 0.3 : 0.74) : wall * 0.56;
        bay.add(
          box(0.2, 0.24, 0.02, kit.frame, 0, 0, 0.01),
          box(
            0.15,
            0.19,
            0.024,
            lit ? kit.lights[Math.floor(rand() * 4)] : kit.glass,
            0,
            0,
            0.014,
          ),
          box(0.24, 0.025, 0.05, kit.trim, 0, -0.13, 0.024),
        );
        if (hasShutters) {
          bay.add(
            box(0.075, 0.22, 0.014, shutter, -0.145, 0, 0.012),
            box(0.075, 0.22, 0.014, shutter, 0.145, 0, 0.012),
          );
        }
        bay.position.set(along, floorY + y, out);
      }
      // Turn the bay to face out from this wall
      const pivot = new THREE.Group();
      pivot.rotation.y = angle;
      pivot.add(bay);
      target.add(pivot);
    }
  }
}

/** A house (or a cottage) on a block of dark modules. */
function house(place: Place, block: Block) {
  const { kit, rand, size, terrain } = place;
  const { cx, cz, w, d } = footprint(block, size);
  const rect = rectOf(block.x, block.y, block.w, block.h, size);
  const base = terrain.minIn(rect);
  const floor = terrain.maxIn(rect) + 0.1;
  const plaster = kit.plasters[Math.floor(rand() * kit.plasters.length)];
  // A short plinth in the house's plaster; its top, round the walls, is
  // snow at an angle and needles when faced (houses stand only on level
  // ground: across a fall the block is a grove)
  footing(place, rect, base - 0.05, floor, plaster);
  // A ledge of snow round the house's foot, under the eaves (hidden from
  // above, kept clear of the seam between two houses)
  for (const [lx, lz, lw, ld] of [
    [cx, cz - d / 2 + 0.057, w - 0.12, 0.045],
    [cx, cz + d / 2 - 0.057, w - 0.12, 0.045],
    [cx - w / 2 + 0.057, cz, 0.045, d - 0.12],
    [cx + w / 2 - 0.057, cz, 0.045, d - 0.12],
  ]) {
    place.group.add(box(lw, 0.03, ld, kit.snow, lx, floor + 0.015, lz));
  }
  const cells = block.w * block.h;
  const storeys =
    cells >= 4 ? (rand() < 0.65 ? 2 : 1) : cells >= 2 && rand() < 0.3 ? 2 : 1;
  const wall =
    storeys === 2
      ? 1.02 + rand() * 0.18
      : (cells === 1 ? 0.46 : 0.55) + rand() * 0.22;
  const slate = kit.slates[Math.floor(rand() * kit.slates.length)];
  const home = new THREE.Group();
  home.position.set(cx, 0, cz);
  const bodyW = w - INSET * 2;
  const bodyD = d - INSET * 2;
  home.add(cast(bevelBox(bodyW, wall, bodyD, plaster, 0, floor + wall / 2, 0)));
  if (storeys === 2) {
    home.add(
      box(
        bodyW + 0.012,
        0.035,
        bodyD + 0.012,
        kit.timber,
        0,
        floor + wall * 0.52,
        0,
      ),
    );
  }

  // The roof: a gable along the longer side, or hipped
  const along = w >= d;
  const length = (along ? w : d) - EAVE * 2;
  const span = (along ? d : w) - EAVE * 2;
  const square = w === d;
  const hipped = (square && rand() < 0.6) || rand() < 0.12;
  // Steep roofs, as snow country builds them
  const rise = Math.min(1.55, span * (0.64 + rand() * 0.2));
  const roofs = new THREE.Group();
  roofs.position.y = floor + wall;
  if (!along) {
    roofs.rotation.y = Math.PI / 2;
  }
  const roof = new THREE.Mesh(
    hipped ? hipRoof(length, span, rise) : gableRoof(length, span, rise),
    hipped ? slate : [slate, plaster],
  );
  roofs.add(cast(roof));
  // Snow over the upper part of the slopes (it melts as the scene faces you)
  const share = 0.4 + rand() * 0.16;
  const snow = new THREE.Mesh(
    hipped
      ? hipRoof(length - span * (1 - share), span * share, rise * share)
      : gableRoof(length - 0.02, span * share, rise * share),
    kit.snowFade,
  );
  snow.position.y = rise * (1 - share) + 0.014;
  roofs.add(snow);
  // Dormers on the longer gabled roofs: a little gabled window on the
  // slope, lit; its roof is slate like the house's (dark from above)
  if (!hipped && length >= 1.7) {
    const slopeY = (z: number) => rise * (1 - (2 * Math.abs(z)) / span);
    const count = Math.max(1, Math.floor(length / 1.05));
    for (const sideSign of [1, -1]) {
      if (sideSign === -1 && rand() < 0.4) {
        continue;
      }
      for (let k = 0; k < count; k++) {
        const xd = (k - (count - 1) / 2) * (length / count);
        const zf = (span / 2) * 0.52;
        const depth = Math.min(0.42, span * 0.24);
        const y0 = slopeY(zf);
        const dormer = new THREE.Group();
        dormer.add(
          cast(box(0.36, 0.32, depth, plaster, 0, y0 + 0.1, -depth / 2)),
        );
        dormer.add(
          box(
            0.17,
            0.17,
            0.02,
            kit.lights[Math.floor(rand() * 4)],
            0,
            y0 + 0.12,
            0.012,
          ),
        );
        dormer.add(box(0.21, 0.025, 0.04, kit.trim, 0, y0 + 0.02, 0.02));
        const cap = new THREE.Mesh(gableRoof(depth + 0.06, 0.46, 0.2), [
          slate,
          plaster,
        ]);
        cap.rotation.y = Math.PI / 2;
        cap.position.set(0, y0 + 0.26, -depth / 2 + 0.03);
        dormer.add(cast(cap));
        dormer.position.set(xd, 0, sideSign * zf);
        if (sideSign === -1) {
          dormer.rotation.y = Math.PI;
          dormer.position.x = xd;
        }
        roofs.add(dormer);
      }
    }
  }
  home.add(roofs);

  // A chimney on one slope, with a dark cap (seen from above)
  if (cells >= 2 && rand() < 0.62) {
    const slide = (rand() - 0.5) * Math.max(0, length - 0.5);
    const side = (rand() < 0.5 ? -1 : 1) * span * 0.2;
    const ridgeAt = rise * (1 - (Math.abs(side) * 2) / span);
    const height = ridgeAt + 0.32;
    const chimney = new THREE.Group();
    chimney.add(
      cast(bevelBox(0.16, height, 0.16, kit.stone, 0, height / 2, 0, 0.02)),
      cast(box(0.21, 0.045, 0.21, kit.bed, 0, height + 0.02, 0)),
    );
    chimney.add(box(0.2, 0.025, 0.2, kit.snowFade, 0, height + 0.055, 0));
    const cxLocal = along ? slide : side;
    const czLocal = along ? side : slide;
    chimney.position.set(cxLocal, floor + wall, czLocal);
    home.add(chimney);
    if (rand() < 0.55) {
      place.smoke.push(
        new THREE.Vector3(
          cx + cxLocal,
          floor + wall + height + 0.12,
          cz + czLocal,
        ),
      );
    }
  }

  // Windows and a door on each wall
  const sides = [
    { angle: 0, count: block.w, out: bodyD / 2, toward: [0, 1] },
    { angle: Math.PI, count: block.w, out: bodyD / 2, toward: [0, -1] },
    { angle: Math.PI / 2, count: block.h, out: bodyW / 2, toward: [1, 0] },
    { angle: -Math.PI / 2, count: block.h, out: bodyW / 2, toward: [-1, 0] },
  ];
  let doorDone = false;
  for (const side of sides) {
    const [tx, tz] = side.toward;
    // A door only onto a light module (a lane), once per house
    const outside = isDark(
      place.dark,
      tx > 0 ? block.x + block.w : tx < 0 ? block.x - 1 : block.x,
      tz > 0 ? block.y + block.h : tz < 0 ? block.y - 1 : block.y,
    );
    const door: boolean = !doorDone && !outside && rand() < 0.55;
    doorDone ||= door;
    windows(place, home, {
      angle: side.angle,
      count: side.count,
      door,
      floorY: floor,
      out: side.out,
      rows: storeys,
      wall,
    });
    // The lower storey's windows, where the ground falls away on this side
    const ground = terrain.heightAt(
      cx + tx * (w / 2 + 0.3),
      cz + tz * (d / 2 + 0.3),
    );
    const drop = floor - ground;
    if (drop > 0.55) {
      windows(place, home, {
        angle: side.angle,
        count: side.count,
        door: false,
        floorY: ground + 0.04,
        out: side.out + INSET,
        rows: 1,
        wall: drop - 0.1,
      });
    }
  }
  place.group.add(home);
}

/** The highest ground within `reach` of a point, lifted to the mat. */
const groundUnder = (terrain: Terrain, x: number, z: number, reach: number) =>
  groundAt(terrain.heightAt, x, z, reach);

/**
 * A mat over exactly one module's square, draped on the ground. It takes
 * the ground material: snow at an angle, dark needles when the code faces
 * you.
 */
function groundMat(place: Place, rect: Rect) {
  place.group.add(
    drapedMat(place.terrain.heightAt, rect.x0, rect.z0, place.kit.ground),
  );
}

/**
 * A grove on a block of dark modules: a footing whose top is dark, and on
 * it a cluster of snowy pines of mixed sizes, one to three per module, so
 * from above the block is all needles and shade. On an accent module a
 * single pine carries a deep glossy bauble on its tip.
 */
function grove(place: Place, block: Block, bauble?: THREE.Material) {
  const { kit, rand, size, terrain } = place;
  for (let j = 0; j < block.h; j++) {
    for (let i = 0; i < block.w; i++) {
      // No footing: the pines stand in the snow on the slope, on a mat
      // that drapes the ground (snow at an angle, needles when faced)
      const cell = rectOf(block.x + i, block.y + j, 1, 1, size);
      groundMat(place, cell);
      const x = block.x + i + 0.5 - size / 2;
      const z = block.y + j + 0.5 - size / 2;
      if (bauble) {
        const height = 1.1 + rand() * 0.5;
        const top = groundUnder(terrain, x, z, 0.3);
        const tree = pine(kit, 0.47, height, rand, kit.snowFade);
        tree.position.set(x, top, z);
        tree.userData.cell = [x - 0.5, z - 0.5];
        place.group.add(cast(tree));
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 18, 14),
          bauble,
        );
        ball.position.set(x, top + height * 0.97 + 0.2, z);
        ball.userData.accent = true;
        place.group.add(cast(ball));
        continue;
      }
      // Each pine inside its own module (no branch over a neighbour)
      const pick = rand();
      const spots: [number, number, number][] =
        pick < 0.3
          ? [[0, 0, 0.47]]
          : pick < 0.7
            ? [
                [-0.14, -0.12, 0.3],
                [0.14, 0.12, 0.3],
              ]
            : [
                [-0.17, -0.12, 0.26],
                [0.18, -0.08, 0.26],
                [0, 0.2, 0.27],
              ];
      for (const [dx, dz, r] of spots) {
        const radius = r * (0.92 + rand() * 0.08);
        const height = radius * (2.2 + rand() * 1.8);
        const tree = pine(kit, radius, height, rand, kit.snowFade);
        tree.position.set(
          x + dx,
          groundUnder(terrain, x + dx, z + dz, radius * 0.6),
          z + dz,
        );
        tree.userData.cell = [x - 0.5, z - 0.5];
        place.group.add(cast(tree));
      }
    }
  }
}

/** An accent on a light module: a bright glossy bauble resting on the snow, a gold cap on it. */
function baubleOn(place: Place, cell: Cell, material: THREE.Material) {
  const { kit, size, terrain } = place;
  const x = cell.x + 0.5 - size / 2;
  const z = cell.y + 0.5 - size / 2;
  const y = terrain.heightAt(x, z);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), material);
  ball.position.set(x, y + 0.27, z);
  ball.userData.accent = true;
  place.group.add(cast(ball));
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.05, 0.05, 10),
    kit.bell,
  );
  cap.position.set(x, y + 0.565, z);
  cap.userData.accent = true;
  place.group.add(cap);
}

/**
 * A lamp on a light module. `coloured`: a pale enamel cap (a small colourful
 * dot from above, still light); otherwise a cap of snow.
 */
function lanternOn(place: Place, x: number, z: number, coloured = false) {
  const { kit, rand, terrain } = place;
  const cap = coloured
    ? kit.caps[Math.floor(rand() * kit.caps.length)]
    : kit.snow;
  const lamp = lantern(
    kit,
    kit.lamps[Math.floor(rand() * kit.lamps.length)],
    0.42,
    cap,
  );
  lamp.position.set(x, terrain.heightAt(x, z), z);
  place.group.add(lamp);
}

/**
 * A finder eye as a walled farmstead: the dark ring is a range of low
 * buildings round a courtyard (one roof all round, an arched gate on one
 * side), the light ring is the snowy yard, and the dark centre is a keep.
 */
function courtyard(place: Place, origin: Cell, variant: number, top: number) {
  const { kit, rand, size } = place;
  const floor = top + 0.1;
  const o = rectOf(origin.x, origin.y, 7, 7, size);
  const cx = (o.x0 + o.x1) / 2;
  const cz = (o.z0 + o.z1) / 2;
  // The ring's footing: four strips
  const strips: Rect[] = [
    { x0: o.x0, x1: o.x1, z0: o.z0, z1: o.z0 + 1 },
    { x0: o.x0, x1: o.x1, z0: o.z1 - 1, z1: o.z1 },
    { x0: o.x0, x1: o.x0 + 1, z0: o.z0 + 1, z1: o.z1 - 1 },
    { x0: o.x1 - 1, x1: o.x1, z0: o.z0 + 1, z1: o.z1 - 1 },
  ];
  for (const strip of strips) {
    footing(place, strip, top - 0.02, floor);
  }
  const wall = 0.6;
  const plaster = kit.plasters[variant % kit.plasters.length];
  const slate = kit.slates[(variant + 1) % kit.slates.length];
  const farm = new THREE.Group();
  farm.position.set(cx, floor, cz);
  const outer = 3.5 - INSET;
  const inner = 2.5 + INSET;
  const thick = outer - inner;
  const mid = (outer + inner) / 2;
  // The gate faces the village's middle
  const gateSide =
    Math.abs(cx) > Math.abs(cz) ? (cx > 0 ? 3 : 1) : cz > 0 ? 2 : 0;
  for (let s = 0; s < 4; s++) {
    const range = new THREE.Group();
    range.rotation.y = (s * Math.PI) / 2;
    const long = s % 2 === 0 ? outer * 2 : inner * 2;
    // Side s runs along local x at local z = mid (side 0: +z)
    if (s === gateSide) {
      const gap = 0.56;
      const piece = (long - gap) / 2;
      range.add(
        cast(
          bevelBox(
            piece,
            wall,
            thick,
            plaster,
            -(gap + piece) / 2,
            wall / 2,
            mid,
          ),
        ),
        cast(
          bevelBox(
            piece,
            wall,
            thick,
            plaster,
            (gap + piece) / 2,
            wall / 2,
            mid,
          ),
        ),
        cast(
          box(
            gap + 0.02,
            wall - 0.42,
            thick,
            plaster,
            0,
            0.42 + (wall - 0.42) / 2,
            mid,
          ),
        ),
        box(gap + 0.06, 0.04, thick + 0.02, kit.timber, 0, 0.42, mid),
      );
    } else {
      range.add(cast(bevelBox(long, wall, thick, plaster, 0, wall / 2, mid)));
    }
    farm.add(range);
    // Windows on the outer and inner faces, one per module
    const pivotOut = new THREE.Group();
    pivotOut.rotation.y = (s * Math.PI) / 2;
    windows(place, pivotOut, {
      angle: 0,
      count: s % 2 === 0 ? 7 : 5,
      door: false,
      floorY: 0,
      out: outer,
      rows: 1,
      wall,
    });
    const pivotIn = new THREE.Group();
    pivotIn.rotation.y = (s * Math.PI) / 2 + Math.PI;
    windows(place, pivotIn, {
      angle: 0,
      count: 5,
      door: s !== gateSide && rand() < 0.5,
      floorY: 0,
      out: -inner,
      rows: 1,
      wall,
    });
    farm.add(pivotOut, pivotIn);
  }
  const roof = new THREE.Mesh(ringRoof(3.5 - EAVE, 2.5 + EAVE, 0.5), slate);
  roof.position.y = wall;
  farm.add(cast(roof));
  const share = 0.5;
  const snow = new THREE.Mesh(
    ringRoof(3 + (0.5 - EAVE) * share, 3 - (0.5 - EAVE) * share, 0.5 * share),
    kit.snowFade,
  );
  snow.position.y = wall + 0.5 * (1 - share) + 0.014;
  farm.add(snow);

  // Snow drifted into the yard's corners and against the walls (the yard
  // is the light ring, so the drifts are light too)
  for (const [dx, dz, r] of [
    [2, 2, 0.42],
    [-2, 2, 0.38],
    [2, -2, 0.4],
    [-2, -2, 0.44],
    [0.9, 2.05, 0.3],
    [-2.05, -0.8, 0.32],
  ]) {
    const drift = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), kit.snow);
    drift.scale.set(1.2, 0.34, 1);
    drift.position.set(dx, 0, dz);
    farm.add(drift);
  }

  // The keep in the middle (3 × 3)
  const keepRect = rectOf(origin.x + 2, origin.y + 2, 3, 3, size);
  footing(place, keepRect, top - 0.02, floor);
  const keepWall = variant === 2 ? 1.35 : 0.95 + rand() * 0.2;
  const keepPlaster = kit.plasters[(variant + 3) % kit.plasters.length];
  farm.add(
    cast(
      bevelBox(
        3 - INSET * 2 - 0.04,
        keepWall,
        3 - INSET * 2 - 0.04,
        keepPlaster,
        0,
        keepWall / 2,
        0,
        0.05,
      ),
    ),
  );
  for (let s = 0; s < 4; s++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (s * Math.PI) / 2;
    windows(place, pivot, {
      angle: 0,
      count: 3,
      door: s === gateSide,
      floorY: 0,
      out: 1.5 - INSET - 0.02,
      rows: variant === 2 ? 2 : 1,
      wall: keepWall,
    });
    farm.add(pivot);
  }
  const keepRise = variant === 1 ? 0.85 : 1.15;
  const keepRoof = new THREE.Mesh(
    hipRoof(3 - EAVE * 2, 3 - EAVE * 2, keepRise),
    kit.slates[(variant + 2) % kit.slates.length],
  );
  keepRoof.position.y = keepWall;
  farm.add(cast(keepRoof));
  const keepSnow = new THREE.Mesh(
    hipRoof((3 - EAVE * 2) * 0.62, (3 - EAVE * 2) * 0.62, keepRise * 0.62),
    kit.snowFade,
  );
  keepSnow.position.y = keepWall + keepRise * 0.38 + 0.014;
  farm.add(keepSnow);
  place.group.add(farm);

  // Lamps in the yard's four corners
  for (const [dx, dz] of [
    [1.5, 1.5],
    [5.5, 1.5],
    [1.5, 5.5],
    [5.5, 5.5],
  ]) {
    lanternOn(place, o.x0 + dx, o.z0 + dz);
  }
}

/**
 * An alignment pattern as a hedged garden: a square of dark clipped hedge
 * (the dark ring), a snowy lawn (the light ring) and a roofed well in the
 * middle (the dark centre).
 */
function garden(place: Place, centre: Cell, top: number) {
  const { kit, size } = place;
  const rect = rectOf(centre.x - 2, centre.y - 2, 5, 5, size);
  const height = 0.36;
  const strips: Rect[] = [
    { x0: rect.x0, x1: rect.x1, z0: rect.z0, z1: rect.z0 + 1 },
    { x0: rect.x0, x1: rect.x1, z0: rect.z1 - 1, z1: rect.z1 },
    { x0: rect.x0, x1: rect.x0 + 1, z0: rect.z0 + 1, z1: rect.z1 - 1 },
    { x0: rect.x1 - 1, x1: rect.x1, z0: rect.z0 + 1, z1: rect.z1 - 1 },
  ];
  for (const strip of strips) {
    const w = strip.x1 - strip.x0;
    const d = strip.z1 - strip.z0;
    const x = (strip.x0 + strip.x1) / 2;
    const z = (strip.z0 + strip.z1) / 2;
    place.group.add(cast(box(w, height, d, kit.hedge, x, top + height / 2, z)));
    place.group.add(
      box(w - 0.18, 0.03, d - 0.18, kit.snowFade, x, top + height + 0.015, z),
    );
  }
  // The well
  const well = rectOf(centre.x, centre.y, 1, 1, size);
  footing(place, well, top - 0.02, top + 0.06);
  const wx = (well.x0 + well.x1) / 2;
  const wz = (well.z0 + well.z1) / 2;
  const group = new THREE.Group();
  group.position.set(wx, top + 0.06, wz);
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.29, 0.24, 14),
    kit.stone,
  );
  ring.position.y = 0.12;
  group.add(cast(ring));
  for (const s of [-1, 1]) {
    group.add(cast(box(0.04, 0.5, 0.04, kit.timber, s * 0.25, 0.25, 0)));
  }
  const roof = new THREE.Mesh(hipRoof(0.95, 0.95, 0.38), kit.slates[0]);
  roof.position.y = 0.5;
  group.add(cast(roof));
  const snow = new THREE.Mesh(hipRoof(0.58, 0.58, 0.23), kit.snowFade);
  snow.position.y = 0.5 + 0.15 + 0.012;
  group.add(snow);
  place.group.add(group);
}

/**
 * The bell tower on the summit (2 × 2 dark modules): a plastered shaft with
 * stone corners, an open belfry where a bell glows, and a slate spire.
 */
function tower(place: Place, cell: Cell, span: 1 | 2 = 2): THREE.Vector3 {
  const { kit, size, terrain } = place;
  const rect = rectOf(cell.x, cell.y, span, span, size);
  const base = terrain.minIn(rect);
  const floor = terrain.maxIn(rect) + 0.12;
  footing(place, rect, base - 0.05, floor);
  const group = new THREE.Group();
  group.position.set((rect.x0 + rect.x1) / 2, floor, (rect.z0 + rect.z1) / 2);
  // On a single module it is a slender tower: half as wide, as tall
  group.scale.set(span / 2, 1, span / 2);
  const shaft = 1.6;
  const height = 2.5;
  group.add(
    cast(
      bevelBox(shaft, height, shaft, kit.plasters[1], 0, height / 2, 0, 0.04),
    ),
  );
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    group.add(
      cast(
        box(
          0.14,
          height,
          0.14,
          kit.stone,
          (sx * shaft) / 2,
          height / 2,
          (sz * shaft) / 2,
        ),
      ),
    );
  }
  for (let s = 0; s < 4; s++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (s * Math.PI) / 2;
    for (const y of [0.75, 1.65]) {
      pivot.add(
        box(0.12, 0.26, 0.03, kit.lights[s % 4], 0, y, shaft / 2 + 0.01),
      );
      pivot.add(box(0.18, 0.32, 0.02, kit.trim, 0, y, shaft / 2 + 0.002));
    }
    group.add(pivot);
  }
  // Cornice, belfry and its glow
  const cornice = height;
  group.add(cast(box(1.76, 0.1, 1.76, kit.trim, 0, cornice + 0.05, 0)));
  group.add(box(1.7, 0.03, 1.7, kit.snow, 0, cornice + 0.115, 0));
  const belfry = 0.85;
  const b0 = cornice + 0.13;
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Mesh(
      archPanel(1.7, belfry, 0.14, 2),
      kit.plasters[1],
    );
    side.position.set(0, b0, 0.78);
    const pivot = new THREE.Group();
    pivot.rotation.y = (s * Math.PI) / 2;
    pivot.add(cast(side));
    group.add(pivot);
  }
  group.add(box(0.9, belfry - 0.1, 0.9, kit.belfry, 0, b0 + belfry / 2, 0));
  const bellShape = [
    new THREE.Vector2(0.001, 0.36),
    new THREE.Vector2(0.1, 0.34),
    new THREE.Vector2(0.15, 0.24),
    new THREE.Vector2(0.17, 0.1),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.001, 0.0),
  ];
  const bell = new THREE.Mesh(new THREE.LatheGeometry(bellShape, 18), kit.bell);
  bell.position.y = b0 + 0.18;
  bell.scale.setScalar(1.15);
  group.add(bell);
  const lamp = new THREE.PointLight(0xff_c0_70, 6, 5, 1.6);
  lamp.position.y = b0 + belfry / 2;
  lamp.userData.glow = 6;
  group.add(lamp);
  const b1 = b0 + belfry;
  group.add(cast(box(1.86, 0.12, 1.86, kit.trim, 0, b1 + 0.06, 0)));
  // The spire covers the tower's modules
  const spireRise = 1.85;
  const spire = new THREE.Mesh(
    hipRoof(2 - EAVE * 2, 2 - EAVE * 2, spireRise),
    kit.slates[3],
  );
  spire.position.y = b1 + 0.12;
  group.add(cast(spire));
  const spireSnow = new THREE.Mesh(
    hipRoof(0.62, 0.62, spireRise * 0.32),
    kit.snowFade,
  );
  spireSnow.position.y = b1 + 0.12 + spireRise * 0.68 + 0.01;
  group.add(spireSnow);
  const tip = b1 + 0.12 + spireRise;
  group.add(cast(box(0.025, 0.32, 0.025, kit.iron, 0, tip + 0.16, 0)));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), kit.bell);
  ball.position.y = tip + 0.12;
  group.add(ball);
  place.group.add(group);
  return new THREE.Vector3(
    group.position.x,
    floor + tip + 0.35,
    group.position.z,
  );
}

/** One palette: dark tops stay dark (lightness ≤ 0.3), caps stay pale. */
interface VillagePalette {
  /** Pale enamel lamp caps, seen from above on light modules */
  caps: number[];
  hedge: number;
  /** The lamp glass and the bows on the frame */
  lamp: number;
  needles: number;
  ribbon: number;
  roofs: number[];
  walls: number[];
  window: number;
}

const PALETTES: Record<string, VillagePalette> = {
  mixed: {
    roofs: [
      0x3a_48_5e, 0x5a_2a_24, 0x23_3f_31, 0x3d_2a_46, 0x2c_33_40, 0x4a_2f_26,
    ],
    walls: [
      0xf3_ef_e7, 0xee_d6_a0, 0xe6_b9_a4, 0xcf_d9_c3, 0xc8_d5_e0, 0xf1_c9_8a,
    ],
    window: 0xff_b0_52,
    lamp: 0xff_b2_58,
    caps: [0xf7_d6_de, 0xf6_e3_b0, 0xcf_ec_dd, 0xd3_e2_f6],
    needles: 0x1c_38_2a,
    hedge: 0x1d_36_29,
    ribbon: 0xb0_2a_30,
  },
  slate: {
    roofs: [0x3a_48_5e, 0x42_50_66, 0x34_42_57, 0x2f_3a_4c],
    walls: [0xf3_ef_e7, 0xe9_e2_d6, 0xef_e3_cc],
    window: 0xff_b0_52,
    lamp: 0xff_b8_62,
    caps: [0xe3_ea_f4, 0xf3_ef_e7, 0xd9_e3_ef, 0xee_e6_d6],
    needles: 0x1f_37_30,
    hedge: 0x22_35_31,
    ribbon: 0x2c_4a_6e,
  },
  terracotta: {
    roofs: [0x5e_2b_22, 0x4f_24_1e, 0x66_32_26, 0x55_2e_2a],
    walls: [0xf1_e2_c4, 0xee_d6_a0, 0xf3_ef_e7, 0xe9_cf_b4],
    window: 0xff_a8_48,
    lamp: 0xff_a2_44,
    caps: [0xf6_dc_b8, 0xf3_cf_c0, 0xf6_e9_c8, 0xee_d8_b0],
    needles: 0x24_3a_25,
    hedge: 0x27_3b_26,
    ribbon: 0x9c_3a_1f,
  },
  forest: {
    roofs: [0x1f_3a_2c, 0x24_40_2f, 0x1b_33_2a, 0x2a_3f_2a],
    walls: [0xf3_ef_e7, 0xdd_e5_d2, 0xe9_e2_d6, 0xf2_ea_d2],
    window: 0xff_bd_66,
    lamp: 0xff_c0_6a,
    caps: [0xdd_f0_dd, 0xf2_ec_c6, 0xe6_f0_e2, 0xf6_e0_d6],
    needles: 0x18_33_25,
    hedge: 0x1a_30_24,
    ribbon: 0xa8_2a_2a,
  },
  midnight: {
    roofs: [0x1c_25_40, 0x23_2c_4a, 0x1a_22_38, 0x29_2f_4c],
    walls: [0xe6_ec_f4, 0xd6_e0_ee, 0xf3_ef_e7, 0xdc_d8_ea],
    window: 0xff_d2_8a,
    lamp: 0xff_d6_96,
    caps: [0xdc_e6_f8, 0xe8_e0_f6, 0xf3_ef_e7, 0xd6_ec_f0],
    needles: 0x18_2c_30,
    hedge: 0x1b_2c_33,
    ribbon: 0x2f_3f_7a,
  },
  heather: {
    roofs: [0x3a_24_40, 0x45_28_4a, 0x33_22_3a, 0x4a_2c_3f],
    walls: [0xf1_e0_ea, 0xe6_d8_ee, 0xf3_ef_e7, 0xef_d4_dc],
    window: 0xff_b6_78,
    lamp: 0xff_bc_80,
    caps: [0xf6_d8_ec, 0xe6_dc_f6, 0xf8_e8_d8, 0xdc_ee_f0],
    needles: 0x22_30_2a,
    hedge: 0x2a_2a_36,
    ribbon: 0x7c_2f_6a,
  },
};

/**
 * Each palette's accent colours: deep ones for dark modules (sRGB lightness
 * ≤ 0.35) and bright ones for light modules (≥ 0.6), so an accent adds
 * colour without turning its module.
 */
const RED = 0xb3_20_2c;
const BLUE = 0x2a_4f_b0;
const PURPLE = 0x6a_2a_9a;
const GREEN = 0x14_6a_3a;
const GOLD = 0xf2_c1_4e;
const PINK = 0xf4_a6_c6;
const MINT = 0x9e_e0_c4;
const SKY = 0x9c_cd_f4;
const LAVENDER = 0xc8_b4_f0;
const GLINTS: Record<string, { dark: number[]; light: number[] }> = {
  mixed: {
    dark: [RED, BLUE, PURPLE, GREEN],
    light: [GOLD, PINK, MINT, SKY, LAVENDER],
  },
  slate: { dark: [BLUE, RED], light: [SKY, GOLD] },
  terracotta: { dark: [RED, PURPLE], light: [GOLD, PINK] },
  forest: { dark: [RED, GREEN], light: [GOLD, MINT] },
  midnight: { dark: [BLUE, PURPLE], light: [SKY, LAVENDER] },
  heather: { dark: [PURPLE, RED], light: [LAVENDER, PINK] },
};

/** How bright the scene's own lights are, by light (a share of full). */
const GLOW: Record<LightId, { lamps: number; windows: number }> = {
  day: { windows: 0.9, lamps: 2.2 },
  golden: { windows: 3.2, lamps: 8 },
  night: { windows: 7, lamps: 14 },
};

/**
 * Hill village: a soft, round hill town in a snowy pine wood on a square
 * tile, terraces of snow banked one above the next, climbing to a bell
 * tower whose belfry glows. From straight above, the
 * roofs, dark footings, pines and hedges are the code's dark modules and
 * the snow is the light ones; the finder eyes are walled farmsteads, the
 * alignment pattern a hedged garden, the timing lines lanes of small pines.
 * A frame (a wall, a garland or a frozen moat) stays round it all.
 */
export const village: SceneDefinition = {
  id: "village",
  limits: { maxW: 4, maxH: 3 },
  angled: { yaw: 45, pitch: 29, fov: 22, zoom: 1, targetY: 0 },
  sun: { azimuth: -58, elevation: 22, color: 0xff_dc_b8, intensity: 1.7 },
  hemisphere: { sky: 0xbe_cf_ec, bounce: 0xff_ef_dc, intensity: 0.5 },
  sky: { top: 0xef_e9_e2, horizon: 0xfb_f9_f6 },
  ground: 0xf6_f7_fa,
  snow: 0,
  hero: {
    ao: { intensity: 0.85, radius: 0.7 },
    environment: 0.3,
    exposure: 1,
    light: { sunAngled: 2.1, sunFaced: 1.02, skyAngled: 0.42, skyFaced: 0.36 },
    bloom: { strength: 0.75, radius: 0.2, threshold: 2 },
    snowfall: 0,
  },
  build({ dark, rand, size, motion = false, choice }) {
    const kit = createVillageKit(createRandom(5));
    const group = new THREE.Group();
    const reserved = dark.map((row) => row.map(() => false));
    const reserve = (x: number, y: number, w: number, h: number) => {
      for (let j = y; j < y + h; j++) {
        for (let i = x; i < x + w; i++) {
          if (reserved[j]?.[i] !== undefined) {
            reserved[j][i] = true;
          }
        }
      }
    };
    const finders = finderOrigins(size);
    for (const f of finders) {
      reserve(f.x, f.y, 7, 7);
    }
    const alignments = alignmentCentres(dark);
    for (const a of alignments) {
      reserve(a.x - 2, a.y - 2, 5, 5);
    }
    const timing = timingCells(dark, alignments);
    for (const t of timing) {
      reserve(t.x, t.y, 1, 1);
    }
    // Accents: deep baubles on pines (dark modules), bright ones on the snow
    // (light modules), within the code's budget, never on a fixed pattern
    const accents = accentCells(
      dark,
      createRandom(seedFrom(`accents:${size}`)),
      (x, y) => !reserved[y][x],
    );
    for (const a of accents) {
      if (a.dark) {
        reserve(a.x, a.y, 1, 1);
      }
    }
    // The bell tower crowns the hill at the code's middle: on the 2 x 2 of
    // dark modules nearest the middle if that's close, else on the single
    // dark module nearest it (a slender tower)
    const pair = findSummit(dark, reserved);
    const near = (c: Cell, span: number) =>
      Math.hypot(c.x + span / 2 - size / 2, c.y + span / 2 - size / 2);
    let crownSpan: 1 | 2 = 2;
    let summitCell: Cell | null = pair && near(pair, 2) <= 2 ? pair : null;
    if (!summitCell) {
      let best = Number.POSITIVE_INFINITY;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (dark[y][x] && !reserved[y][x] && near({ x, y }, 1) < best) {
            best = near({ x, y }, 1);
            summitCell = { x, y };
            crownSpan = 1;
          }
        }
      }
    }
    if (summitCell) {
      reserve(summitCell.x, summitCell.y, crownSpan, crownSpan);
    }
    const summit = summitCell
      ? {
          x: summitCell.x + crownSpan / 2 - size / 2,
          z: summitCell.y + crownSpan / 2 - size / 2,
        }
      : { x: 0, z: 0 };
    // A few houses on small level shelves up the slopes: blocks of two or
    // more dark modules part-way up, spread apart; the hill eases level
    // under each
    const free = dark.map((row, y) =>
      row.map((on, x) => on && !reserved[y][x]),
    );
    const blocks = partitionDark(free, village.limits, rand);
    const shelfHouses: Block[] = [];
    const reach = size / 2 - 0.75;
    for (const block of blocks) {
      if (shelfHouses.length >= Math.max(3, Math.round(size / 7))) {
        break;
      }
      const cx = block.x + block.w / 2 - size / 2;
      const cz = block.y + block.h / 2 - size / 2;
      const d = Math.hypot(cx - summit.x, cz - summit.z) / reach;
      const apart = shelfHouses.every(
        (h) => Math.hypot(h.x - block.x, h.y - block.y) > size / 5,
      );
      if (
        block.w * block.h >= 2 &&
        d > 0.25 &&
        d < 0.75 &&
        apart &&
        rand() < 0.5
      ) {
        shelfHouses.push(block);
      }
    }
    const flats = [
      ...finders.map((f) => rectOf(f.x - 1, f.y - 1, 9, 9, size)),
      ...alignments.map((a) => rectOf(a.x - 2, a.y - 2, 5, 5, size)),
      ...shelfHouses.map((h) => {
        const r = rectOf(h.x, h.y, h.w, h.h, size);
        return {
          x0: r.x0 - 0.3,
          x1: r.x1 + 0.3,
          z0: r.z0 - 0.3,
          z1: r.z1 + 0.3,
        };
      }),
    ];
    // One steep, soft, snowy sugarloaf, about two-thirds of the code's
    // width tall, its summit at the middle under the bell tower, climbing
    // in soft snow terraces
    const hillHeight = size * 0.65;
    const terrain = createTerrain({
      flats,
      materials: {
        ground: kit.snowGround,
        platformSide: kit.snowSide,
        platformTop: kit.snow,
      },
      rand,
      size,
      summit,
      shape: {
        exponent: 2,
        foot: size / 2 - 0.75,
        height: hillHeight,
        ledges: Math.max(8, Math.round(hillHeight / 1.6)),
      },
    });
    group.add(terrain.object);
    const place: Place = { dark, group, kit, rand, size, smoke: [], terrain };

    finders.forEach((f, i) => {
      courtyard(place, f, i, terrain.flatTops[i]);
    });
    alignments.forEach((a, i) => {
      garden(place, a, terrain.flatTops[finders.length + i]);
    });
    const top = summitCell
      ? tower(place, summitCell, crownSpan)
      : new THREE.Vector3(0, terrain.top, 0);

    const shelved = new Set(shelfHouses);
    for (const block of blocks) {
      if (shelved.has(block)) {
        house(place, block);
        continue;
      }
      // A snowy pine wood with fewer, bigger houses in it: single modules
      // and most pairs are groves; houses take three modules or more
      const cells = block.w * block.h;
      const rect = rectOf(block.x, block.y, block.w, block.h, size);
      // A house across a steep fall would stand as a tower: pines instead
      const steep = terrain.maxIn(rect) - terrain.minIn(rect) > 0.35;
      if (cells === 1 || steep || (cells === 2 && rand() < 0.7)) {
        grove(place, block);
      } else {
        house(place, block);
      }
    }
    // The timing lines: a lane of small pines (the light ones stay plain snow)
    for (const cell of timing) {
      if (cell.dark) {
        grove(place, { ...cell, w: 1, h: 1 });
      }
    }
    accents.forEach((a, i) => {
      if (a.dark) {
        grove(
          place,
          { x: a.x, y: a.y, w: 1, h: 1 },
          kit.glintsDark[i % kit.glintsDark.length],
        );
      } else {
        baubleOn(place, a, kit.glintsLight[i % kit.glintsLight.length]);
      }
    });
    group.userData.accentCount = accents.length;

    // The tile and its frame
    const half = tileHalf(size);
    group.add(
      createTile({
        floor: kit.snowTile(half),
        half,
        side: kit.ashlar,
        trim: kit.ribbon,
      }),
    );
    const frame = new THREE.Group();
    const frameId = choice?.frame ?? "wall";
    const context = { frame, kit, rand, size };
    if (frameId === "garland") {
      frameGarland(context);
    } else if (frameId === "moat") {
      frameMoat(context);
    } else {
      frameWall(context);
    }
    group.add(frame);

    if (motion && place.smoke.length > 0) {
      const smoke = createSmoke(place.smoke);
      group.add(smoke.object);
      group.userData.effects = [smoke] satisfies Effect[];
    }

    const framePoints: THREE.Vector3[] = [top];
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      framePoints.push(
        new THREE.Vector3(sx * half, 0.8, sz * half),
        new THREE.Vector3(sx * half, -SLAB, sz * half),
      );
    }
    group.userData.framePoints = framePoints;
    group.userData.radius = half * Math.SQRT2;
    group.userData.faceRadius = half;
    group.userData.heightAt = terrain.heightAt;

    // Options that change no geometry: colour and light, applied in place
    let glow = GLOW[(choice?.light as LightId) ?? "night"] ?? GLOW.night;
    let fade = 1;
    const applyColours = (colour: string) => {
      const palette = PALETTES[colour] ?? PALETTES.mixed;
      kit.slates.forEach((m, i) => {
        m.color.setHex(palette.roofs[i % palette.roofs.length]);
      });
      kit.plasters.forEach((m, i) => {
        m.color.setHex(palette.walls[i % palette.walls.length]);
      });
      kit.caps.forEach((m, i) => {
        m.color.setHex(palette.caps[i % palette.caps.length]);
      });
      for (const m of kit.lights) {
        m.emissive.setHex(palette.window);
      }
      for (const m of kit.lamps) {
        m.emissive.setHex(palette.lamp);
      }
      kit.needles.color.setHex(palette.needles);
      kit.hedge.color.setHex(palette.hedge);
      kit.ribbon.color.setHex(palette.ribbon);
      const glints = GLINTS[colour] ?? GLINTS.mixed;
      kit.glintsDark.forEach((m, i) => {
        m.color.setHex(glints.dark[i % glints.dark.length]);
      });
      kit.glintsLight.forEach((m, i) => {
        m.color.setHex(glints.light[i % glints.light.length]);
      });
    };
    const lamps3d: THREE.PointLight[] = [];
    group.traverse((o) => {
      if (o instanceof THREE.PointLight) {
        lamps3d.push(o);
      }
    });
    const apply = (time: number) => {
      kit.lights.forEach((material, i) => {
        const twinkle =
          0.92 +
          0.06 * Math.sin(time * (1.3 + i * 0.4) + i * 1.7) +
          0.02 * Math.sin(time * 5.1 + i * 2.3);
        material.emissiveIntensity = glow.windows * fade * twinkle;
      });
      kit.lamps.forEach((material, i) => {
        const twinkle =
          0.88 +
          0.08 * Math.sin(time * (1.1 + i * 0.5) + i * 2.1) +
          0.04 * Math.sin(time * 6.3 + i * 1.7);
        material.emissiveIntensity = glow.lamps * fade * twinkle;
      });
      kit.bulbs.forEach((material, i) => {
        const blink = 0.75 + 0.25 * Math.sin(time * (1.6 + i * 0.35) + i * 1.9);
        material.emissiveIntensity =
          (glow.lamps / 6) * blink * (0.55 + 0.45 * fade);
      });
      const breath = 0.92 + 0.08 * Math.sin(time * 0.9);
      kit.bell.emissiveIntensity = (glow.lamps / 4) * fade * breath;
      kit.belfry.emissiveIntensity = (glow.lamps / 3) * fade * breath;
      for (const lamp of lamps3d) {
        lamp.intensity = (glow.lamps / 2) * fade;
      }
    };
    group.userData.applyOptions = (options: {
      colour: string;
      light: LightId;
    }) => {
      applyColours(options.colour);
      glow = GLOW[options.light] ?? GLOW.night;
      apply(0);
    };
    group.userData.applyOptions({
      colour: choice?.colour ?? "mixed",
      light: (choice?.light as LightId) ?? "night",
    });
    const snowColour = new THREE.Color(0xff_ff_ff);
    const needleColour = new THREE.Color(0x1f_2b_25);
    group.userData.onTurn = (t: number) => {
      // The snow under the pines and houses becomes needles (dark) by the
      // time the code can be read (the clips decode from turn ~0.94)
      kit.ground.color.copy(snowColour).lerp(needleColour, smooth(0.3, 0.8, t));
      terrain.setFlatness(smooth(0.5, 0.92, t));
      const left = 1 - smooth(0.3, 0.78, t);
      kit.snowFade.opacity = left;
      kit.snowFade.visible = left > 0.01;
      fade = 1 - 0.55 * smooth(0.35, 0.95, t);
      apply(0);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};

/**
 * Where the summit's tower stands: the 2 × 2 run of dark, unclaimed
 * modules nearest the code's middle.
 */
export function findSummit(
  dark: readonly (readonly boolean[])[],
  reserved: readonly (readonly boolean[])[],
): Cell | null {
  const size = dark.length;
  const ok = (x: number, y: number) => dark[y]?.[x] && !reserved[y]?.[x];
  let best: Cell | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      if (ok(x, y) && ok(x + 1, y) && ok(x, y + 1) && ok(x + 1, y + 1)) {
        const dx = x + 1 - size / 2;
        const dy = y + 1 - size / 2;
        const score = Math.hypot(dx, dy);
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }
  }
  return best;
}
