import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRandom } from "../random";
import {
  type ColouredPart,
  joinColoured,
  leafBlade,
} from "./organic-festive-kit";
import { smoothStep } from "./organic-kit";
import { latheBody, shadowed } from "./organic-solids";
import { paintTexture } from "./parts";

/**
 * The showpieces in the organic look (a lighthouse, balloons, a carousel,
 * a castle, a rocket, islands, a beach, a sunflower field, a lotus pond):
 * the shared pieces they draw on the frozen kit, its solids and the
 * festive scaffold (`festiveScene`). Everything here is general: water
 * with gentle waves, a mound with an uneven shore, rocks, striped
 * canopies, a balloon of any size and colours, a hot-air balloon, a palm,
 * and small flyers for the air.
 *
 * The kit's rules hold: bodies fold, shrink or fade as the code turns to
 * face you; anything that lies over light modules (water) fades before
 * the code faces you; effects and flyers are built only with motion on.
 * Nothing is loaded: every picture is painted when the scene is built.
 */

const UP = new THREE.Vector3(0, 1, 0);

/** A colour from a hex, for joined parts. */
export const hex = (colour: number) => new THREE.Color(colour);

/** A matrix that puts a part at `x, y, z`, turned by `turn` round the vertical and scaled. */
export function placed(
  x: number,
  y: number,
  z: number,
  scale: number | THREE.Vector3 = 1,
  turn = 0,
  tilt?: THREE.Euler,
): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, turn);
  if (tilt) q.multiply(new THREE.Quaternion().setFromEuler(tilt));
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    q,
    typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : scale,
  );
}

/** One coloured part, for `joinColoured`. */
export const part = (
  geometry: THREE.BufferGeometry,
  colour: number,
  matrix: THREE.Matrix4 = new THREE.Matrix4(),
): ColouredPart => ({ colour: hex(colour), geometry, matrix });

/** A material for joined coloured parts (one draw call for many). */
export function joinedMaterial(
  options: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    roughness: 0.7,
    vertexColors: true,
    ...options,
  });
}

/** Coloured parts as one shadowed mesh. */
export function joinedMesh(
  parts: readonly ColouredPart[],
  options: THREE.MeshStandardMaterialParameters = {},
): THREE.Mesh {
  return shadowed(new THREE.Mesh(joinColoured(parts), joinedMaterial(options)));
}

// ---- Water

/** Where the water is and how deep it looks: its colour at a floor point (foam, shallows, deep). */
export type WaterColour = (
  x: number,
  z: number,
  out: THREE.Color,
) => THREE.Color;

/** Water's tones from the shore out: foam at the edge, the shallows, the deep. */
export interface WaterTones {
  deep: number;
  foam: number;
  shallow: number;
}

/**
 * The colour of water `distance` modules from its shore: a band of foam at
 * the shore (`foam` wide), the shallows easing into the deep over `fade`.
 */
export function shoreColour(
  tones: WaterTones,
  distance: number,
  out: THREE.Color,
  { fade = 5, foam = 0.7 }: { fade?: number; foam?: number } = {},
): THREE.Color {
  const shallow = new THREE.Color(tones.shallow);
  out.setHex(tones.deep).lerp(shallow, 1 - smoothStep(0, fade, distance));
  return out.lerp(
    new THREE.Color(tones.foam),
    1 - smoothStep(foam * 0.35, foam, distance),
  );
}

/**
 * A sheet of water with gentle waves: a flat grid `width` by `depth`
 * (or a disc `width` across with `disc`) at height `level`, coloured per
 * vertex by `colourAt` (foam, shallows, deep), glossy and see-through
 * enough to fade. With `motion` its `frame(time)` rolls slow waves across
 * it (about `wave` modules high) and the foam breathes; without, it is
 * still. It lies over light modules, so it must fade before the code
 * faces you: call `fade(t)` each turn (gone by `to`).
 */
