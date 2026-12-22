import * as THREE from "three";
import { ISLAND_VIEW } from "../island-sky";
import type { Geo, Kit } from "./island-kit";

/**
 * Where an island stands when it isn't in the sky (`setting` in the
 * island's theme and its definition): the ground round it, built with the
 * island's own paints so a colour, a light or a backdrop changes it in
 * place. Everything here stands outside the code and its quiet zone, so it
 * is free: any height, any colour, anything that moves. The stage draws
 * the setting's sky, haze and light (island-sky.ts, `ISLAND_SETTINGS`).
 *
 * - `counterSetting`: the island is a dish on a round wooden board on a
 *   real-size counter, a tiled wall behind with a window and shelves. The
 *   scene adds its own real-size things (a pizza's oven, its tomatoes) in
 *   the frame it returns.
 * - `townSetting`: the island is a square on the ground of a town that
 *   goes on in every direction, houses on the hill round it, strings of
 *   lights, lanterns rising. The scene gives the town's houses their look.
 */

const DEG = Math.PI / 180;

/** A frame turned to face the angled camera: x across the view (right), z towards the camera, y up. */
export interface ViewFrame {
  /** Lit glass, flames: unlit, glowing by its paints */
  glow: Geo;
  holder: THREE.Group;
  solid: Geo;
}

/** Turns an object to the angled view (its x across the view, its z towards the camera). */
export function turnToView<T extends THREE.Object3D>(object: T): T {
  object.rotation.y = ISLAND_VIEW.yaw[0] * DEG;
  return object;
}

/** A frame turned to the angled view, with its own merged meshes. */
export function viewFrame(k: Kit): ViewFrame {
  const holder = turnToView(new THREE.Group());
  holder.userData.offCode = true;
  k.add(holder);
  const solid = k.geoOf({ holder, untracked: true });
  const glow = k.geoOf({
    holder,
    untracked: true,
    material: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  return { holder, solid, glow };
}

// ------------------------------------------------------------------ real-size shapes

type V3 = readonly [number, number, number];

/** A face's normal from its first three corners (unit length). */
function normalOf(a: V3, b: V3, c: V3): [number, number, number] {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const wx = c[0] - a[0];
  const wy = c[1] - a[1];
  const wz = c[2] - a[2];
  const nx = uy * wz - uz * wy;
  const ny = uz * wx - ux * wz;
  const nz = ux * wy - uy * wx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * A quad facing `toward` (its outside), its corners in either order: the
 * winding and the flat normal follow, so the face is never culled.
 */
export function quadToward(
  geo: Geo,
  corners: readonly [V3, V3, V3, V3],
  toward: V3,
  ids: readonly [number, number, number, number],
) {
  const n = normalOf(corners[0], corners[1], corners[2]);
  if (n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] >= 0) {
    geo.quad(corners, n, ids);
    return;
  }
  geo.quad(
    [corners[3], corners[2], corners[1], corners[0]],
    [-n[0], -n[1], -n[2]],
    [ids[3], ids[2], ids[1], ids[0]],
  );
}

/** A triangle facing `toward`, its corners in either order. */
export function triToward(
  geo: Geo,
  a: V3,
  b: V3,
  c: V3,
  toward: V3,
  ids: readonly [number, number, number],
) {
  const n = normalOf(a, b, c);
  if (n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] >= 0) {
    geo.tri(a, b, c, ids);
  } else {
    geo.tri(c, b, a, [ids[2], ids[1], ids[0]]);
  }
}

/** A ball of `tiers` stacked prisms (`segments` round), its middle at y. */
export function ball(
  geo: Geo,
  x: number,
  y: number,
  z: number,
  r: number,
  paint: { low?: number; side: number; top: number },
  { segments = 14, squash = 1, tiers = 8 } = {},
) {
  for (let i = 0; i < tiers; i++) {
    const a = -1 + (2 * i) / tiers;
    const b = -1 + (2 * (i + 1)) / tiers;
    const m = (a + b) / 2;
    const rr = r * Math.sqrt(Math.max(0.04, 1 - m * m));
    geo.prism(
      x,
      z,
      y + a * r * squash,
      y + b * r * squash,
      rr,
      segments,
      paint.top,
      i < tiers / 2 ? (paint.low ?? paint.side) : paint.side,
    );
  }
}

/** A round prism lying along x, from x0 to x1, its axis at (y, z). */
export function rod(
  geo: Geo,
  x0: number,
  x1: number,
  y: number,
  z: number,
  r: number,
  side: number,
  end: number,
  segments = 10,
) {
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0 = [y + Math.sin(a0) * r, z + Math.cos(a0) * r] as const;
    const p1 = [y + Math.sin(a1) * r, z + Math.cos(a1) * r] as const;
    const mid = (a0 + a1) / 2;
    geo.quad(
      [
        [x0, p0[0], p0[1]],
        [x1, p0[0], p0[1]],
        [x1, p1[0], p1[1]],
        [x0, p1[0], p1[1]],
      ],
      [0, Math.sin(mid), Math.cos(mid)],
      [side, side, side, side],
    );
    geo.tri(
      [x1, p1[0], p1[1]],
      [x1, p0[0], p0[1]],
      [x1, y, z],
      [end, end, end],
    );
    geo.tri(
      [x0, p0[0], p0[1]],
      [x0, p1[0], p1[1]],
      [x0, y, z],
      [end, end, end],
    );
  }
}

