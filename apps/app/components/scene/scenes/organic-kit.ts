import * as THREE from "three";
import type { Effect } from "../effects";
import { createRandom } from "../random";
import { paintTexture } from "./parts";

/**
 * The organic scenes' shared part (seasons.ts): foliage made of small cards
 * with a painted leaf or blossom spray on each, cut out by its alpha, lit
 * as one soft body; grass blades; bark; paving that carries the code's
 * colour only as it faces you; and the calm things in the air.
 *
 * Seen from straight above such a scene is a plain code: every dark module
 * one flat tile in a natural tone of its family, every light module the
 * cream floor. At an angle the tiles pale to stone and every foliage card
 * rises from its own module to its place in the crown. Nothing is loaded:
 * every picture is painted on a canvas when the scene is built.
 */

/** The floor: warm cream. */
export const CREAM = 0xf7_f1_e3;
/** The lightest a dark module's tile may be (sRGB lightness, two measures). */
export const TILE_MAX = 0.3;
/** The lightest a small fleck on a dark module may be. */
export const FLECK_MAX = 0.38;

const toSrgb = (v: number) =>
  v <= 0.003_130_8 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

/** A colour's lightness as a camera sees it (sRGB, 0 to 1). */
export const lightnessOf = (c: THREE.Color) =>
  0.299 * toSrgb(c.r) + 0.587 * toSrgb(c.g) + 0.114 * toSrgb(c.b);

/** A colour's grey as decoders weigh it (green counts for more). */
const greyOf = (c: THREE.Color) =>
  0.2126 * toSrgb(c.r) + 0.7152 * toSrgb(c.g) + 0.0722 * toSrgb(c.b);

/** The hue kept, deepened until it reads as dark by both measures. */
export function deepen(colour: THREE.Color, max: number): THREE.Color {
  for (
    let i = 0;
    i < 120 && (lightnessOf(colour) > max || greyOf(colour) > max + 0.01);
    i++
  ) {
    colour.multiplyScalar(0.975);
  }
  return colour;
}