export function waterSheet({
  colourAt,
  depth,
  disc = false,
  level = 0.12,
  motion,
  segments = 40,
  wave = 0.08,
  width,
}: {
  colourAt: WaterColour;
  depth: number;
  disc?: boolean;
  level?: number;
  motion: boolean;
  segments?: number;
  wave?: number;
  width: number;
}): {
  fade: (t: number, from?: number, to?: number) => void;
  frame: (time: number) => void;
  material: THREE.MeshStandardMaterial;
  mesh: THREE.Mesh;
  paint: (colourAt: WaterColour) => void;
} {
  const geometry = disc
    ? new THREE.RingGeometry(0.01, width / 2, segments * 2, segments / 2)
    : new THREE.PlaneGeometry(width, depth, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colours = new Float32Array(position.count * 3);
  const base = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  const paint = (at: WaterColour) => {
    for (let i = 0; i < position.count; i++) {
      at(position.getX(i), position.getZ(i), c);
      base.set([c.r, c.g, c.b], i * 3);
      colours.set([c.r, c.g, c.b], i * 3);
    }
    const attribute = geometry.attributes.color as
      | THREE.BufferAttribute
      | undefined;
    if (attribute) attribute.needsUpdate = true;
  };
  paint(colourAt);
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const material = new THREE.MeshStandardMaterial({
    depthWrite: false,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: 0.22,
    transparent: true,
    vertexColors: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = level;
  mesh.receiveShadow = true;
  const lift = (x: number, z: number, time: number) =>
    wave *
    (0.6 * Math.sin(x * 0.55 + z * 0.25 + time * 0.9) +
      0.4 * Math.sin(z * 0.7 - x * 0.2 - time * 0.7));
  const frame = (time: number) => {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(i, lift(x, z, time));
      // The foam breathes: whiter as a wave rises
      const k = 0.06 * Math.sin(x * 0.55 + z * 0.25 + time * 0.9);
      colours[i * 3] = Math.min(1, (base[i * 3] as number) + k);
      colours[i * 3 + 1] = Math.min(1, (base[i * 3 + 1] as number) + k);
      colours[i * 3 + 2] = Math.min(1, (base[i * 3 + 2] as number) + k);
    }
    position.needsUpdate = true;
    (geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    geometry.computeVertexNormals();
  };
  frame(motion ? 0 : 2.3);
  return {
    paint(at) {
      paint(at);
      frame(motion ? 0 : 2.3);
    },
    fade(t, from = 0.12, to = 0.5) {
      const left = 1 - smoothStep(from, to, t);
      material.opacity = left;
      mesh.visible = left > 0.01;
    },
    frame: motion ? frame : () => undefined,
    material,
    mesh,
  };
}

// ---- Land

/** A band of a mound's colour: from `at` (a share of its height) up, `colour`. */
export interface MoundBand {
  at: number;
  colour: number;
}

/** A mound's shape (see `moundBody`): its foot, height, shore and how flat its top is. */
export interface MoundShape {
  flat?: number;
  height: number;
  outline?: (angle: number) => number;
  radius: number;
  x?: number;
  z?: number;
}

/** A mound's bell: its height at `f` of the way from its middle to its shore (0 to 1). */
function moundBell(flat: number) {
  return (f: number) => {
    const u = Math.min(1, Math.max(0, f));
    const dome = (1 - u * u) ** 1.6;
    const table = 1 - smoothStep(0.55, 1, u) ** 0.8;
    return dome + (table - dome) * flat;
  };
}

/** A mound's height over a floor point, without building it (for placing things on it). */
export function moundHeight({
  flat = 0,
  height,
  outline = () => 1,
  radius,
  x = 0,
  z = 0,
}: MoundShape): (px: number, pz: number) => number {
  const bell = moundBell(flat);
  return (px, pz) => {
    const dx = px - x;
    const dz = pz - z;
    return (
      height * bell(Math.hypot(dx, dz) / (radius * outline(Math.atan2(dz, dx))))
    );
  };
}

/** Whether a floor point is inside a mound's shore, by `share` of its radius. */
export function onMound(
  { outline = () => 1, radius, x = 0, z = 0 }: MoundShape,
  px: number,
  pz: number,
  share = 1,
): boolean {
  const dx = px - x;
  const dz = pz - z;
  return Math.hypot(dx, dz) < radius * outline(Math.atan2(dz, dx)) * share;
}

/**
 * A mound (an islet, an island, a castle's hill, a beach's dune): a soft
 * bell `radius` wide at its foot and `height` tall, its shore pushed in
 * and out by `outline(angle)` (1 round) so it is no plain dome, lumpy by
 * `lump` (0 smooth, about 0.3 for rock), coloured per vertex in `bands`
 * from its foot up (wet sand, sand, grass, rock) with soft mottling.
 * `flat` flattens its top (0 a dome, 1 a table). Its group stands at
 * `x, z`; `heightAt` reads the floor in the scene's own coordinates.
 */
export function moundBody({
  bands,
  flat = 0,
  height,
  lump = 0,
  outline = () => 1,
  radius,
  seed = 1,
  x = 0,
  z = 0,
}: {
  bands: readonly MoundBand[];
  flat?: number;
  height: number;
  lump?: number;
  outline?: (angle: number) => number;
  radius: number;
  seed?: number;
  x?: number;
  z?: number;
}): { heightAt: (x: number, z: number) => number; mesh: THREE.Mesh } {
  const bell = moundBell(flat);
  const steps = 20;
  const profile: [number, number][] = [];
  for (let k = steps; k >= 0; k--) {
    const f = k / steps;
    profile.push([radius * f, height * bell(f)]);
  }
  const geometry = latheBody(profile, 72);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colour = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  const a = new THREE.Color();
  const b = new THREE.Color();
  const noise = (px: number, pz: number) =>
    Math.sin(px * 0.9 + seed) * Math.sin(pz * 0.8 - seed) +
    0.6 * Math.sin(px * 2.1 + pz * 1.7 + seed * 3);
  for (let i = 0; i < position.count; i++) {
    const px = position.getX(i);
    const py = position.getY(i);
    const pz = position.getZ(i);
    const angle = Math.atan2(pz, px);
    const out = outline(angle);
    const bump = py > 0.02 ? 1 + lump * 0.18 * noise(px, pz) : 1;
    const ny = py * bump;
    position.setXYZ(i, px * out, ny, pz * out);
    const f = Math.min(1, Math.max(0, ny / height));
    let band = 0;
    while (band + 1 < bands.length && (bands[band + 1] as MoundBand).at <= f) {
      band += 1;
    }
    const lo = bands[band] as MoundBand;
    const hi = bands[Math.min(bands.length - 1, band + 1)] as MoundBand;
    a.setHex(lo.colour);
    b.setHex(hi.colour);
    // Soft but short blends between bands
    const span = Math.max(0.0001, hi.at - lo.at);
    c.copy(a).lerp(b, smoothStep(0.75, 1, (f - lo.at) / span));
    c.multiplyScalar(0.92 + 0.08 * noise(px * 1.3, pz * 1.3));
    colour.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }),
  );
  mesh.position.set(x, 0, z);
  return {
    heightAt: moundHeight({ flat, height, outline, radius, x, z }),
    mesh: shadowed(mesh),
  };
}

/** An uneven shore: `outline(angle)` for `moundBody`, `amount` in and out round the mean, seeded. */
export function unevenShore(
  seed: number,
  amount = 0.14,
): (a: number) => number {
  const rand = createRandom(seed);
  const waves = [2, 3, 5].map((n) => ({
    n,
    phase: rand() * Math.PI * 2,
    weight: 0.5 + rand() * 0.5,
  }));
  const total = waves.reduce((sum, w) => sum + w.weight, 0);
  return (a) =>
    1 +
    (amount / total) *
      waves.reduce((sum, w) => sum + w.weight * Math.sin(w.n * a + w.phase), 0);
}

/** A stone for `rocks`: its middle on the floor, its size, how flat. */
export interface Stone {
  flat?: number;
  size: number;
  x: number;
  y?: number;
  z: number;
}

/**
 * Rounded lumpy rocks as one geometry with a colour per vertex: each
 * `stone` a squashed, knobbly ball sunk a little into what it stands on,
 * paler on top (`colours[0]` top, the last at the foot), so a group of
 * them reads as a rocky shore. One draw call with `joinedMaterial`.
 */
export function rocks(
  stones: readonly Stone[],
  colours: readonly number[],
  seed = 3,
  detail = 1,
): THREE.BufferGeometry {
  const rand = createRandom(seed);
  const parts: ColouredPart[] = [];
  const top = new THREE.Color();
  const foot = new THREE.Color();
  for (const stone of stones) {
    const ball = new THREE.IcosahedronGeometry(1, detail);
    ball.deleteAttribute("normal");
    ball.deleteAttribute("uv");
    const shape = mergeVertices(ball);
    ball.dispose();
    const p = shape.getAttribute("position") as THREE.BufferAttribute;
    const shade = new Float32Array(p.count * 3);
    const sx = 1 + 0.35 * rand();
    const flat = stone.flat ?? 0.62 + 0.2 * rand();
    const phase = rand() * 10;
    for (let j = 0; j < p.count; j++) {
      const vx = p.getX(j);
      const vy = p.getY(j);
      const vz = p.getZ(j);
      const k =
        0.88 +
        0.1 * Math.sin(vx * 3.1 + phase) * Math.sin(vz * 2.7 - phase) +
        0.06 * Math.sin(vy * 4 + phase);
      p.setXYZ(j, vx * k * sx, vy * k * flat, vz * k);
      const s = 0.72 + 0.28 * ((vy + 1) / 2);
      shade.set([s, s, s], j * 3);
    }
    shape.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    shape.computeVertexNormals();
    const tone = Math.floor(rand() * colours.length);
    top.setHex(colours[tone] as number);
    foot.copy(top);
    parts.push({
      colour: foot,
      geometry: shape,
      matrix: placed(
        stone.x,
        (stone.y ?? 0) + stone.size * flat * 0.45,
        stone.z,
        stone.size,
        rand() * Math.PI,
      ),
    });
  }
  return joinColoured(parts);
}

// ---- Stone

/**
 * Dressed stone in courses (a castle's walls, a tower, a harbour wall):
 * `rows` courses of blocks of uneven length, each a little lighter or
 * darker than `base`, lit along its top and shaded along its foot, in
 * `mortar`. Repeats both ways; set `repeat` to the wall's size.
 */
export function stoneTexture(
  base: string,
  mortar: string,
  { rows = 6, seed = 3 }: { rows?: number; seed?: number } = {},
): THREE.CanvasTexture {
  const size = 256;
  return paintTexture(size, size, (context) => {
    const random = createRandom(seed);
    context.fillStyle = mortar;
    context.fillRect(0, 0, size, size);
    const h = size / rows;
    const tone = new THREE.Color();
    const lit = new THREE.Color(base);
    for (let row = 0; row < rows; row++) {
      let x = -random() * 40;
      while (x < size) {
        const w = 34 + random() * 40;
        tone.set(base).offsetHSL(0, 0, (random() - 0.5) * 0.08);
        context.fillStyle = `#${tone.getHexString()}`;
        const top = row * h + 2;
        const draw = (dx: number) => {
          context.fillRect(x + dx + 2, top, w - 4, h - 4);
          context.fillStyle = `#${lit.clone().offsetHSL(0, 0, 0.06).getHexString()}`;
          context.fillRect(x + dx + 2, top, w - 4, 3);
          context.fillStyle = "rgba(0,0,0,0.12)";
          context.fillRect(x + dx + 2, top + h - 8, w - 4, 4);
          context.fillStyle = `#${tone.getHexString()}`;
        };
        draw(0);
        // Wrap the last block round so the texture repeats
        if (x + w > size) draw(-size);
        x += w;
      }
    }
  });
}

// ---- Stripes, canopies and balloons

/** A band across `stripeTexture`'s stripes: `from` and `to` are shares of `v`; `trim` paints a row of dots along it. */
export interface StripeBand {
  colour: string;
  from: number;
  to: number;
  trim?: string;
}

/**
 * Stripes for a turned body's texture: `count` stripes round it (along
 * `u`) in `colours` by turns, each with a soft pale crown and a deeper
 * seam, so gores of a canopy, a parasol or a balloon read as sewn cloth.
 * `band` paints one band or several across them (from, to: shares of
 * `v`) in its own colour, with a row of dots in `trim`.
 */
export function stripeTexture({
  band,
  colours,
  count,
}: {
  band?: StripeBand | readonly StripeBand[];
  colours: readonly string[];
  count: number;
}): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  return paintTexture(width, height, (context) => {
    const w = width / count;
    for (let i = 0; i < count; i++) {
      context.fillStyle = colours[i % colours.length] as string;
      context.fillRect(i * w, 0, w + 1, height);
      // A soft pale crown down the middle of each gore, a seam at its edge
      const shade = context.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      shade.addColorStop(0, "rgba(0,0,0,0.16)");
      shade.addColorStop(0.5, "rgba(255,255,255,0.12)");
      shade.addColorStop(1, "rgba(0,0,0,0.16)");
      context.fillStyle = shade;
      context.fillRect(i * w, 0, w, height);
    }
    const bands: readonly StripeBand[] = band
      ? "colour" in band
        ? [band]
        : band
      : [];
    for (const { colour, from, to, trim } of bands) {
      const y0 = (1 - to) * height;
      const y1 = (1 - from) * height;
      context.fillStyle = colour;
      context.fillRect(0, y0, width, y1 - y0);
      if (trim) {
        context.fillStyle = trim;
        const r = (y1 - y0) * 0.22;
        for (let x = r; x < width; x += r * 3) {
          context.beginPath();
          context.arc(x, (y0 + y1) / 2, r, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  });
}

/**
 * A canopy (a parasol, a carousel's roof, a tent, a tower's cone): a
 * slightly bellied cone `radius` wide rising `rise` to its peak, and a
 * valance hanging `drop` under its rim with `scallops` round its scalloped
 * edge. Its uv runs round it (`u`, for `stripeTexture`'s gores) and from
 * the peak down (`v` 1 at the peak, 0 at the scallops' foot). The rim
 * stands at y = 0, the peak at `rise`. Draw it double-sided.
 */
export function canopyGeometry({
  belly = 0.12,
  drop,
  radius,
  rise,
  scallops,
  segments = 64,
}: {
  belly?: number;
  drop: number;
  radius: number;
  rise: number;
  scallops: number;
  segments?: number;
}): THREE.BufferGeometry {
  const rings = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const total = rise + drop;
  for (let j = 0; j <= rings + 2; j++) {
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const a = u * Math.PI * 2;
      let r: number;
      let y: number;
      if (j <= rings) {
        const f = j / rings;
        r = radius * f;
        // Bellied: a little higher than a straight cone between peak and rim
        y = rise * (1 - f) + belly * rise * Math.sin(Math.PI * f);
      } else {
        // The valance: straight down from the rim, scalloped at its foot
        const scallop = Math.abs(Math.sin((a * scallops) / 2));
        const foot = drop * (0.55 + 0.45 * scallop);
        r = radius * 1.005;
        y = j === rings + 1 ? -foot * 0.5 : -foot;
      }
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uvs.push(u, (y + drop) / total);
    }
  }
  const row = segments + 1;
  for (let j = 0; j < rings + 2; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * row + i;
      const b = a + row;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A party balloon about `1` across and 1.25 tall with its knot at y = 0
 * (stand it on its knot; tie its string there): a soft teardrop, fuller
 * at the top, with a small tied knot. Light enough to use by the dozen
 * (`segments` round it).
 */
export function partyBalloonGeometry(segments = 18): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0, 0],
    [0.07, 0.02],
    [0.09, 0.07],
    [0.05, 0.12],
    [0.12, 0.2],
    [0.3, 0.36],
    [0.44, 0.58],
    [0.5, 0.82],
    [0.47, 1.02],
    [0.36, 1.18],
    [0.18, 1.25],
    [0, 1.27],
  ];
  return latheBody(profile, segments);
}

/**
 * A hot-air balloon's envelope, 1 across at its widest and about 1.22
 * tall, its open mouth (0.26 across) at y = 0: a round bulb over a
 * gently swelling taper down to the mouth. Its uv runs round it (`u`, for
 * `stripeTexture`'s gores) and from the mouth (`v` 0) to the crown (1);
 * the widest ring is near `v` 0.5, the taper below `v` 0.3.
 */
export function envelopeGeometry(segments = 40): THREE.BufferGeometry {
  const centre = 0.72;
  const radius = 0.5;
  // Where the taper meets the bulb, below its widest ring
  const meet = -0.62;
  const meetR = radius * Math.cos(meet);
  const meetY = centre + radius * Math.sin(meet);
  const profile: THREE.Vector2[] = [];
  const taper = 6;
  for (let k = 0; k < taper; k++) {
    const f = k / taper;
    profile.push(
      new THREE.Vector2(0.13 + (meetR - 0.13) * f ** 0.85, meetY * f),
    );
  }
  const bulb = 14;
  for (let k = 0; k <= bulb; k++) {
    const a = meet + (Math.PI / 2 - meet) * (k / bulb);
    profile.push(
      new THREE.Vector2(
        k === bulb ? 0 : radius * Math.cos(a),
        centre + radius * Math.sin(a),
      ),
    );
  }
  return new THREE.LatheGeometry(profile, segments);
}

// ---- Palms

/**
 * A palm, standing at its foot on y = 0: a ringed trunk `height` tall
 * leaning by `lean` towards `toward` (radians round the vertical), a
 * crown of `fronds` broad drooping blades and three coconuts under them.
 * One geometry with a colour per vertex (draw with `joinedMaterial`,
 * double-sided for the fronds' undersides). `trunk` and `fronds` are the
 * colours (fronds by turns).
 */
export function palmGeometry({
  fronds = 9,
  height,
  lean = 0.25,
  leaf,
  nut = 0x6a_4a_22,
  seed = 5,
  toward = 0,
  trunk,
}: {
  fronds?: number;
  height: number;
  lean?: number;
  leaf: readonly number[];
  nut?: number;
  seed?: number;
  toward?: number;
  trunk: number;
}): { geometry: THREE.BufferGeometry; top: THREE.Vector3 } {
  const rand = createRandom(seed);
  const parts: ColouredPart[] = [];
  const dir = new THREE.Vector3(Math.cos(toward), 0, Math.sin(toward));
  const point = (f: number) =>
    new THREE.Vector3()
      .addScaledVector(dir, Math.sin(lean) * height * f ** 1.6)
      .setY(height * f);
  // Ringed trunk: a tapered segment per ring, each a little bulged
  const rings = Math.max(6, Math.round(height * 1.6));
  const r0 = 0.32 * height ** 0.45;
  for (let i = 0; i < rings; i++) {
    const a = point(i / rings);
    const b = point((i + 1) / rings);
    const f = i / rings;
    const r = r0 * (1 - 0.4 * f);
    const ring = new THREE.CylinderGeometry(
      r * 0.9,
      r * 1.08,
      a.distanceTo(b) * 1.02,
      10,
      1,
    );
    ring.translate(0, a.distanceTo(b) / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(
      UP,
      b.clone().sub(a).normalize(),
    );
    parts.push({
      colour: hex(trunk).multiplyScalar(i % 2 === 0 ? 1 : 0.86),
      geometry: ring,
      matrix: new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1)),
    });
  }
  const top = point(1);
  // The crown: broad blades fanning out and drooping
  const span = height * 0.62;
  for (let i = 0; i < fronds; i++) {
    const turn = (i / fronds) * Math.PI * 2 + rand() * 0.4;
    const up = i % 2 === 0 ? 0.55 : 0.25;
    const blade = leafBlade({
      droop: 1.25 + rand() * 0.4,
      fold: 0.5,
      length: span * (0.85 + rand() * 0.3),
      rise: up,
      segments: 7,
      width: span * 0.34,
    });
    parts.push({
      colour: hex(leaf[i % leaf.length] as number),
      geometry: blade,
      matrix: new THREE.Matrix4().compose(
        top,
        new THREE.Quaternion().setFromAxisAngle(UP, -turn),
        new THREE.Vector3(1, 1, 1),
      ),
    });
  }
  // Coconuts under the crown
  const ball = new THREE.SphereGeometry(0.28 * height ** 0.4, 8, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    parts.push({
      colour: hex(nut),
      geometry: ball,
      matrix: placed(
        top.x + Math.cos(a) * r0 * 0.9,
        top.y - r0 * 0.8,
        top.z + Math.sin(a) * r0 * 0.9,
      ),
    });
  }
  return { geometry: joinColoured(parts), top };
}

// ---- Beach pieces

/** A scallop shell about 1 across lying on y = 0, ribbed, white so a piece's tone colours it (a beach, an island's sand). */
export function shellGeometry(): THREE.BufferGeometry {
  const ring = new THREE.RingGeometry(
    0.06,
    0.55,
    16,
    4,
    Math.PI * 0.2,
    Math.PI * 0.6,
  );
  const p = ring.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const r = Math.hypot(x, y) / 0.55;
    const a = Math.atan2(y, x);
    const rib = Math.abs(Math.cos(a * 9));
    p.setZ(i, 0.26 * (1 - r * r) + 0.05 * r * rib);
    const k = 0.82 + 0.18 * rib;
    shade.set([k, k, k], i * 3);
  }
  ring.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  ring.rotateX(-Math.PI / 2).translate(0, 0, 0.3);
  ring.computeVertexNormals();
  const hinge = new THREE.BoxGeometry(0.22, 0.08, 0.12).translate(
    0,
    0.04,
    0.32,
  );
  const white = new Float32Array(hinge.attributes.position.count * 3).fill(
    0.85,
  );
  hinge.setAttribute("color", new THREE.BufferAttribute(white, 3));
  return joinColoured([
    {
      colour: new THREE.Color(0xff_ff_ff),
      geometry: ring,
      matrix: new THREE.Matrix4(),
    },
    {
      colour: new THREE.Color(0xff_ff_ff),
      geometry: hinge,
      matrix: new THREE.Matrix4(),
    },
  ]);
}