/** A stack of prisms: [radius, height] from the foot up, centred on (x, z). */
export function turned(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  profile: readonly (readonly [number, number])[],
  top: number,
  side: number,
  segments = 14,
) {
  let at = y;
  for (const [r, h] of profile) {
    geo.prism(x, z, at, at + h, r, segments, top, side);
    at += h;
  }
  return at;
}

// ------------------------------------------------------------------ the counter

export interface Counter {
  /** The board's top (the island's foot) and the counter's top, in y */
  board: number;
  counter: number;
  /** The frame turned to the view, for the scene's own things */
  frame: ViewFrame;
  /** The board's radius */
  rb: number;
  /** Real-size units: 1 for a short link's island, growing with it */
  u: number;
  /** How far behind the island the wall stands, in the frame's z */
  wall: number;
}

/**
 * A round wooden board under the island, on a counter of long planks with
 * their grain and a dusting of flour, a wall of tiles behind with a window
 * and two shelves. Palette keys: `woodBoard`, `woodBoardSide`,
 * `woodBoardGrain`, `worktop` (a list), `worktopSide`, `worktopGrain`,
 * `flour` (a list), `tile` (a list), `grout`, `shelf`, `shelfSide`,
 * `shelfJar`, `shelfJarIn` (a list), `plate`, `windowFrame`, `windowPane`.
 * Backdrops pick the wall, the worktop and the board (the theme's
 * `backdrops`), so the pizza stands out from both.
 */