export const smoothStep = (from: number, to: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/** A steady number from 0 to 1 for a module. */
export const speck = (x: number, y: number, seed: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.545_3;
  return v - Math.floor(v);
};

const grey = (tone: number) => {
  const v = Math.round(Math.min(255, Math.max(0, tone)));
  return `rgb(${v},${v},${v})`;
};

/** A small seeded generator for the painters (the same picture every time). */
const painterRandom = (seed: number) => createRandom(seed * 7919 + 13);

/** How many pictures every foliage atlas holds, side by side. */
export const PICTURES = 4;
const S = 256;

function atlas(
  draw: (
    context: CanvasRenderingContext2D,
    picture: number,
    random: () => number,
  ) => void,
  width = S,
  height = S,
): THREE.CanvasTexture {
  const texture = paintTexture(width * PICTURES, height, (context) => {
    context.clearRect(0, 0, width * PICTURES, height);
    for (let picture = 0; picture < PICTURES; picture++) {
      context.save();
      context.translate(picture * width, 0);
      // Kept inside its own part of the atlas, with a clear margin
      context.beginPath();
      context.rect(3, 3, width - 6, height - 6);
      context.clip();
      draw(context, picture, painterRandom(picture + 1));
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** One open blossom: five rounded petals, lighter at their tips, round a deeper heart. */
function blossom(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  turn: number,
  tone: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  // The shade it throws on what lies under it
  context.fillStyle = "rgba(168,150,160,0.34)";
  context.beginPath();
  context.arc(2, 3, radius * 1.02, 0, Math.PI * 2);
  context.fill();
  for (let k = 0; k < 5; k++) {
    context.save();
    context.rotate((k / 5) * Math.PI * 2);
    const petal = context.createLinearGradient(0, 0, 0, -radius);
    petal.addColorStop(0, grey(tone - 30));
    petal.addColorStop(0.45, grey(tone - 8));
    petal.addColorStop(1, grey(tone + 8));
    context.fillStyle = petal;
    context.beginPath();
    context.moveTo(0, -radius * 0.08);
    context.bezierCurveTo(
      -radius * 0.62,
      -radius * 0.3,
      -radius * 0.5,
      -radius * 1.02,
      0,
      -radius * 0.9,
    );
    context.bezierCurveTo(
      radius * 0.5,
      -radius * 1.02,
      radius * 0.62,
      -radius * 0.3,
      0,
      -radius * 0.08,
    );
    context.fill();
    context.restore();
  }
  // The heart: deeper, with a few pale stamens
  const heart = context.createRadialGradient(0, 0, 0, 0, 0, radius * 0.34);
  heart.addColorStop(0, "rgba(236,150,172,0.9)");
  heart.addColorStop(1, "rgba(236,150,172,0)");
  context.fillStyle = heart;
  context.beginPath();
  context.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgb(255,236,190)";
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.6;
    context.beginPath();
    context.arc(
      Math.cos(a) * radius * 0.16,
      Math.sin(a) * radius * 0.16,
      Math.max(1.2, radius * 0.045),
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  context.restore();
}

/** A leaf from (x, y) towards `angle`: a lit half, a shaded half, a pale midrib, over its own shade. */
function leaf(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  long: number,
  wide: number,
  tone: number,
) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = "rgba(40,48,30,0.6)";
  context.beginPath();
  context.moveTo(-2, 2);
  context.quadraticCurveTo(long * 0.42, wide + 6, long + 3, 3);
  context.quadraticCurveTo(long * 0.42, -wide - 2, -2, 2);
  context.fill();
  context.fillStyle = grey(tone - 58);
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(long * 0.4, wide, long, 0);
  context.closePath();
  context.fill();
  const lit = context.createLinearGradient(0, 0, long, 0);
  lit.addColorStop(0, grey(tone - 22));
  lit.addColorStop(1, grey(tone + 14));
  context.fillStyle = lit;
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(long * 0.4, -wide, long, 0);
  context.closePath();
  context.fill();
  context.strokeStyle = grey(tone + 30);
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(2, 0);
  context.lineTo(long * 0.94, 0);
  context.stroke();
  context.restore();
}

/** A spray of leaves on a twig, from the card's foot up: the pictures differ in how they spread. */
function spray(
  context: CanvasRenderingContext2D,
  random: () => number,
  {
    long,
    pairs,
    splay,
    wide,
  }: { long: number; pairs: number; splay: number; wide: number },
) {
  const gap = 176 / pairs;
  const lean = (random() - 0.5) * 0.3;
  const at = (i: number): [number, number] => [
    128 + Math.sin(lean) * (244 - (236 - i * gap)) + Math.sin(i * 1.3) * 5,
    236 - i * gap,
  ];
  context.strokeStyle = grey(84);
  context.lineWidth = 5;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(...at(0));
  for (let i = 1; i <= pairs; i++) context.lineTo(...at(i));
  context.stroke();
  for (let i = 0; i < pairs; i++) {
    const [x, y] = at(i + 0.35);
    const height = i / Math.max(1, pairs - 1);
    for (const side of [-1, 1]) {
      const reach = long * (1 - 0.3 * height) * (0.82 + random() * 0.32);
      leaf(
        context,
        x,
        y + (random() - 0.5) * 8,
        -Math.PI / 2 + lean + side * (splay + (random() - 0.5) * 0.36),
        reach,
        wide * (0.85 + random() * 0.3),
        172 + height * 52 + random() * 26 + (side < 0 ? 12 : 0),
      );
    }
  }
  const [x, y] = at(pairs);
  leaf(context, x, y + 8, -Math.PI / 2 + lean, long * 0.78, wide, 238);
}

/**
 * Blossom: three pictures of open blossoms crowded on a twig's end (many
 * small, a few large, a loose handful with buds) and one of young leaves.
 */
export function blossomAtlas(): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    if (picture === 3) {
      spray(context, random, { long: 74, pairs: 4, splay: 0.92, wide: 21 });
      return;
    }
    const count = [13, 6, 9][picture] as number;
    const size = [31, 46, 36][picture] as number;
    const spread = [78, 62, 84][picture] as number;
    // Buds first, under the blossoms
    for (let k = 0; k < 5; k++) {
      const a = random() * Math.PI * 2;
      const d = spread * (0.75 + random() * 0.4);
      context.fillStyle = grey(168 + random() * 30);
      context.beginPath();
      context.ellipse(
        128 + Math.cos(a) * d,
        128 + Math.sin(a) * d,
        7,
        10,
        a,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    // From the rim inwards, so the middle ones lie on top
    const spots: [number, number, number][] = [];
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 * 1.618 + random() * 0.8;
      const d = spread * Math.sqrt((k + 0.6) / count) * (0.86 + random() * 0.2);
      spots.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d, d]);
    }
    spots.sort((p, q) => q[2] - p[2]);
    for (const [x, y, d] of spots) {
      blossom(
        context,
        x,
        y,
        size * (0.8 + random() * 0.36),
        random() * Math.PI * 2,
        236 - 26 * (d / spread) + random() * 14,
      );
    }
  });
}

/** Leaves: four sprays (long and narrow, broad, loose, a short fan). */
export function leafAtlas(broad = false): THREE.CanvasTexture {
  const sprays = broad
    ? [
        { long: 78, pairs: 4, splay: 0.94, wide: 34 },
        { long: 88, pairs: 3, splay: 1.08, wide: 40 },
        { long: 72, pairs: 4, splay: 0.8, wide: 31 },
        { long: 92, pairs: 3, splay: 1.2, wide: 38 },
      ]
    : [
        { long: 84, pairs: 5, splay: 0.86, wide: 24 },
        { long: 92, pairs: 4, splay: 1.02, wide: 29 },
        { long: 76, pairs: 5, splay: 0.74, wide: 22 },
        { long: 96, pairs: 3, splay: 1.16, wide: 30 },
      ];
  return atlas((context, picture, random) => {
    spray(context, random, sprays[picture] as (typeof sprays)[number]);
  });
}

/**
 * A fir's bough: four sprays of needles, from the card's foot up. A stem
 * with side twigs, each lined with short needles on both sides, the ones
 * nearer the tip lighter.
 */
export function needleAtlas(): THREE.CanvasTexture {
  return atlas((context, picture, random) => {
    context.lineCap = "round";
    const twig = (
      x0: number,
      y0: number,
      angle: number,
      long: number,
      tone: number,
    ) => {
      const steps = Math.max(5, Math.round(long / 7));
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      context.strokeStyle = grey(tone - 70);
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(x0, y0);
      context.lineTo(x0 + dx * long, y0 + dy * long);
      context.stroke();
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const x = x0 + dx * long * f;
        const y = y0 + dy * long * f;
        const needle = (13 + random() * 6) * (1 - 0.45 * f);
        for (const side of [-1, 1]) {
          const a = angle + side * (0.62 + random() * 0.3);
          context.strokeStyle = grey(
            tone - 34 + f * 40 + random() * 34 + (side < 0 ? 10 : -6),
          );
          context.lineWidth = 2.9 + random() * 1.1;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + Math.cos(a) * needle, y + Math.sin(a) * needle);
          context.stroke();
        }
      }
    };
    const lean = (random() - 0.5) * 0.24;
    const up = -Math.PI / 2 + lean;
    const twigs = 4 + (picture % 2);
    // Side twigs first, the lowest longest; the stem over them
    for (let k = 0; k < twigs; k++) {
      const f = (k + 0.4) / twigs;
      const x = 128 + Math.cos(up) * 200 * f;
      const y = 244 + Math.sin(up) * 200 * f;
      for (const side of [-1, 1]) {
        twig(
          x,
          y,
          up + side * (0.7 + 0.25 * random() + picture * 0.05),
          (98 - 52 * f) * (0.85 + random() * 0.3),
          176 + f * 30,
        );
      }
    }
    twig(128, 246, up, 226, 206);
  });
}

