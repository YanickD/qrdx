import * as THREE from "three";
import { createSmoke, type Effect } from "../effects";
import { QUIET_ZONE } from "../matrix";
import { type Block, partitionDark } from "../partition";
import {
  alignmentCentres,
  type Cell,
  finderOrigins,
  timingCells,
} from "../qr-layout";
import { createRandom } from "../random";
import { footprint, isDark, worldUVs } from "./parts";
import type { SceneDefinition } from "./types";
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
  /**
   * What melts into the snow as the scene faces you (village.ts onTurn):
   * every lamp, and everything on the meadow past the quiet zone
   */
  melt: THREE.Group;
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
function footing(place: Place, rect: Rect, bottom: number, top: number) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const h = top - bottom;
  const geometry = new THREE.BoxGeometry(w, h, d);
  worldUVs(geometry, { w, h, d }, { u: 0.5, v: 0.5 });
  const mesh = new THREE.Mesh(geometry, place.kit.footing);
  mesh.position.set((rect.x0 + rect.x1) / 2, bottom + h / 2, (rect.z0 + rect.z1) / 2);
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
          box(0.22, height, 0.025, kit.doors[Math.floor(rand() * kit.doors.length)], 0, height / 2, 0.012),
          box(0.26, 0.03, 0.04, kit.trim, 0, height + 0.015, 0.02),
          box(0.05, 0.05, 0.03, kit.lights[Math.floor(rand() * 4)], 0, height + 0.08, 0.02),
        );
        bay.position.set(along, floorY, out);
      } else {
        const lit = rand() < 0.55;
        const y =
          rows === 2 ? wall * (row === 0 ? 0.3 : 0.74) : wall * 0.56;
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
  footing(place, rect, base - 0.05, floor);
  const cells = block.w * block.h;
  const storeys = cells >= 2 && rand() < 0.3 ? 2 : 1;
  const wall =
    storeys === 2 ? 1.02 + rand() * 0.18 : (cells === 1 ? 0.46 : 0.55) + rand() * 0.22;
  const plaster = kit.plasters[Math.floor(rand() * kit.plasters.length)];
  const slate = kit.slates[Math.floor(rand() * kit.slates.length)];
  const home = new THREE.Group();
  home.position.set(cx, 0, cz);
  const bodyW = w - INSET * 2;
  const bodyD = d - INSET * 2;
  home.add(cast(bevelBox(bodyW, wall, bodyD, plaster, 0, floor + wall / 2, 0)));
  if (storeys === 2) {
    home.add(box(bodyW + 0.012, 0.035, bodyD + 0.012, kit.timber, 0, floor + wall * 0.52, 0));
  }

  // The roof: a gable along the longer side, or hipped
  const along = w >= d;
  const length = (along ? w : d) - EAVE * 2;
  const span = (along ? d : w) - EAVE * 2;
  const square = w === d;
  const hipped = square || rand() < 0.25;
  const rise = Math.min(0.98, span * (0.46 + rand() * 0.22));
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
        new THREE.Vector3(cx + cxLocal, floor + wall + height + 0.12, cz + czLocal),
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
    const door = !doorDone && !outside && rand() < 0.55;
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
  }
  place.group.add(home);
}

/**
 * A small pine on one dark module, on a mat of needles (dark from above).
 * Where the module straddles two terraces a pine would stand on a stone
 * column, so a cottage takes its place.
 */
function pineOn(place: Place, cell: Cell) {
  const { kit, rand, size, terrain } = place;
  const rect = rectOf(cell.x, cell.y, 1, 1, size);
  const base = terrain.minIn(rect);
  if (terrain.maxIn(rect) - base > 0.01) {
    house(place, { x: cell.x, y: cell.y, w: 1, h: 1 });
    return;
  }
  const top = terrain.maxIn(rect) + 0.05;
  footing(place, rect, base - 0.05, top);
  const tree = pine(kit, 0.47, 1.05 + rand() * 0.35, rand, kit.snowFade);
  tree.position.set(cell.x + 0.5 - size / 2, top, cell.y + 0.5 - size / 2);
  place.group.add(cast(tree));
}