export function counterSetting(
  k: Kit,
  { radius }: { radius: number },
): Counter {
  const { p, rand, R } = k;
  const u = radius / 23;
  const frame = viewFrame(k);
  const { solid, glow } = frame;
  // The island's foot sits on the board, the board on the counter
  const board = -k.foot;
  const counter = board - 2 * u;
  // The board: a round of wood a little wider than the island, its handle to the right
  const rb = radius + 1.8 * u;
  k.solid.prism(
    0,
    0,
    counter,
    board - 0.4 * u,
    rb,
    64,
    p("woodBoard"),
    p("woodBoardSide"),
  );
  // Its edge rounded over, a little paler
  k.solid.prism(
    0,
    0,
    board - 0.4 * u,
    board,
    rb - 0.35 * u,
    64,
    p("woodBoard"),
    k.pmix(p("woodBoardSide"), p("woodBoard"), 0.5),
  );
  solid.box(
    rb - 2 * u,
    counter,
    -3.2 * u,
    rb + 14 * u,
    board - 0.3 * u,
    3.2 * u,
    {
      top: p("woodBoard"),
      side: p("woodBoardSide"),
    },
  );
  solid.prism(
    rb + 10 * u,
    0,
    board - 0.3 * u,
    board - 0.25 * u,
    1.4 * u,
    12,
    p("worktop", { pick: 0 }),
    p("worktop", { pick: 0 }),
  );
  // The counter: long planks across the view, from the wall to past the camera, their grain
  const wall = 95 * u;
  const front = 150 * u;
  const half = 280 * u;
  const plank = 17 * u;
  let i = 0;
  for (let z = -wall; z < front; z += plank, i++) {
    const top = p("worktop", { pick: i % 3, jit: 0.02 });
    const z1 = Math.min(front, z + plank - 0.25 * u);
    solid.box(-half, counter - 8 * u, z, half, counter, z1, {
      top,
      side: p("worktopSide"),
    });
    // Grain: long, slightly wavering lines along the plank
    if (z > -wall + plank && z < 40 * u) {
      for (let g = 0; g < 5; g++) {
        const gz = z + R(1.5, plank / u - 1.5) * u;
        const grain = p("worktopGrain", { jit: 0.02 });
        let x = -120 * u + R(0, 20) * u;
        while (x < 120 * u) {
          const len = R(10, 26) * u;
          const w = R(0.12, 0.3) * u;
          const dz = R(-0.5, 0.5) * u;
          solid.quad(
            [
              [x, counter + 0.02 * u, gz + dz - w],
              [x, counter + 0.02 * u, gz + dz + w],
              [x + len, counter + 0.02 * u, gz + dz * 0.4 + w],
              [x + len, counter + 0.02 * u, gz + dz * 0.4 - w],
            ],
            [0, 1, 0],
            [grain, grain, grain, grain],
          );
          x += len + R(2, 10) * u;
        }
      }
    }
  }
  // Flour dusted on the counter: drifts of fine specks round the board
  const drifts = Array.from({ length: 9 }, () => {
    const a = rand() * Math.PI * 2;
    const d = rb + R(1, 22) * u;
    return [Math.cos(a) * d, Math.sin(a) * d, R(5, 12) * u] as const;
  });
  for (let n = 0; n < 1300; n++) {
    const [cx, cz, spread] = drifts[n % drifts.length] as readonly [
      number,
      number,
      number,
    ];
    const a = rand() * Math.PI * 2;
    const d = rand() ** 1.6 * spread;
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (Math.hypot(x, z) < rb + 0.3 * u) continue;
    const s = R(0.12, 0.45) * u;
    k.solid.box(
      x - s / 2,
      counter,
      z - s / 2,
      x + s / 2,
      counter + 0.03 * u,
      z + s / 2,
      {
        top: p("flour", { jit: 0.03 }),
      },
    );
  }
  // The wall: tiles in a running bond, grout behind
  const top = counter + 190 * u;
  solid.quad(
    [
      [-half, counter, -wall - 0.3 * u],
      [half, counter, -wall - 0.3 * u],
      [half, top, -wall - 0.3 * u],
      [-half, top, -wall - 0.3 * u],
    ],
    [0, 0, 1],
    [p("grout"), p("grout"), p("grout"), p("grout")],
  );
  // A window in the wall to the right: its light is the room's soft daylight
  const wx0 = 26 * u;
  const wx1 = 58 * u;
  const wy0 = counter + 12 * u;
  const wy1 = counter + 40 * u;
  const inWindow = (x0: number, x1: number, y0: number, y1: number) =>
    x1 > wx0 - 1.5 * u &&
    x0 < wx1 + 1.5 * u &&
    y1 > wy0 - 1.5 * u &&
    y0 < wy1 + 1.5 * u;
  const tw = 12 * u;
  const th = 5.2 * u;
  const gap = 0.55 * u;
  for (let row = 0, y = counter; y < top; row++, y += th) {
    const shift = row % 2 ? tw / 2 : 0;
    for (let x = -half - shift; x < half; x += tw) {
      if (inWindow(x, x + tw, y, y + th)) continue;
      const tile = p("tile", {
        pick: Math.floor(k.hash(row * 7 + 3, Math.round(x / tw) * 13) * 4),
      });
      solid.quad(
        [
          [x + gap / 2, y + gap / 2, -wall],
          [x + tw - gap / 2, y + gap / 2, -wall],
          [x + tw - gap / 2, y + th - gap / 2, -wall],
          [x + gap / 2, y + th - gap / 2, -wall],
        ],
        [0, 0, 1],
        [tile, tile, tile, tile],
      );
    }
  }
  // The window: a deep frame, a sill, four panes of light
  const frameWood = { top: p("windowFrame"), side: p("windowFrame") };
  const f = 1.4 * u;
  solid.box(wx0 - f, wy0 - f, -wall, wx0, wy1 + f, -wall + 2 * u, frameWood);
  solid.box(wx1, wy0 - f, -wall, wx1 + f, wy1 + f, -wall + 2 * u, frameWood);
  solid.box(wx0, wy1, -wall, wx1, wy1 + f, -wall + 2 * u, frameWood);
  solid.box(
    wx0 - 3 * u,
    wy0 - 2 * u,
    -wall,
    wx1 + 3 * u,
    wy0,
    -wall + 5 * u,
    frameWood,
  );
  const mx = (wx0 + wx1) / 2;
  const my = (wy0 + wy1) / 2;
  solid.box(
    mx - 0.5 * u,
    wy0,
    -wall + 0.6 * u,
    mx + 0.5 * u,
    wy1,
    -wall + 1.4 * u,
    frameWood,
  );
  solid.box(
    wx0,
    my - 0.5 * u,
    -wall + 0.6 * u,
    wx1,
    my + 0.5 * u,
    -wall + 1.4 * u,
    frameWood,
  );
  const pane = p("windowPane", { lit: [1.25, 1.1, 0.3] });
  const paneHigh = p("windowPane", { lit: [1.45, 1.3, 0.38] });
  glow.quad(
    [
      [wx0, wy0, -wall + 0.2 * u],
      [wx1, wy0, -wall + 0.2 * u],
      [wx1, wy1, -wall + 0.2 * u],
      [wx0, wy1, -wall + 0.2 * u],
    ],
    [0, 0, 1],
    [pane, pane, paneHigh, paneHigh],
  );
  // Two shelves on the wall, high up, jars and plates on them
  const jars = [
    p("shelfJarIn", { pick: 0 }),
    p("shelfJarIn", { pick: 1 }),
    p("shelfJarIn", { pick: 2 }),
    p("shelfJarIn", { pick: 3 }),
  ];
  for (const [x0, x1, y] of [
    [-150 * u, -60 * u, counter + 36 * u],
    [70 * u, 160 * u, counter + 40 * u],
    [-120 * u, -20 * u, counter + 64 * u],
    [20 * u, 120 * u, counter + 66 * u],
  ] as const) {
    solid.box(x0, y - 1.6 * u, -wall, x1, y, -wall + 11 * u, {
      top: p("shelf"),
      side: p("shelfSide"),
    });
    for (let x = x0 + 6 * u; x < x1 - 6 * u; ) {
      const kind = rand();
      if (kind < 0.55) {
        const r = R(3, 4.2) * u;
        const h = R(8, 13) * u;
        const z = -wall + 5.5 * u;
        solid.prism(
          x + r,
          z,
          y,
          y + h * 0.75,
          r,
          12,
          k.pick(jars),
          p("shelfJar"),
        );
        solid.prism(
          x + r,
          z,
          y + h * 0.75,
          y + h,
          r,
          12,
          p("shelfJar"),
          p("shelfJar"),
        );
        solid.prism(
          x + r,
          z,
          y + h,
          y + h + 1.2 * u,
          r * 0.8,
          12,
          p("shelfSide"),
          p("shelfSide"),
        );
        x += 2 * r + R(1.2, 3) * u;
      } else if (kind < 0.8) {
        const r = R(5, 7) * u;
        const n = 3 + Math.floor(rand() * 5);
        solid.prism(
          x + r,
          -wall + 6 * u,
          y,
          y + n * 0.9 * u,
          r,
          16,
          p("plate"),
          p("plate"),
        );
        x += 2 * r + R(1.5, 3) * u;
      } else {
        const r = R(1.6, 2.2) * u;
        turned(
          solid,
          x + r,
          -wall + 5 * u,
          y,
          [
            [r, 12 * u],
            [r * 0.6, 1.4 * u],
            [r * 0.35, 4 * u],
          ],
          p("shelfJar"),
          k.pick(jars),
        );
        x += 2 * r + R(2, 4) * u;
      }
    }
  }
  return { board, counter, frame, rb, u, wall };
}