/** Grass: four tufts of curved blades, deeper at the foot, pale at the tips. */
export function bladeAtlas(): THREE.CanvasTexture {
  return atlas(
    (context, picture, random) => {
      const blades = 7 + picture;
      for (let k = 0; k < blades; k++) {
        const f = (k + 0.5) / blades - 0.5;
        const foot = 64 + f * 46 + (random() - 0.5) * 8;
        const tall = 150 + random() * 96;
        const lean = f * 96 + (random() - 0.5) * 40;
        const wide = 6.5 + random() * 4;
        const shade = context.createLinearGradient(0, 256, 0, 256 - tall);
        const tone = 190 + random() * 50 - (k % 2) * 34;
        shade.addColorStop(0, grey(tone - 96));
        shade.addColorStop(0.55, grey(tone - 20));
        shade.addColorStop(1, grey(tone + 16));
        context.fillStyle = shade;
        context.beginPath();
        context.moveTo(foot - wide, 256);
        context.quadraticCurveTo(
          foot - wide * 0.4 + lean * 0.25,
          256 - tall * 0.6,
          foot + lean,
          256 - tall,
        );
        context.quadraticCurveTo(
          foot + wide * 0.9 + lean * 0.3,
          256 - tall * 0.55,
          foot + wide,
          256,
        );
        context.closePath();
        context.fill();
      }
    },
    128,
    256,
  );
}