function lanternOn(place: Place, x: number, z: number) {
  const { kit, rand, terrain } = place;
  const lamp = lantern(kit, kit.lamps[Math.floor(rand() * kit.lamps.length)], 0.42);
  lamp.position.set(x, terrain.heightAt(x, z), z);
  place.melt.add(lamp);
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
  const gateSide = Math.abs(cx) > Math.abs(cz) ? (cx > 0 ? 3 : 1) : cz > 0 ? 2 : 0;
  for (let s = 0; s < 4; s++) {
    const range = new THREE.Group();
    range.rotation.y = (s * Math.PI) / 2;
    const long = s % 2 === 0 ? outer * 2 : inner * 2;
    // Side s runs along local x at local z = mid (side 0: +z)
    if (s === gateSide) {
      const gap = 0.56;
      const piece = (long - gap) / 2;
      range.add(
        cast(bevelBox(piece, wall, thick, plaster, -(gap + piece) / 2, wall / 2, mid)),
        cast(bevelBox(piece, wall, thick, plaster, (gap + piece) / 2, wall / 2, mid)),
        cast(box(gap + 0.02, wall - 0.42, thick, plaster, 0, 0.42 + (wall - 0.42) / 2, mid)),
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
    ringRoof(
      3 + (0.5 - EAVE) * share,
      3 - (0.5 - EAVE) * share,
      0.5 * share,
    ),
    kit.snowFade,
  );
  snow.position.y = wall + 0.5 * (1 - share) + 0.014;
  farm.add(snow);

  // The keep in the middle (3 × 3)
  const keepRect = rectOf(origin.x + 2, origin.y + 2, 3, 3, size);
  footing(place, keepRect, top - 0.02, floor);
  const keepWall = variant === 2 ? 1.35 : 0.95 + rand() * 0.2;
  const keepPlaster = kit.plasters[(variant + 3) % kit.plasters.length];
  farm.add(cast(bevelBox(3 - INSET * 2 - 0.04, keepWall, 3 - INSET * 2 - 0.04, keepPlaster, 0, keepWall / 2, 0, 0.05)));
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
    place.group.add(cast(bevelBox(w, height, d, kit.hedge, x, top + height / 2, z, 0.08)));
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
function tower(place: Place, cell: Cell): THREE.Vector3 {
  const { kit, size, terrain } = place;
  const rect = rectOf(cell.x, cell.y, 2, 2, size);
  const base = terrain.minIn(rect);
  const floor = terrain.maxIn(rect) + 0.12;
  footing(place, rect, base - 0.05, floor);
  const group = new THREE.Group();
  group.position.set((rect.x0 + rect.x1) / 2, floor, (rect.z0 + rect.z1) / 2);
  const shaft = 1.6;
  const height = 2.5;
  group.add(cast(bevelBox(shaft, height, shaft, kit.plasters[1], 0, height / 2, 0, 0.04)));
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    group.add(cast(box(0.14, height, 0.14, kit.stone, (sx * shaft) / 2, height / 2, (sz * shaft) / 2)));
  }
  for (let s = 0; s < 4; s++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (s * Math.PI) / 2;
    for (const y of [0.75, 1.65]) {
      pivot.add(box(0.12, 0.26, 0.03, kit.lights[s % 4], 0, y, shaft / 2 + 0.01));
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
    const side = new THREE.Mesh(archPanel(1.7, belfry, 0.14, 2), kit.plasters[1]);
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
  return new THREE.Vector3(group.position.x, floor + tip + 0.35, group.position.z);
}

/**
 * Stone stairs up the terrace walls in the quiet zone (snow on every
 * tread, so from above they are white like the rest of it), with a lamp at
 * the top of each flight.
 */
function stairs(place: Place, flats: Rect[]) {
  const { kit, rand, size, terrain } = place;
  const inner = size / 2 + 0.7;
  const outer = size / 2 + QUIET_ZONE - 0.6;
  const inQuiet = (x: number, z: number) => {
    const m = Math.max(Math.abs(x), Math.abs(z));
    return m > inner && m < outer;
  };
  const clearOfFlats = (x: number, z: number) =>
    flats.every(
      (r) => x < r.x0 - 0.6 || x > r.x1 + 0.6 || z < r.z0 - 0.6 || z > r.z1 + 0.6,
    );
  const flights = 7;
  const used: number[] = [];
  for (let n = 0; n < flights * 6 && used.length < flights; n++) {
    const angle = rand() * Math.PI * 2;
    if (used.some((a) => Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle))) < 0.5)) {
      continue;
    }
    let placed = false;
    for (let k = 1; k <= terrain.levels; k++) {
      const r = terrain.radiusAt(k, angle);
      const ux = Math.cos(angle);
      const uz = Math.sin(angle);
      const wx = terrain.summit.x + ux * r;
      const wz = terrain.summit.z + uz * r;
      const steps = 4;
      const depth = 0.26;
      const run = steps * depth;
      // The flight's four corners must all be in the quiet zone
      const corners = [
        [0, -0.45],
        [0, 0.45],
        [run, -0.45],
        [run, 0.45],
      ].map(([a, b]) => [wx + ux * a - uz * b, wz + uz * a + ux * b]);
      if (!corners.every(([x, z]) => inQuiet(x, z) && clearOfFlats(x, z))) {
        continue;
      }
      const lower = (k - 1) * terrain.step;
      const rise = terrain.step / steps;
      const flight = new THREE.Group();
      flight.position.set(wx, lower, wz);
      flight.rotation.y = -angle;
      for (let i = 0; i < steps; i++) {
        const h = rise * (steps - i);
        const geometry = new THREE.BoxGeometry(depth, h, 0.9);
        worldUVs(geometry, { w: depth, h, d: 0.9 }, { u: 0.5, v: 0.5 });
        const tread = new THREE.Mesh(geometry, [
          kit.stone,
          kit.stone,
          kit.snow,
          kit.stone,
          kit.stone,
          kit.stone,
        ]);
        tread.position.set(depth * (i + 0.5), h / 2, 0);
        flight.add(cast(tread));
      }
      place.group.add(flight);
      // A lamp at the top, beside the flight
      const side = rand() < 0.5 ? -0.62 : 0.62;
      lanternOn(place, wx - ux * 0.35 - uz * side, wz - uz * 0.35 + ux * side);
      placed = true;
    }
    if (placed) {
      used.push(angle);
    }
  }
}

/**
 * A little life on the front of the meadow, past the quiet zone (it melts
 * away with the forest as the scene faces you): a fence along the edge, a
 * sledge track with its sledge, a woodpile. Returns points the forest keeps
 * clear of.
 */
function meadowLife(
  place: Place,
  half: number,
  rand: () => number,
): { r: number; x: number; z: number }[] {
  const { kit, terrain } = place;
  const keepOut: { r: number; x: number; z: number }[] = [];
  const edge = terrain.radius;
  const deg = Math.PI / 180;
  const at = (angle: number, r: number) => ({
    x: Math.cos(angle * deg) * r,
    z: Math.sin(angle * deg) * r,
  });
  const clearOfCode = (x: number, z: number) =>
    Math.max(Math.abs(x), Math.abs(z)) > half + 1;

  // A split-rail fence along the meadow's front edge
  const wood = kit.timber;
  const fenceR = edge - 1.05;
  const from = 68;
  const to = 118;
  const posts: { x: number; z: number }[] = [];
  for (let a = from; a <= to; a += (0.8 / fenceR) / deg) {
    const p = at(a, fenceR);
    if (clearOfCode(p.x, p.z)) {
      posts.push(p);
    }
  }
  posts.forEach((p, i) => {
    const post = bevelBox(0.07, 0.56, 0.07, wood, p.x, 0.28, p.z, 0.015);
    post.rotation.y = rand() * 0.2;
    place.melt.add(cast(post));
    place.melt.add(box(0.1, 0.04, 0.1, kit.snow, p.x, 0.58, p.z));
    keepOut.push({ ...p, r: 0.5 });
    const next = posts[i + 1];
    if (!next) {
      return;
    }
    const length = Math.hypot(next.x - p.x, next.z - p.z);
    const angle = Math.atan2(next.z - p.z, next.x - p.x);
    for (const [y, snowy] of [
      [0.22, false],
      [0.44, true],
    ] as const) {
      const rail = box(length, 0.04, 0.035, wood, (p.x + next.x) / 2, y, (p.z + next.z) / 2);
      rail.rotation.y = -angle;
      place.melt.add(cast(rail));
      if (snowy) {
        const cap = box(length, 0.025, 0.05, kit.snow, (p.x + next.x) / 2, y + 0.03, (p.z + next.z) / 2);
        cap.rotation.y = -angle;
        place.melt.add(cap);
      }
    }
  });

  // A sledge track from the edge towards the hill, and the sledge at its end
  const trodden = new THREE.MeshStandardMaterial({
    color: 0xdd_e3_ec,
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const track: { x: number; z: number }[] = [];
  for (let i = 0; i <= 40; i++) {
    const s = i / 40;
    const angle = 27 + 10 * s + 3 * Math.sin(s * Math.PI * 1.5);
    const r = edge - 0.7 - s * (edge - half - 3.4);
    const p = at(angle, r);
    if (!clearOfCode(p.x, p.z)) {
      break;
    }
    track.push(p);
  }
  for (const offset of [-0.17, 0.17]) {
    const positions: number[] = [];
    for (let i = 0; i < track.length - 1; i++) {
      const a = track[i];
      const b = track[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const w = 0.04;
      const ax = a.x + nx * offset;
      const az = a.z + nz * offset;
      const bx = b.x + nx * offset;
      const bz = b.z + nz * offset;
      positions.push(
        ax - nx * w, 0.006, az - nz * w,
        ax + nx * w, 0.006, az + nz * w,
        bx + nx * w, 0.006, bz + nz * w,
        ax - nx * w, 0.006, az - nz * w,
        bx + nx * w, 0.006, bz + nz * w,
        bx - nx * w, 0.006, bz - nz * w,
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    const ribbon = new THREE.Mesh(geometry, trodden);
    ribbon.receiveShadow = true;
    place.melt.add(ribbon);
  }
  for (const p of track) {
    keepOut.push({ ...p, r: 0.6 });
  }
  const end = track.at(-1);
  const before = track.at(-4);
  if (end && before) {
    const sledge = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: 0x8c_2f_27, roughness: 0.7 });
    for (const side of [-0.15, 0.15]) {
      sledge.add(cast(box(0.72, 0.04, 0.035, kit.iron, 0, 0.03, side)));
      const curl = box(0.14, 0.035, 0.035, kit.iron, 0.4, 0.08, side);
      curl.rotation.z = 0.9;
      sledge.add(cast(curl));
      sledge.add(cast(box(0.035, 0.1, 0.035, red, -0.22, 0.09, side)));
      sledge.add(cast(box(0.035, 0.1, 0.035, red, 0.2, 0.09, side)));
    }
    for (const x of [-0.24, -0.08, 0.08, 0.24]) {
      sledge.add(cast(box(0.1, 0.025, 0.4, red, x, 0.15, 0)));
    }
    sledge.add(box(0.5, 0.02, 0.36, kit.snow, 0, 0.17, 0));
    sledge.position.set(end.x, 0, end.z);
    sledge.rotation.y = -Math.atan2(before.z - end.z, before.x - end.x);
    place.melt.add(sledge);
  }

  // A woodpile under a little snow, by the fence's far end
  const pile = at(to + 6, edge - 2.6);
  if (clearOfCode(pile.x, pile.z)) {
    const bark = kit.trunk;
    const grain = new THREE.MeshStandardMaterial({ color: 0xc8_a2_78, roughness: 0.9 });
    const logs = new THREE.Group();
    const rows = [4, 3, 2];
    rows.forEach((count, row) => {
      for (let i = 0; i < count; i++) {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.075, 0.7, 10),
          [bark, grain, grain],
        );
        log.rotation.x = Math.PI / 2;
        log.position.set((i - (count - 1) / 2) * 0.16, 0.075 + row * 0.135, 0);
        logs.add(cast(log));
      }
    });
    logs.add(box(0.36, 0.05, 0.72, kit.snow, 0, 0.42, 0));
    logs.position.set(pile.x, 0, pile.z);
    logs.rotation.y = -((to + 6) * deg) + rand() * 0.3;
    place.melt.add(logs);
    keepOut.push({ ...pile, r: 1.1 });
  }
  return keepOut;
}

/** Pines, rocks and a frozen pond on the meadow, past the quiet zone. */
function meadow(
  place: Place,
  half: number,
  extraRand: () => number,
  keepOut: readonly { r: number; x: number; z: number }[] = [],
) {
  const { kit, terrain } = place;
  const rand = extraRand;
  const limit = terrain.radius - 1.1;
  const trees: { r: number; x: number; z: number }[] = [];
  const outside = (x: number, z: number, margin: number) =>
    Math.abs(x) > half + margin || Math.abs(z) > half + margin;
  // A frozen pond in the widest part of the meadow
  const pondAngle = Math.PI * (0.25 + rand() * 0.1);
  const pondR = (half + limit) / 2 + 0.6;
  const pond = {
    x: Math.cos(pondAngle) * pondR,
    z: Math.sin(pondAngle) * pondR,
    r: Math.min(2.6, (limit - half) / 2),
  };
  // A ring of snowy forest round the hill, thicker towards the edge
  for (let i = 0; i < 2600 && trees.length < 150; i++) {
    const angle = rand() * Math.PI * 2;
    const r = half + 1.2 + (limit - half - 1.2) * Math.sqrt(rand());
    const x = Math.cos(angle) * r * 1.08;
    const z = Math.sin(angle) * r * 1.08;
    const tr = 0.45 + rand() * 0.6;
    if (Math.hypot(x, z) > limit - tr * 0.6 || !outside(x, z, 1.4 + tr)) {
      continue;
    }
    if (Math.hypot(x - pond.x, z - pond.z) < pond.r * 1.35 + tr + 0.5) {
      continue;
    }
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < (t.r + tr) * 0.92)) {
      continue;
    }
    if (keepOut.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + tr)) {
      continue;
    }
    trees.push({ x, z, r: tr });
    const tree = pine(kit, tr, tr * (2.3 + rand() * 0.9), rand, kit.snow);
    tree.position.set(x, terrain.heightAt(x, z), z);
    place.melt.add(cast(tree));
  }
  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2;
    const r = half + 1 + rand() * (limit - half);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (Math.hypot(x, z) > limit || !outside(x, z, 0.9)) {
      continue;
    }
    if (
      trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.5) ||
      keepOut.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 0.3) ||
      Math.hypot((x - pond.x) / 1.35, z - pond.z) < pond.r + 0.5
    ) {
      continue;
    }
    const size = 0.18 + rand() * 0.32;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), kit.rock);
    rock.scale.set(1.2, 0.7, 1);
    rock.rotation.set(rand(), rand() * 3, rand());
    const y = terrain.heightAt(x, z);
    rock.position.set(x, y + size * 0.25, z);
    place.melt.add(cast(rock));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(size * 0.85, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), kit.snow);
    cap.scale.set(1.15, 0.45, 1);
    cap.position.set(x, y + size * 0.55, z);
    place.melt.add(cap);
  }
  const ice = new THREE.Mesh(
    new THREE.CircleGeometry(pond.r, 48),
    new THREE.MeshStandardMaterial({
      color: 0xd6_e3_ee,
      roughness: 0.12,
      metalness: 0.1,
    }),
  );
  ice.rotation.x = -Math.PI / 2;
  ice.scale.set(1.35, 1, 1);
  ice.position.set(pond.x, 0.012, pond.z);
  ice.receiveShadow = true;
  place.melt.add(ice);
  const bank = new THREE.Mesh(new THREE.TorusGeometry(pond.r, 0.09, 6, 48), kit.snow);
  bank.rotation.x = Math.PI / 2;
  bank.scale.set(1.35, 1, 0.6);
  bank.position.set(pond.x, 0.01, pond.z);
  place.melt.add(bank);
}