// ------------------------------------------------------------------ the town

/** A round palace dome in tiers on (x, z) from y, a small finial on top; returns its top. */
export function roundDome(
  geo: Geo,
  x: number,
  z: number,
  y: number,
  r: number,
  h: number,
  top: number,
  side: number,
  tiers = 6,
) {
  for (let t = 0; t < tiers; t++) {
    const a = t / tiers;
    const b = (t + 1) / tiers;
    const rr = Math.max(0.04, r * Math.sqrt(1 - a * a * 0.94));
    geo.prism(x, z, y + a * h, y + b * h, rr, 12, top, side);
  }
  geo.prism(x, z, y + h, y + h * 1.18, Math.max(0.03, r * 0.07), 6, top, side);
  return y + h * 1.18;
}

/** A window on a house's +x or +z face: a quad just off the wall. */
function windowQuad(
  geo: Geo,
  face: "x" | "z",
  at: number,
  along: number,
  y: number,
  w: number,
  h: number,
  paint: number,
) {
  const c = [paint, paint, paint, paint] as const;
  if (face === "z") {
    geo.quad(
      [
        [along - w / 2, y, at],
        [along + w / 2, y, at],
        [along + w / 2, y + h, at],
        [along - w / 2, y + h, at],
      ],
      [0, 0, 1],
      c,
    );
  } else {
    geo.quad(
      [
        [at, y, along + w / 2],
        [at, y, along - w / 2],
        [at, y + h, along - w / 2],
        [at, y + h, along + w / 2],
      ],
      [1, 0, 0],
      c,
    );
  }
}