/** Snow lying on a bough: four soft clumps of overlapping rounds, shaded under. */
export function snowAtlas(): THREE.CanvasTexture {
  return atlas((context, _picture, random) => {
    const rounds = 5 + Math.floor(random() * 3);
    for (let k = 0; k < rounds; k++) {
      const x = 128 + (random() - 0.5) * 120;
      const y = 132 + (random() - 0.5) * 70;
      const r = 34 + random() * 30;
      const soft = context.createRadialGradient(x, y - r * 0.3, 2, x, y, r);
      soft.addColorStop(0, grey(255));
      soft.addColorStop(0.75, grey(246));
      soft.addColorStop(1, grey(222));
      context.fillStyle = soft;
      context.beginPath();
      context.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/** Bark: furrowed brown, or a pale birch's skin with dark flecks. */
export function barkTexture(kind: "bark" | "birch"): THREE.CanvasTexture {
  const texture = paintTexture(128, 256, (context) => {
    const random = painterRandom(kind === "bark" ? 5 : 9);
    if (kind === "bark") {
      context.fillStyle = "#7d5b45";
      context.fillRect(0, 0, 128, 256);
      for (let k = 0; k < 34; k++) {
        const x = random() * 128;
        const deep = random() < 0.6;
        context.strokeStyle = deep
          ? `rgba(52,34,24,${0.5 + random() * 0.4})`
          : `rgba(176,140,108,${0.3 + random() * 0.3})`;
        context.lineWidth = deep ? 2 + random() * 4 : 1 + random() * 2;
        context.beginPath();
        let y = -10 + random() * 60;
        context.moveTo(x, y);
        const end = y + 60 + random() * 180;
        let px = x;
        while (y < end) {
          y += 14 + random() * 12;
          px += (random() - 0.5) * 9;
          context.lineTo(px, y);
        }
        context.stroke();
      }
      return;
    }
    context.fillStyle = "#ece7da";
    context.fillRect(0, 0, 128, 256);
    for (let k = 0; k < 16; k++) {
      context.fillStyle = `rgba(150,146,132,${0.12 + random() * 0.14})`;
      context.fillRect(random() * 128, 0, 2 + random() * 5, 256);
    }
    for (let k = 0; k < 46; k++) {
      const scar = random() < 0.16;
      context.fillStyle = `rgba(44,40,36,${scar ? 0.9 : 0.5 + random() * 0.4})`;
      context.beginPath();
      context.ellipse(
        random() * 128,
        random() * 256,
        scar ? 9 + random() * 7 : 4 + random() * 12,
        scar ? 4 + random() * 3 : 1.2 + random() * 1.4,
        (random() - 0.5) * 0.2,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  });
  texture.anisotropy = 8;
  return texture;
}

/** What the foliage shaders read, set by the scene each turn and frame. */
export interface FoliageState {
  /** How far the cards' soft normals replace their own (0 as it faces you) */
  uPuff: { value: number };
  /** 0 with reduced motion or facing you */
  uSway: { value: number };
  /** 0 at an angle: the painted card. 1 facing you: a plain square in its tile's tone */
  uTidy: { value: number };
  uTime: { value: number };
  /** The tint a blade's tip takes (the season's), and how much of it */
  uTip: { value: THREE.Color };
  uTipMix: { value: number };
}

export const foliageState = (): FoliageState => ({
  uPuff: { value: 1 },
  uSway: { value: 0 },
  uTidy: { value: 0 },
  uTime: { value: 0 },
  uTip: { value: new THREE.Color(0xff_ff_ff) },
  uTipMix: { value: 0 },
});

/**
 * A foliage material and its shadow-casting twin. Each card shows one
 * picture of the atlas (`aVar.x`), sways a little (`aVar.y` is its phase),
 * is lit by its soft normal (`aPuff`: out from the crown's heart) so that
 * thousands of flat cards shade as one body, and eases to a plain square in
 * its tile's own tone (`aTile`) as the scene faces you. A `blade` sways
 * from its foot and keeps its picture.
 */
export function foliageMaterial(
  map: THREE.Texture,
  state: FoliageState,
  kind: "blade" | "card",
  puff = 0.82,
): { depth: THREE.MeshDepthMaterial; material: THREE.MeshStandardMaterial } {
  const sway =
    kind === "card"
      ? `
	float swayPhase = aVar.y * 6.2831;
	float gust = sin(uTime * 0.9 + instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23);
	float flutter = sin(uTime * 2.3 + swayPhase + position.x * 3.0);
	transformed.x += (gust * 0.075 + flutter * 0.028) * uSway;
	transformed.y += gust * 0.03 * uSway;
	transformed.z += flutter * 0.1 * (uv.y - 0.3) * uSway;`
      : `
	float swayPhase = aVar.y * 6.2831;
	float gust = sin(uTime * 1.1 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29);
	float flutter = sin(uTime * 2.7 + swayPhase);
	transformed.x += (gust * 0.2 + flutter * 0.06) * uv.y * uv.y * uSway;`;
  const vertex = (shader: { uniforms: object; vertexShader: string }) => {
    Object.assign(shader.uniforms, state);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aTile;\nattribute vec3 aPuff;\nattribute vec2 aVar;\nuniform float uTime;\nuniform float uSway;\nuniform float uPuff;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv.x = (vMapUv.x + aVar.x) / ${PICTURES.toFixed(1)};\n#endif`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>${sway}\n\tvTile = aTile;`,
      )
      .replace(
        "#include <defaultnormal_vertex>",
        `#include <defaultnormal_vertex>\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * aPuff), ${puff.toFixed(3)} * uPuff));`,
      );
  };
  const cut =
    kind === "card"
      ? "mix(texel.a, 1.0, uTidy)"
      : // A blade keeps its outline: it sinks into the floor instead
        "texel.a";
  const material = new THREE.MeshStandardMaterial({
    alphaTest: 0.42,
    map,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTidy;\nuniform vec3 uTip;\nuniform float uTipMix;\nvarying vec3 vTile;",
      )
      .replace(
        "#include <map_fragment>",
        // The picture, its colour freed of the dark fringe a cut-out's edge filters in
        `#ifdef USE_MAP\n\tvec4 texel = texture2D(map, vMapUv);\n\tvec3 painted = texel.rgb / max(texel.a, 0.04);\n\tdiffuseColor *= vec4(mix(painted, vec3(1.0), uTidy), ${cut});\n#endif`,
      )
      .replace(
        "#include <color_fragment>",
        kind === "blade"
          ? "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, uTip, uTipMix * smoothstep(0.42, 0.95, vMapUv.y));\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);"
          : "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vTile, uTidy);",
      )
      .replace(
        "#include <normal_fragment_begin>",
        // Lit the same from both sides: the soft normal is the crown's, not the card's
        THREE.ShaderChunk.normal_fragment_begin.replace(
          "gl_FrontFacing ? 1.0 : - 1.0",
          "1.0",
        ),
      );
  };
  material.customProgramCacheKey = () => `organic-foliage-${kind}-${puff}`;
  const depth = new THREE.MeshDepthMaterial({
    alphaTest: 0.42,
    depthPacking: THREE.RGBADepthPacking,
    map,
  });
  depth.onBeforeCompile = (shader) => {
    vertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTidy;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP\n\tvec4 texel = texture2D(map, vMapUv);\n\tdiffuseColor.a *= ${cut};\n#endif`,
      );
  };
  depth.customProgramCacheKey = () => `organic-foliage-depth-${kind}`;
  return { depth, material };
}

/** One foliage card: where it stands in the crown, and the module it belongs to. */
export interface CardPose {
  /** Its module's middle */
  home: readonly [number, number];
  /** Out from the crown's heart: what it is lit by */
  normal: THREE.Vector3;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  size: number;
  /** Its module's tile tone (linear), which it becomes as the scene faces you */
  tile: THREE.Color;
  /** Its own colour at an angle (linear) */
  tone: THREE.Color;
  variant: number;
}

/** The furthest a card stands sideways from its own module's middle, in modules. */
export const CARD_REACH = 1.4;

const FLAT = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  -Math.PI / 2,
);

/**
 * A crown's cards as one instanced mesh. `turn(k)` moves every card between
 * its place in the crown (0) and lying flat over its own module as a square
 * the module's size (1), along a straight line, so it is never further
 * sideways from its module than where it started.
 */
export class Foliage {
  readonly mesh: THREE.InstancedMesh;
  private readonly from: Float32Array;
  private readonly matrix = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly q0 = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly to: Float32Array;
  constructor(
    readonly poses: readonly CardPose[],
    material: THREE.Material,
    depth: THREE.Material,
    random: () => number,
  ) {
    const count = poses.length;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const tile = new Float32Array(count * 3);
    const puff = new Float32Array(count * 3);
    const variant = new Float32Array(count * 2);
    this.from = new Float32Array(count * 8);
    this.to = new Float32Array(count * 3);
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    this.mesh.count = count;
    for (const [i, pose] of poses.entries()) {
      // Never far sideways from its own module, wherever the crown put it
      const dx = pose.position.x - pose.home[0];
      const dz = pose.position.z - pose.home[1];
      const away = Math.hypot(dx, dz);
      if (away > CARD_REACH) {
        pose.position.x = pose.home[0] + (dx / away) * CARD_REACH;
        pose.position.z = pose.home[1] + (dz / away) * CARD_REACH;
      }
      tile.set([pose.tile.r, pose.tile.g, pose.tile.b], i * 3);
      puff.set([pose.normal.x, pose.normal.y, pose.normal.z], i * 3);
      variant.set([pose.variant, random()], i * 2);
      this.from.set(
        [
          pose.position.x,
          pose.position.y,
          pose.position.z,
          pose.quaternion.x,
          pose.quaternion.y,
          pose.quaternion.z,
          pose.quaternion.w,
          pose.size,
        ],
        i * 8,
      );
      // Flat over its module, a hair above the tile, no two at one height
      this.to.set(
        [pose.home[0], 0.03 + (i % 16) * 0.0004, pose.home[1]],
        i * 3,
      );
      this.mesh.setColorAt(i, pose.tone);
    }
    geometry.setAttribute("aTile", new THREE.InstancedBufferAttribute(tile, 3));
    geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(puff, 3));
    geometry.setAttribute(
      "aVar",
      new THREE.InstancedBufferAttribute(variant, 2),
    );
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.userData.keep = true;
    this.turn(0);
  }
  /** Each card's matrix at `k` (0 in the crown, 1 flat over its module). */
  turn(k: number) {
    const { from, to } = this;
    for (let i = 0; i < this.poses.length; i++) {
      const a = i * 8;
      const b = i * 3;
      this.p.set(
        (from[a] as number) + ((to[b] as number) - (from[a] as number)) * k,
        (from[a + 1] as number) +
          ((to[b + 1] as number) - (from[a + 1] as number)) * k,
        (from[a + 2] as number) +
          ((to[b + 2] as number) - (from[a + 2] as number)) * k,
      );
      this.q0.set(
        from[a + 3] as number,
        from[a + 4] as number,
        from[a + 5] as number,
        from[a + 6] as number,
      );
      this.q.copy(this.q0).slerp(FLAT, k);
      const size = (from[a + 7] as number) + (1 - (from[a + 7] as number)) * k;
      this.s.set(size, size, 1);
      this.matrix.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Where card `i` is at `k`, for checks. */
  at(i: number, k: number, out: THREE.Vector3): THREE.Vector3 {
    const a = i * 8;
    const b = i * 3;
    return out.set(
      (this.from[a] as number) +
        ((this.to[b] as number) - (this.from[a] as number)) * k,
      (this.from[a + 1] as number) +
        ((this.to[b + 1] as number) - (this.from[a + 1] as number)) * k,
      (this.from[a + 2] as number) +
        ((this.to[b + 2] as number) - (this.from[a + 2] as number)) * k,
    );
  }
}

/** A card's turn in the crown: its face along `normal`, its foot-to-tip along `up` as near as may be. */
export function facing(
  normal: THREE.Vector3,
  up: THREE.Vector3,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const z = normal.clone().normalize();
  const x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/**
 * The paving: one flat square per dark module, exactly over it. Its
 * instance colour is the module's tone as the code faces you; `uStone`
 * (1 at an angle) pales it to one of two close stone tones.
 */
export function pavingMaterial(stone: {
  uStone: { value: number };
  uStoneA: { value: THREE.Color };
  uStoneB: { value: THREE.Color };
}): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stone);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aStone;\nvarying float vStone;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n\tvStone = aStone;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uStone;\nuniform vec3 uStoneA;\nuniform vec3 uStoneB;\nvarying float vStone;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, mix(uStoneA, uStoneB, vStone), uStone);",
      );
  };
  material.customProgramCacheKey = () => "organic-paving";
  return material;
}

