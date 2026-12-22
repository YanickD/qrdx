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
 *   real-size counter, a tiled wall behind with shelves, lamps hanging
 *   low. The scene adds its own real-size things (a pizza's oven, its
 *   tomatoes) in the frame it returns.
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
  /** Real-size units: 1 for a short link's island, growing with it */
  u: number;
  /** How far behind the island the wall stands, in the frame's z */
  wall: number;
}

/**
 * A round wooden board under the island, on a counter of long planks with
 * flour on it, a wall of tiles behind with two shelves, and lamps hanging
 * low between. Palette keys: `woodBoard`, `woodBoardSide`, `woodBoardGrain`,
 * `worktop` (a list), `worktopSide`, `flour` (a list), `tile` (a list),
 * `grout`, `shelf`, `shelfSide`, `shelfJar`, `shelfJarIn` (a list), `plate`,
 * `lampShade`, `lampInside`, `bulb`, `cord`. Backdrops pick the wall and
 * the worktop (the theme's `backdrops`).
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
    board,
    rb,
    48,
    p("woodBoard"),
    p("woodBoardSide"),
  );
  // A few darker rings in the board's grain, round the island
  for (const f of [0.985, 0.955]) {
    k.solid.prism(
      0,
      0,
      board,
      board + 0.03,
      rb * f,
      48,
      p("woodBoardGrain"),
      p("woodBoardGrain"),
    );
    k.solid.prism(
      0,
      0,
      board + 0.03,
      board + 0.035,
      rb * f - 0.5 * u,
      48,
      p("woodBoard"),
      p("woodBoard"),
    );
  }
  solid.box(rb - 2 * u, counter, -3.6 * u, rb + 15 * u, board, 3.6 * u, {
    top: p("woodBoard"),
    side: p("woodBoardSide"),
  });
  solid.prism(
    rb + 10.5 * u,
    0,
    board,
    board + 0.05,
    1.6 * u,
    12,
    p("grout"),
    p("grout"),
  );
  // The counter: long planks across the view, from the wall to past the camera
  const wall = 95 * u;
  const front = 150 * u;
  const half = 280 * u;
  const plank = 17 * u;
  let i = 0;
  for (let z = -wall; z < front; z += plank, i++) {
    const top = p("worktop", { pick: i % 3, jit: 0.025 });
    solid.box(
      -half,
      counter - 8 * u,
      z,
      half,
      counter,
      Math.min(front, z + plank - 0.25 * u),
      {
        top,
        side: p("worktopSide"),
      },
    );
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
      counter + 0.02 * u,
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
  const tw = 12 * u;
  const th = 5.2 * u;
  const gap = 0.55 * u;
  for (let row = 0, y = counter; y < top; row++, y += th) {
    const shift = row % 2 ? tw / 2 : 0;
    for (let x = -half - shift; x < half; x += tw) {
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
  // Two shelves on the wall, jars and plates on them
  const jars = [
    p("shelfJarIn", { pick: 0 }),
    p("shelfJarIn", { pick: 1 }),
    p("shelfJarIn", { pick: 2 }),
    p("shelfJarIn", { pick: 3 }),
  ];
  for (const [x0, x1, y] of [
    [-150 * u, -60 * u, counter + 36 * u],
    [40 * u, 140 * u, counter + 40 * u],
    [-120 * u, -20 * u, counter + 64 * u],
    [60 * u, 170 * u, counter + 68 * u],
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
  // Lamps hanging low between the camera and the wall, behind the island
  for (const [x, z, h] of [
    [-32, -30, 17],
    [20, -24, 21],
  ] as const) {
    const lx = x * u;
    const lz = z * u;
    const y0 = counter + h * u;
    solid.box(
      lx - 0.25 * u,
      y0 + 9 * u,
      lz - 0.25 * u,
      lx + 0.25 * u,
      top,
      lz + 0.25 * u,
      {
        top: p("cord"),
      },
    );
    turned(
      solid,
      lx,
      lz,
      y0,
      [
        [9 * u, 1.2 * u],
        [7.4 * u, 2.4 * u],
        [5.4 * u, 2.6 * u],
        [3.2 * u, 2 * u],
        [1.2 * u, 1 * u],
      ],
      p("lampShade"),
      p("lampShade"),
      20,
    );
    glow.prism(
      lx,
      lz,
      y0 - 0.2 * u,
      y0 + 0.2 * u,
      8.4 * u,
      20,
      p("lampInside", { lit: [1.2, 1.6, 2.6] }),
      p("lampInside", { lit: [1.2, 1.6, 2.6] }),
    );
    ball(
      glow,
      lx,
      y0 - 1.2 * u,
      lz,
      2.6 * u,
      {
        top: p("bulb", { lit: [1.6, 2.2, 3.4] }),
        side: p("bulb", { lit: [1.6, 2.2, 3.4] }),
      },
      { tiers: 6, segments: 12 },
    );
  }
  return { board, counter, frame, u, wall };
}