/** Where the town's houses look and glow. */
export interface TownLook {
  /** The island's rim, round its code and quiet zone (the theme's `rim`) */
  rim: number;
  /** How bright the lit windows are by day, at golden hour and at night */
  windows: readonly [number, number, number];
  /** The strings of lights and the lanterns on the houses */
  lights: readonly [number, number, number];
}

/**
 * An old town round the island's square, on the hill's ground: a street
 * round the square, then lanes and streets between houses with flat roof
 * terraces, upper storeys set back, round-domed pavilions on some roofs and
 * lit windows; strings of lights and lanterns on the houses facing the
 * square; behind, the town goes on up the hill into the haze. Paper
 * lanterns rise from its roofs at night. Palette keys: `street` (a list),
 * `streetSide`, `townWalls` (a list), `terrace`, `domeTop`, `domeSide`,
 * `window`, `windowDark`, `lantern`, `windowTop`, `skyLantern`.
 */
export function townSetting(k: Kit, look: TownLook) {
  const { p, solid, glow, S } = k;
  // The island's square ends at its rim; a street goes round it
  const edge = k.HALF + look.rim;
  const inner = edge + 2;
  const lot = 4;
  const reach = S * 3;
  const ground = (x: number, z: number) => Math.min(6, k.groundAt(x, z));
  // Seen from the angled camera's side (the view's yaw): the town behind the
  // square goes on to the haze, in front of it only what the views can see
  const yaw = 38 * DEG;
  const toCamera = [Math.sin(yaw), Math.cos(yaw)] as const;
  const streetPaint = (x: number, z: number) =>
    p("street", {
      pick: Math.floor(k.hash(Math.round(x * 3), Math.round(z * 5)) * 3),
      jit: 0.03,
    });
  // The street round the square, in cells on the hill's ground
  for (let x = -inner; x < inner; x += 1) {
    for (let z = -inner; z < inner; z += 1) {
      if (Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) < edge) continue;
      const g = ground(x + 0.5, z + 0.5);
      solid.box(x, g - 3, z, x + 1, g, z + 1, {
        top: streetPaint(x, z),
        side: p("streetSide"),
      });
    }
  }
  // Lots: the band across the square split evenly, then rings outwards
  const spans: [number, number, number][] = [];
  const n = Math.max(1, Math.round((2 * inner) / lot));
  const w = (2 * inner) / n;
  for (let i = 0; i < n; i++)
    spans.push([-inner + i * w, -inner + (i + 1) * w, 0]);
  for (let a = inner, i = 1; a < reach; a += lot, i++) {
    spans.push([a, a + lot, i]);
    spans.push([-a - lot, -a, i]);
  }
  const winLit = p("window", { lit: look.windows });
  const winDark = p("windowDark");
  const bulbs = {
    top: p("windowTop"),
    side: p("lantern", { lit: look.lights }),
  };
  const lantern = {
    top: p("lantern", { lit: look.lights }),
    side: p("lantern", { lit: look.lights }),
  };
  for (const [x0, x1, ix] of spans) {
    for (const [z0, z1, iz] of spans) {
      if (ix === 0 && iz === 0) continue;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const out = Math.max(Math.abs(cx), Math.abs(cz)) - edge;
      const ahead = cx * toCamera[0] + cz * toCamera[1];
      // All round as far as a facing view's frame reaches; past it, only what the angle sees
      if (out > 34 && (ahead > 12 || Math.hypot(cx, cz) > reach)) continue;
      const g = ground(cx, cz);
      const streetLot = (ix > 0 && ix % 4 === 3) || (iz > 0 && iz % 4 === 3);
      solid.box(x0, g - 3, z0, x1, g, z1, {
        top: streetPaint(cx, cz),
        side: p("streetSide"),
      });
      if (streetLot) continue;
      const h = k.hash(Math.round(cx * 7 + 11), Math.round(cz * 13 + 5));
      // Now and then a garden: a tree with a round crown
      if (
        out > 4 &&
        k.hash(Math.round(cx * 3 + 1), Math.round(cz * 3 + 2)) > 0.88
      ) {
        const tx = cx + (h - 0.5);
        const tz = cz - (h - 0.5);
        const crown = {
          top: p("rimLeaf"),
          side: p("rimLeafSide"),
          low: p("rimLeafLow"),
        };
        solid.cbox(tx, tz, 0.22, 0.22, g, g + 1.1, { top: p("trunk") });
        solid.cbox(tx, tz, 2.2, 2.2, g + 0.9, g + 1.9, crown);
        solid.cbox(tx, tz, 1.5, 1.5, g + 1.9, g + 2.5, crown);
        continue;
      }
      // A house on the lot, narrow lanes round it
      const ins = 0.28 + h * 0.12;
      const hx0 = x0 + ins;
      const hx1 = x1 - ins;
      const hz0 = z0 + ins;
      const hz1 = z1 - ins;
      // Low in front of the square (they stand between it and the camera), low round it, taller behind
      const front = ahead > edge * 0.4;
      const near = out < 6;
      const floors = front
        ? 1
        : near
          ? 1 + (h > 0.4 ? 1 : 0)
          : 2 + Math.floor(h * (out < 20 ? 2 : 3));
      const H = floors * 1.05 + 0.15;
      const wall = p("townWalls", { pick: Math.floor(h * 997) % 6, jit: 0.04 });
      solid.box(hx0, g, hz0, hx1, g + H, hz1, {
        top: p("terrace"),
        side: wall,
      });
      // The parapet round the terrace
      const t = 0.12;
      const y0 = g + H;
      const y1 = y0 + 0.24;
      const parapet = { top: p("windowTop"), side: wall };
      solid.box(hx0, y0, hz0, hx1, y1, hz0 + t, parapet);
      solid.box(hx0, y0, hz1 - t, hx1, y1, hz1, parapet);
      solid.box(hx0, y0, hz0 + t, hx0 + t, y1, hz1 - t, parapet);
      solid.box(hx1 - t, y0, hz0 + t, hx1, y1, hz1 - t, parapet);
      // Windows on the faces the views see, some lit
      for (let f = 0; f < floors; f++) {
        const y = g + 0.38 + f * 1.05;
        for (const face of ["x", "z"] as const) {
          const a0 = face === "x" ? hz0 : hx0;
          const a1 = face === "x" ? hz1 : hx1;
          const at = (face === "x" ? hx1 : hz1) + 0.01;
          const count = Math.max(2, Math.floor((a1 - a0) / 0.7));
          for (let i = 0; i < count; i++) {
            const along = a0 + ((i + 0.5) * (a1 - a0)) / count;
            const on =
              k.hash(
                Math.round(along * 17 + f * 3),
                Math.round(cx * 5 + cz * 7),
              ) < 0.62;
            windowQuad(
              on ? glow : solid,
              face,
              at,
              along,
              y,
              0.17,
              0.34,
              on ? winLit : winDark,
            );
          }
        }
      }
      // An upper storey set back on some, a domed pavilion on others
      const mx = (hx0 + hx1) / 2;
      const mz = (hz0 + hz1) / 2;
      if (h > 0.62 && out < 40 && !front) {
        const sx0 = hx0 + 0.5;
        const sz0 = hz0 + 0.5;
        const sx1 = mx + 0.6;
        const sz1 = mz + 0.6;
        solid.box(sx0, y0, sz0, sx1, y0 + 1, sz1, {
          top: p("terrace"),
          side: wall,
        });
        windowQuad(
          k.hash(Math.round(cx), Math.round(cz)) < 0.6 ? glow : solid,
          "z",
          sz1 + 0.01,
          (sx0 + sx1) / 2,
          y0 + 0.36,
          0.17,
          0.34,
          winLit,
        );
      } else if (h < 0.16 && out < 40 && !front) {
        const r = 0.55;
        for (const [px, pz] of [
          [mx - r, mz - r],
          [mx + r, mz - r],
          [mx - r, mz + r],
          [mx + r, mz + r],
        ] as const) {
          solid.cbox(px, pz, 0.1, 0.1, y0, y0 + 0.6, { top: wall, side: wall });
        }
        solid.box(
          mx - r - 0.12,
          y0 + 0.6,
          mz - r - 0.12,
          mx + r + 0.12,
          y0 + 0.7,
          mz + r + 0.12,
          { top: p("windowTop"), side: wall },
        );
        roundDome(
          solid,
          mx,
          mz,
          y0 + 0.7,
          0.62,
          0.55,
          p("domeTop"),
          p("domeSide"),
        );
      }
      // Facing the square: a string of lights under the parapet, a lantern at each end
      if (out < lot + 2.5) {
        const faceZ = Math.abs(cz) > Math.abs(cx) || ix === 0;
        const sign = faceZ ? -Math.sign(cz) : -Math.sign(cx);
        const y = y0 - 0.12;
        const step = 0.24;
        if (faceZ) {
          const z = sign > 0 ? hz1 : hz0;
          for (let x = hx0 + 0.12; x < hx1 - 0.08; x += step) {
            const sag = 0.06 * Math.sin(((x - hx0) / (hx1 - hx0)) * Math.PI);
            glow.box(
              x - 0.03,
              y - sag - 0.06,
              z + (sign > 0 ? 0 : -0.02),
              x + 0.03,
              y - sag,
              z + (sign > 0 ? 0.02 : 0),
              bulbs,
            );
          }
          for (const x of [hx0 + 0.25, hx1 - 0.25]) {
            solid.cbox(x, z + sign * 0.12, 0.03, 0.24, y - 0.04, y, {
              top: p("windowDark"),
            });
            glow.cbox(
              x,
              z + sign * 0.24,
              0.16,
              0.16,
              y - 0.42,
              y - 0.12,
              lantern,
            );
          }
        } else {
          const x = sign > 0 ? hx1 : hx0;
          for (let z = hz0 + 0.12; z < hz1 - 0.08; z += step) {
            const sag = 0.06 * Math.sin(((z - hz0) / (hz1 - hz0)) * Math.PI);
            glow.box(
              x + (sign > 0 ? 0 : -0.02),
              y - sag - 0.06,
              z - 0.03,
              x + (sign > 0 ? 0.02 : 0),
              y - sag,
              z + 0.03,
              bulbs,
            );
          }
          for (const z of [hz0 + 0.25, hz1 - 0.25]) {
            solid.cbox(x + sign * 0.12, z, 0.24, 0.03, y - 0.04, y, {
              top: p("windowDark"),
            });
            glow.cbox(
              x + sign * 0.24,
              z,
              0.16,
              0.16,
              y - 0.42,
              y - 0.12,
              lantern,
            );
          }
        }
      }
    }
  }
  townLanterns(k, edge);
}