type Shape =
  | "dot"
  | "flake"
  | "glow"
  | "leaf"
  | "petal"
  | "seed"
  | "soft"
  | "streak";

function sprite(shape: Shape): THREE.CanvasTexture {
  const texture = paintTexture(64, 64, (context) => {
    context.clearRect(0, 0, 64, 64);
    context.fillStyle = "#fff";
    context.strokeStyle = "#fff";
    if (shape === "glow" || shape === "soft") {
      // A light's bright heart in a wide soft halo, or a flake out of focus
      const soft = context.createRadialGradient(32, 32, 0, 32, 32, 31);
      if (shape === "glow") {
        soft.addColorStop(0, "rgba(255,255,255,1)");
        soft.addColorStop(0.16, "rgba(255,255,255,0.95)");
        soft.addColorStop(0.3, "rgba(255,255,255,0.34)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
      } else {
        soft.addColorStop(0, "rgba(255,255,255,0.7)");
        soft.addColorStop(0.55, "rgba(255,255,255,0.5)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
      }
      context.fillStyle = soft;
      context.fillRect(0, 0, 64, 64);
    } else if (shape === "dot" || shape === "flake") {
      const soft = context.createRadialGradient(32, 32, 0, 32, 32, 30);
      soft.addColorStop(0, "rgba(255,255,255,1)");
      soft.addColorStop(
        shape === "flake" ? 0.5 : 0.25,
        "rgba(255,255,255,0.9)",
      );
      soft.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = soft;
      context.fillRect(0, 0, 64, 64);
    } else if (shape === "streak") {
      const fade = context.createLinearGradient(0, 4, 0, 60);
      fade.addColorStop(0, "rgba(255,255,255,0)");
      fade.addColorStop(0.6, "rgba(255,255,255,0.9)");
      fade.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = fade;
      context.fillRect(31, 4, 2.2, 56);
    } else if (shape === "seed") {
      context.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.3;
        context.beginPath();
        context.moveTo(32, 44);
        context.lineTo(32 + Math.cos(a) * 26, 44 + Math.sin(a) * 30);
        context.stroke();
      }
      context.beginPath();
      context.ellipse(32, 50, 2.6, 6, 0, 0, Math.PI * 2);
      context.fill();
    } else if (shape === "petal") {
      context.beginPath();
      context.moveTo(32, 58);
      context.bezierCurveTo(8, 42, 12, 10, 32, 8);
      context.bezierCurveTo(52, 10, 56, 42, 32, 58);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(32, 4);
      context.quadraticCurveTo(58, 30, 32, 60);
      context.quadraticCurveTo(6, 30, 32, 4);
      context.fill();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** An effect the scene can switch off (another season's), whatever the stage fades it to. */
export interface Ambience extends Effect {
  setActive: (active: boolean) => void;
}

/**
 * Calm, sparse things in the air in a box `width` wide and `height` tall
 * over the tile: petals, leaves or seeds that drift down and tumble, snow,
 * or thin rain. Sizes in modules. One draw call; only the time changes.
 */
export function createDrift({
  bottom = 0,
  colours,
  count,
  fall,
  front = false,
  height,
  opacity = 0.9,
  seed = 41,
  shape,
  size,
  spin = 1,
  sway,
  width,
}: {
  bottom?: number;
  colours: readonly number[];
  count: number;
  /** Slowest and fastest fall, modules a second */
  fall: readonly [number, number];
  /** Drawn over everything, as if close to the eye */
  front?: boolean;
  height: number;
  opacity?: number;
  seed?: number;
  shape: Shape;
  size: number;
  /** How fast each one tumbles (0: it keeps upright, as rain does) */
  spin?: number;
  sway: number;
  width: number;
}): Ambience {
  const rand = createRandom(seed);
  const seeds = new Float32Array(count * 4);
  const tints = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    seeds.set(
      [(rand() - 0.5) * width, rand() * height, (rand() - 0.5) * width, rand()],
      i * 4,
    );
    colour.setHex(colours[Math.floor(rand() * colours.length)] as number);
    tints.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3),
  );
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    depthTest: !front,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uBottom: { value: bottom },
      uFall: { value: new THREE.Vector2(fall[0], fall[1]) },
      uHeight: { value: height },
      uMap: { value: sprite(shape) },
      uOpacity: { value: 1 },
      uScale: { value: 1 },
      uSize: { value: size },
      uSpin: { value: spin },
      uStrength: { value: opacity },
      uSway: { value: sway },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      attribute vec3 tint;
      uniform float uTime, uHeight, uBottom, uSize, uScale, uSway, uSpin;
      uniform vec2 uFall;
      varying float vFade;
      varying float vSpin;
      varying vec3 vTint;
      void main() {
        float speed = mix(uFall.x, uFall.y, seed.w);
        float y = mod(seed.y - uTime * speed, uHeight);
        vec3 p = vec3(
          seed.x + sin(uTime * 0.45 + seed.w * 40.0) * uSway,
          uBottom + y,
          seed.z + cos(uTime * 0.33 + seed.w * 23.0) * uSway
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        gl_PointSize = uSize * (0.7 + seed.w * 0.5) * projectionMatrix[1][1] * perspective * uScale;
        vFade = smoothstep(0.0, 0.1, y / uHeight) * (1.0 - smoothstep(0.82, 1.0, y / uHeight));
        vSpin = uSpin * (uTime * (0.5 + seed.w) + seed.w * 6.28);
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity, uStrength;
      varying float vFade;
      varying float vSpin;
      varying vec3 vTint;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float s = sin(vSpin), k = cos(vSpin);
        vec2 r = vec2(k * c.x - s * c.y, s * c.x + k * c.y) + 0.5;
        float a = texture2D(uMap, r).a * uOpacity * uStrength * vFade;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vTint, a);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  if (front) points.renderOrder = 6;
  return ambience(points, material);
}

/**
 * Small warm lights at fixed places (a tree's), each glowing and dimming
 * softly on its own time. `move(k)` lets the scene carry them down with
 * the crown.
 */
export function createTwinkle(
  places: readonly THREE.Vector3[],
  colours: readonly number[],
  size: number,
  halo: boolean | "soft" = false,
): Ambience & { move: (at: (i: number, out: THREE.Vector3) => void) => void } {
  const rand = createRandom(53);
  const count = places.length;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const tints = new Float32Array(count * 3);
  const colour = new THREE.Color();
  for (const [i, place] of places.entries()) {
    positions.set([place.x, place.y, place.z], i * 3);
    seeds[i] = rand();
    colour.setHex(colours[i % colours.length] as number);
    tints.set([colour.r, colour.g, colour.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3));
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: {
      uMap: {
        value: sprite(halo === "soft" ? "soft" : halo ? "glow" : "dot"),
      },
      uOpacity: { value: 1 },
      uScale: { value: 1 },
      uSize: { value: size },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float seed;
      attribute vec3 tint;
      uniform float uTime, uSize, uScale;
      varying float vGlow;
      varying vec3 vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        // Pulled a little towards the eye, so a bough just in front does not hide it
        gl_Position.z -= 0.0015 * gl_Position.w;
        float perspective = projectionMatrix[3][3] == 1.0 ? 1.0 : 1.0 / -mv.z;
        vGlow = 0.62 + 0.38 * sin(uTime * (1.1 + seed * 1.3) + seed * 40.0);
        gl_PointSize = uSize * (0.8 + 0.3 * vGlow) * projectionMatrix[1][1] * perspective * uScale;
        vTint = tint;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vGlow;
      varying vec3 vTint;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vGlow;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vTint, vec3(1.0), 0.35 * a), a);
      }
    `,
  });
  const out = new THREE.Vector3();
  return {
    ...ambience(new THREE.Points(geometry, material), material),
    move(at) {
      for (let i = 0; i < count; i++) {
        at(i, out);
        position.setXYZ(i, out.x, out.y, out.z);
      }
      position.needsUpdate = true;
    },
  };
}

function ambience(
  object: THREE.Points,
  material: THREE.ShaderMaterial,
): Ambience {
  object.frustumCulled = false;
  object.userData.keep = true;
  object.userData.effect = true;
  let active = true;
  let shown = 1;
  const apply = () => {
    object.visible = active && shown > 0.01;
  };
  return {
    object,
    setActive(next) {
      active = next;
      apply();
    },
    setOpacity(opacity) {
      shown = opacity;
      (material.uniforms.uOpacity as { value: number }).value = opacity;
      apply();
    },
    update(time) {
      (material.uniforms.uTime as { value: number }).value = time;
    },
  };
}

/**
 * A knitted band for a base's edge: a pale ground with a row of small
 * stitched diamonds in two colours between two thin lines. It repeats
 * along its length.
 */
export function knitTexture(a: string, b: string): THREE.CanvasTexture {
  const texture = paintTexture(96, 48, (context) => {
    context.fillStyle = "#f7f1e3";
    context.fillRect(0, 0, 96, 48);
    context.fillStyle = a;
    context.fillRect(0, 3, 96, 3);
    context.fillRect(0, 42, 96, 3);
    // Stitches: small squares on a grid, as knitting draws a diamond
    const stitch = (x: number, y: number, colour: string) => {
      context.fillStyle = colour;
      context.fillRect(x * 4 + 0.5, y * 4 + 0.5, 3, 3);
    };
    for (let half = 0; half < 2; half++) {
      const x0 = half * 12;
      const colour = half === 0 ? a : b;
      for (let dy = -3; dy <= 3; dy++) {
        const wide = 3 - Math.abs(dy);
        for (let dx = -wide; dx <= wide; dx++) {
          if (Math.abs(dx) === wide || (dx === 0 && dy === 0)) {
            stitch(x0 + 6 + dx, 6 + dy, colour);
          }
        }
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}