/**
 * Hill village: a small snowy hill with a village climbing it in terraces,
 * a bell tower on top. From straight above, the slate roofs, dark footings,
 * pines and hedges are the code's dark modules, and the snow on the
 * terraces and yards is the light ones. The finder eyes are walled
 * farmsteads round snowy yards, the alignment pattern is a hedged garden
 * with a well, and the timing lines are lanes of small pines and lamps.
 */
export const village: SceneDefinition = {
  id: "village",
  limits: { maxW: 3, maxH: 2 },
  angled: { yaw: 40, pitch: 27, fov: 20, zoom: 1, targetY: 0 },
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
    snowfall: 520,
  },
  build({ dark, rand, size, motion = false }) {
    const kit = createVillageKit(createRandom(5));
    const group = new THREE.Group();
    const half = size / 2 + QUIET_ZONE;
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
    const summitCell = findSummit(dark, reserved);
    if (summitCell) {
      reserve(summitCell.x, summitCell.y, 2, 2);
    }
    const summit = summitCell
      ? { x: summitCell.x + 1 - size / 2, z: summitCell.y + 1 - size / 2 }
      : { x: 0, z: 0 };
    // The courtyards and gardens stand on flat squares of their own
    const flats = [
      ...finders.map((f) => rectOf(f.x - 1, f.y - 1, 9, 9, size)),
      ...alignments.map((a) => rectOf(a.x - 2, a.y - 2, 5, 5, size)),
    ];
    const terrain = createTerrain({ flats, half, kit, rand, size, summit });
    group.add(terrain.object);
    const melt = new THREE.Group();
    melt.userData.layer = "melt";
    group.add(melt);
    const place: Place = {
      dark,
      group,
      kit,
      melt,
      rand,
      size,
      smoke: [],
      terrain,
    };

    finders.forEach((f, i) => courtyard(place, f, i, terrain.flatTops[i]));
    alignments.forEach((a, i) =>
      garden(place, a, terrain.flatTops[finders.length + i]),
    );
    const top = summitCell ? tower(place, summitCell) : new THREE.Vector3(0, terrain.top, 0);

    // Everything else that's dark: houses, cottages and a few pines
    const free = dark.map((row, y) => row.map((on, x) => on && !reserved[y][x]));
    const blocks = partitionDark(free, village.limits, rand);
    for (const block of blocks) {
      if (block.w * block.h === 1 && rand() < 0.42) {
        pineOn(place, block);
      } else {
        house(place, block);
      }
    }
    // The timing lines: a lane of pines and lamps
    for (const cell of timing) {
      if (cell.dark) {
        pineOn(place, cell);
      } else {
        lanternOn(place, cell.x + 0.5 - size / 2, cell.y + 0.5 - size / 2);
      }
    }
    // Lamps here and there on the lanes (light modules)
    const lamps: { x: number; z: number }[] = [];
    for (let y = -2; y < size + 2; y++) {
      for (let x = -2; x < size + 2; x++) {
        if (isDark(dark, x, y) || reserved[y]?.[x]) {
          continue;
        }
        const nearDark =
          isDark(dark, x + 1, y) ||
          isDark(dark, x - 1, y) ||
          isDark(dark, x, y + 1) ||
          isDark(dark, x, y - 1);
        if (!nearDark || rand() > 0.07) {
          continue;
        }
        const wx = x + 0.5 - size / 2;
        const wz = y + 0.5 - size / 2;
        if (lamps.some((l) => Math.hypot(l.x - wx, l.z - wz) < 3.2)) {
          continue;
        }
        lamps.push({ x: wx, z: wz });
        lanternOn(place, wx, wz);
      }
    }
    stairs(place, flats);
    const life = meadowLife(place, half, createRandom(43));
    meadow(place, half, createRandom(41), life);

    if (motion && place.smoke.length > 0) {
      const smoke = createSmoke(place.smoke);
      group.add(smoke.object);
      group.userData.effects = [smoke] satisfies Effect[];
    }

    // What the camera must keep in view at an angle: the base and the spire
    const framePoints: THREE.Vector3[] = [top];
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const r = terrain.radius + 0.55;
      framePoints.push(
        new THREE.Vector3(Math.cos(angle) * r, 0.3, Math.sin(angle) * r),
        new THREE.Vector3(Math.cos(angle) * r, -2, Math.sin(angle) * r),
      );
    }
    group.userData.framePoints = framePoints;
    group.userData.radius = terrain.radius + 0.55;
    group.userData.heightAt = terrain.heightAt;

    // Lights twinkle a little; roof snow melts and the glow dims as the
    // scene faces you
    const lights = kit.lights;
    const phases = lights.map((_, i) => i * 1.7);
    let glow = 1;
    const lamps3d: THREE.PointLight[] = [];
    group.traverse((o) => {
      if (o instanceof THREE.PointLight) {
        lamps3d.push(o);
      }
    });
    const bellGlow = kit.bell;
    const apply = (time: number) => {
      lights.forEach((material, i) => {
        const twinkle =
          0.92 + 0.06 * Math.sin(time * (1.3 + i * 0.4) + phases[i]) +
          0.02 * Math.sin(time * 5.1 + i * 2.3);
        material.emissiveIntensity = 3.4 * glow * twinkle;
      });
      kit.lamps.forEach((material, i) => {
        const twinkle =
          0.88 + 0.08 * Math.sin(time * (1.1 + i * 0.5) + i * 2.1) +
          0.04 * Math.sin(time * 6.3 + i * 1.7);
        material.emissiveIntensity = 9 * glow * twinkle;
      });
      const breath = 0.92 + 0.08 * Math.sin(time * 0.9);
      bellGlow.emissiveIntensity = 3 * glow * breath;
      kit.belfry.emissiveIntensity = 3.4 * glow * breath;
      for (const lamp of lamps3d) {
        lamp.intensity = (lamp.userData.glow as number) * glow;
      }
    };
    const plinthScale = terrain.radius / (terrain.radius + 0.56) - 0.002;
    group.userData.onTurn = (
      t: number,
      layers?: Record<string, THREE.Object3D>,
    ) => {
      const left = 1 - smooth(0.3, 0.78, t);
      kit.snowFade.opacity = left;
      kit.snowFade.visible = left > 0.01;
      glow = 1 - 0.7 * smooth(0.35, 0.95, t);
      apply(0);
      // Lamps, forest, rocks, pond and the meadow's things sink into the
      // snow, so the faced code has a clean white margin
      const sink = smooth(0.25, 0.85, t);
      const drawn = layers?.melt ?? melt;
      drawn.position.y = -4 * sink;
      drawn.visible = sink < 0.999;
      // Every dark top settles into one deep slate
      const settle = smooth(0.4, 0.95, t);
      for (const top of kit.darkTops) {
        top.material.color.copy(top.angled).lerp(top.faced, settle);
      }
      // The plinth tucks in under the meadow and its shadow fades
      const tuck = 1 + (plinthScale - 1) * smooth(0.3, 0.9, t);
      terrain.plinth.scale.set(tuck, 1, tuck);
      terrain.line.scale.set(tuck, 1, tuck);
      (terrain.shadow.material as THREE.MeshBasicMaterial).opacity =
        1 - smooth(0.3, 0.9, t);
    };
    group.userData.onFrame = (time: number) => apply(time);
    return group;
  },
};

/**
 * Where the bell tower stands: the 2 × 2 run of dark, unclaimed modules
 * nearest the code's middle (a little above it reads best at an angle).
 */
function findSummit(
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
        const dy = y + 1 - size / 2 + size * 0.05;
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