/** A starfish about 1 across lying on y = 0: five soft arms, white for its tone. */
export function starfishGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.5 : 0.19;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const star = new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.06,
    bevelThickness: 0.06,
    depth: 0.04,
  });
  star.rotateX(-Math.PI / 2).translate(0, 0.06, 0);
  return joinColoured([
    {
      colour: new THREE.Color(0xff_ff_ff),
      geometry: star,
      matrix: new THREE.Matrix4(),
    },
  ]);
}

// ---- Flyers (built only with motion on)

/** What flies: a bee, a dragonfly or a gull. */
export type FlyerKind = "bee" | "dragonfly" | "gull";

/**
 * A few small flyers for the air, built only with motion on (they are
 * meshes, not the stage's effects): bees bumbling between flowers,
 * dragonflies darting and hovering over water, gulls gliding in wide
 * circles. They go round `centre` within `reach`, between `low` and
 * `high`; `size` scales them. Hide them as the code turns (the scene's
 * turn: `group.visible = t < 0.5`).
 */
export function flyers({
  centre = new THREE.Vector3(),
  count,
  high,
  kind,
  low,
  reach,
  size,
}: {
  centre?: THREE.Vector3;
  count: number;
  high: number;
  kind: FlyerKind;
  low: number;
  reach: number;
  size: number;
}): { frame: (time: number) => void; group: THREE.Group } {
  const group = new THREE.Group();
  group.userData.keep = true;
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: kind === "gull" ? 0xd8_dc_e2 : 0xf2_f8_ff,
    opacity: kind === "gull" ? 1 : 0.62,
    roughness: 0.4,
    side: THREE.DoubleSide,
    transparent: kind !== "gull",
  });
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color:
      kind === "bee"
        ? 0xf2_b8_1e
        : kind === "dragonfly"
          ? 0x1e_9a_b0
          : 0xfa_fa_f6,
    roughness: 0.5,
  });
  const stripe = new THREE.MeshStandardMaterial({
    color: 0x2a_20_1a,
    roughness: 0.6,
  });
  const wing = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2);
  const shapes = {
    bee: { body: [0.32, 0.3, 0.46], wing: [0.42, 1, 0.26], wings: 2 },
    dragonfly: { body: [0.12, 0.12, 1.1], wing: [0.95, 1, 0.2], wings: 4 },
    gull: { body: [0.22, 0.2, 0.55], wing: [1.3, 1, 0.36], wings: 2 },
  }[kind];
  const bodies = Array.from({ length: count }, (_, i) => {
    const body = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      bodyMaterial,
    );
    trunk.scale.set(...(shapes.body as [number, number, number]));
    body.add(trunk);
    if (kind === "bee") {
      for (const z of [-0.12, 0.1]) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.29, 0.05, 6, 12),
          stripe,
        );
        band.position.z = z;
        body.add(band);
      }
    }
    const wings: { mesh: THREE.Mesh; side: number }[] = [];
    for (let w = 0; w < shapes.wings; w++) {
      const side = w % 2 === 0 ? 1 : -1;
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(wing, wingMaterial);
      mesh.scale.set(...(shapes.wing as [number, number, number]));
      mesh.position.x = side * (shapes.wing[0] as number) * 0.5;
      pivot.position.z = w < 2 ? 0.08 : -0.22;
      pivot.position.y = kind === "bee" ? 0.22 : 0.04;
      pivot.add(mesh);
      body.add(pivot);
      wings.push({ mesh: pivot as unknown as THREE.Mesh, side });
    }
    body.scale.setScalar(size);
    group.add(body);
    return { body, i, wings };
  });
  const frame = (time: number) => {
    for (const { body, i, wings } of bodies) {
      const speed = kind === "gull" ? 0.16 : kind === "bee" ? 0.42 : 0.3;
      const a = time * speed * (1 + 0.15 * i) + i * 2.1;
      const wobble = kind === "gull" ? 0.08 : 0.25;
      const r =
        reach *
        (0.55 + 0.35 * Math.sin(time * 0.31 + i * 1.7)) *
        (1 + wobble * Math.sin(time * 1.9 + i));
      const y =
        low + (high - low) * (0.5 + 0.5 * Math.sin(time * 0.5 + i * 1.3));
      body.position.set(
        centre.x + Math.cos(a) * r,
        y,
        centre.z + Math.sin(a) * r,
      );
      body.rotation.y = -a;
      const beat =
        kind === "gull"
          ? 0.25 * Math.sin(time * 2.2 + i)
          : 0.7 * Math.sin(time * (kind === "bee" ? 38 : 26) + i);
      for (const { mesh, side } of wings) mesh.rotation.z = side * beat;
    }
  };
  frame(0);
  return { frame, group };
}