/** Paper lanterns rising from the town's roofs at night, behind and round the square, never over the code. */
function townLanterns(k: Kit, edge: number) {
  const { R, rand, S } = k;
  const count = 60;
  const swarm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.3, 0.42, 0.3),
    new THREE.MeshBasicMaterial({ color: 0xff_ff_ff, fog: false }),
    count,
  );
  swarm.visible = false;
  swarm.frustumCulled = false;
  const colour = new THREE.Color();
  const yaw = 38 * DEG;
  const back = yaw + Math.PI;
  const list = Array.from({ length: count }, (_, i) => {
    colour.setHex(0xff_b1_5a).multiplyScalar(R(1.6, 2.4));
    swarm.setColorAt(i, colour);
    return {
      a: back + R(-1.3, 1.3),
      // Past the square's corners all round, so never over the code
      rad: Math.max(
        (k.HALF + 1.2) * Math.SQRT2 * 1.02,
        R(edge + 3, edge + S * 1.6),
      ),
      y0: R(2.5, 5),
      sp: R(0.2, 0.45),
      ph: rand() * 10,
    };
  });
  let night = false;
  k.onLight((light) => {
    night = light === "night";
    swarm.visible = night;
  });
  const m = new THREE.Matrix4();
  k.mover({
    object: swarm,
    update: (time) => {
      for (const [i, l] of list.entries()) {
        const y = l.y0 + ((time * l.sp + l.ph * 3) % (S * 0.8));
        const a = l.a + time * 0.01;
        swarm.setMatrixAt(
          i,
          m.makeTranslation(Math.sin(a) * l.rad, y, Math.cos(a) * l.rad),
        );
      }
      swarm.instanceMatrix.needsUpdate = true;
      swarm.visible = night;
    },
  });
}
