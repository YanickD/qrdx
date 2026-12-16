import * as THREE from "three";
import { paintTexture } from "./parts";

// Instanced soft cards (petals, leaves, needles, snow) for the scenes built
// of thousands of small pieces (flowers.ts, tree.ts): one InstancedMesh per
// kind and role. Each card has two poses: a tidy one, inside its module's
// square (checked here, and by the top-view test), which it takes as the
// code faces you; and a lush one at an angle, bigger and spilling over its
// neighbours, so a canopy reads as foliage rather than as a grid. The
// vertex shader eases from one to the other with the turn.

const tmp = new THREE.Object3D();
const lushPose = new THREE.Object3D();
const corner = new THREE.Vector3();

/** How a card looks at an angle, from its tidy pose: bigger, moved, drooping. */
export interface LushPose {
  /** Extra droop about the card's own width, in radians */
  droop?: number;
  /** The whole pose at an angle, in place of the other fields (a bough on a tree, far from its module) */
  matrix?: THREE.Matrix4;
  /** Where it moves to at an angle (world units) */
  push?: THREE.Vector3;
  /** Its size at an angle, as a multiple of its tidy size */
  scale: number;
  /** Which picture of an atlas texture it shows (0 by default) */
  variant?: number;
}

/**
 * Lets a card material draw each card at its lush pose at an angle, easing
 * to its tidy pose (the instance matrix) by `tidy.value` (0 at an angle, 1
 * facing you). Apply after flattenAsItFaces (this keeps its edit).
 */
export function lushCards(
  material: THREE.Material,
  tidy: { value: number },
  /**
   * Foliage light at an angle: `lift` brightens the cards' own (scan-safe,
   * dark) tones there, and `puff` turns their normals towards the outside
   * of the plant they sit on (out from its upright axis, `up` of the way
   * up), lit the same from both sides, so thousands of flat cards shade as
   * one soft body. Both ease away as the cards tidy.
   */
  foliage?: {
    /** The texture holds this many pictures side by side; each card shows the one its `variant` names */
    atlas?: number;
    /** The lift left when tidy (1 for none) */
    faced?: number;
    lift: { value: number };
    puff: number;
    up: number;
  },
) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uTidy = tidy;
    const instanced = (chunk: string) =>
      chunk.replaceAll("instanceMatrix", "cardMatrix");
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 lushA;\nattribute vec4 lushB;\nattribute vec4 lushC;\nattribute vec4 lushD;\nattribute float variant;\nuniform float uTidy;",
      )
      .replace(
        "void main() {",
        "void main() {\n#ifdef USE_INSTANCING\n\tmat4 lushMatrix = mat4(lushA, lushB, lushC, lushD);\n\tmat4 cardMatrix = lushMatrix + (instanceMatrix - lushMatrix) * uTidy;\n#endif",
      )
      .replace(
        "#include <defaultnormal_vertex>",
        instanced(THREE.ShaderChunk.defaultnormal_vertex) +
          (foliage
            ? `\n#ifdef USE_INSTANCING\n\tvec3 puffNormal = normalize(normalMatrix * normalize(vec3(cardMatrix[3].x, ${foliage.up.toFixed(3)} * length(cardMatrix[3].xz) + 0.001, cardMatrix[3].z)));\n\ttransformedNormal = normalize(mix(normalize(transformedNormal), puffNormal, ${foliage.puff.toFixed(3)} * (1.0 - uTidy)));\n#endif`
            : ""),
      )
      .replace(
        "#include <project_vertex>",
        instanced(THREE.ShaderChunk.project_vertex),
      )
      .replace(
        "#include <uv_vertex>",
        foliage?.atlas
          ? `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv.x = (vMapUv.x + variant) / ${foliage.atlas.toFixed(1)};\n#endif`
          : "#include <uv_vertex>",
      )
      .replace(
        "#include <worldpos_vertex>",
        instanced(THREE.ShaderChunk.worldpos_vertex),
      );
    if (foliage) {
      shader.uniforms.uLift = foliage.lift;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uLift;\nuniform float uTidy;",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>\n\tdiffuseColor.rgb *= mix(uLift, ${(foliage.faced ?? 1).toFixed(3)}, uTidy);`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          THREE.ShaderChunk.normal_fragment_begin.replace(
            "gl_FrontFacing ? 1.0 : - 1.0",
            "1.0",
          ),
        );
    }
  };
  material.customProgramCacheKey = () =>
    `${previousKey()}|lush-cards${foliage ? `|foliage-${foliage.puff}-${foliage.up}-${foliage.faced ?? 1}-${foliage.atlas ?? 1}` : ""}`;
}

/** The shadow-casting twin of a card material: its alpha cut-out, the same two poses. */
export function cardDepth(
  map: THREE.Texture | null,
  tidy: { value: number },
  /** Pictures side by side in `map` (see lushCards) */
  atlas?: number,
): THREE.MeshDepthMaterial {
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest: 0.5,
  });
  if (atlas) {
    lushCards(depth, tidy, { atlas, lift: { value: 1 }, puff: 0, up: 0 });
  } else {
    lushCards(depth, tidy);
  }
  return depth;
}

/**
 * What a set of cards is for, which the top-view test checks: the top of a
 * dark module (dark tones only), the top of a light one (light tones only),
 * or under a module's bed, out of sight from above (any tone).
 */
export type CardRole = "dark" | "light" | "under";

/**
 * Cards, one InstancedMesh per kind and role: adds a card at a position,
 * tilt and size, inside the module (x0, z0) and below `ceiling`, or nothing
 * if it would reach past them.
 */
export class Cards {
  readonly mesh: THREE.InstancedMesh;
  count = 0;
  /** Cards not placed because they would have reached past their module */
  dropped = 0;
  private readonly colour = new THREE.Color();
  private readonly depth: number;
  private readonly lush: THREE.InstancedBufferAttribute[];
  private readonly variant: THREE.InstancedBufferAttribute;
  constructor(
    material: THREE.Material,
    capacity: number,
    role: CardRole,
    depth?: THREE.Material,
    /** Width over height of the card's picture (a petal or leaf is narrow, a whole blossom round) */
    private readonly aspect = 0.62,
    /**
     * The card's own shape in place of a flat square: from (-0.5, 0) to
     * (0.5, 1) like it, bent only along z, so lying flat it covers the same
     * ground (a bough card curls and folds a little)
     */
    shape?: THREE.BufferGeometry,
  ) {
    // A shaped card lies almost flat when tidy (its bend is for the angle)
    this.depth = shape ? 0.04 : 1;
    const geometry = shape ?? new THREE.PlaneGeometry(1, 1);
    // The card's foot at its origin, so it stands up from where it's put
    if (!shape) geometry.translate(0, 0.5, 0);
    // The lush pose's matrix, a column per attribute
    this.lush = ["lushA", "lushB", "lushC", "lushD"].map((name) => {
      const attribute = new THREE.InstancedBufferAttribute(
        new Float32Array(capacity * 4),
        4,
      );
      geometry.setAttribute(name, attribute);
      return attribute;
    });
    this.variant = new THREE.InstancedBufferAttribute(
      new Float32Array(capacity),
      1,
    );
    geometry.setAttribute("variant", this.variant);
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    if (depth) {
      this.mesh.customDepthMaterial = depth;
    }
    // The lush pose reaches past the tidy one's bounds
    this.mesh.frustumCulled = false;
    // Drawn as they are (not merged), and not cast at by the top-view
    // test's rays: the beds under them carry each module's tone from above
    this.mesh.userData.keep = true;
    this.mesh.userData.decor = true;
    this.mesh.userData.cardRole = role;
  }
  add(
    x0: number,
    z0: number,
    position: THREE.Vector3,
    rotation: THREE.Euler,
    size: number,
    colour: number,
    shade: number,
    ceiling = Number.POSITIVE_INFINITY,
    lush: LushPose = { scale: 1 },
  ) {
    if (this.count >= this.mesh.count) {
      return;
    }
    tmp.position.copy(position);
    tmp.rotation.copy(rotation);
    tmp.scale.set(size * this.aspect, size, this.depth);
    tmp.updateMatrix();
    // Its four corners, seen from above, must lie in the module's square
    for (const [u, v] of [
      [-0.5, 0],
      [0.5, 0],
      [-0.5, 1],
      [0.5, 1],
    ]) {
      corner.set(u, v, 0).applyMatrix4(tmp.matrix);
      if (
        corner.x < x0 + 0.004 ||
        corner.x > x0 + 0.996 ||
        corner.z < z0 + 0.004 ||
        corner.z > z0 + 0.996 ||
        corner.y > ceiling
      ) {
        this.dropped += 1;
        return;
      }
    }
    this.mesh.setMatrixAt(this.count, tmp.matrix);
    lushPose.position.copy(position);
    if (lush.push) lushPose.position.add(lush.push);
    lushPose.rotation.copy(rotation);
    if (lush.droop) lushPose.rotation.x += lush.droop;
    lushPose.scale.set(size * this.aspect * lush.scale, size * lush.scale, 1);
    lushPose.updateMatrix();
    const e = (lush.matrix ?? lushPose.matrix).elements;
    for (let column = 0; column < 4; column++) {
      (this.lush[column] as THREE.InstancedBufferAttribute).setXYZW(
        this.count,
        e[column * 4] as number,
        e[column * 4 + 1] as number,
        e[column * 4 + 2] as number,
        e[column * 4 + 3] as number,
      );
    }
    this.variant.setX(this.count, lush.variant ?? 0);
    this.colour.setHex(colour).multiplyScalar(shade);
    this.mesh.setColorAt(this.count, this.colour);
    this.count += 1;
  }
  finish() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
    for (const attribute of this.lush) attribute.needsUpdate = true;
    this.variant.needsUpdate = true;
    this.mesh.computeBoundingBox();
    this.mesh.computeBoundingSphere();
  }
}

/** A card's shape, white with soft shading, its outline in the alpha. */
export function cardTexture(
  kind:
    | "petal"
    | "leaf"
    | "needle"
    | "snow"
    | "bloom"
    | "cluster"
    | "bauble"
    | "bough",
  pale = false,
): THREE.CanvasTexture {
  if (kind === "bough") {
    return boughTexture();
  }
  const texture = paintTexture(64, 64, (context) => {
    context.clearRect(0, 0, 64, 64);
    const shade = context.createLinearGradient(0, 64, 0, 0);
    shade.addColorStop(0, pale ? "#ececec" : "#cfcfcf");
    shade.addColorStop(1, "#ffffff");
    context.fillStyle = shade;
    context.beginPath();
    if (kind === "needle") {
      // A sprig: a stem with needles both sides, fanning out to its tip
      context.strokeStyle = shade;
      context.lineCap = "round";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(32, 63);
      context.lineTo(32, 4);
      for (let i = 0; i < 9; i++) {
        const y = 58 - i * 6.2;
        const reach = 22 - i * 1.6;
        context.moveTo(32, y);
        context.lineTo(32 - reach, y - 9);
        context.moveTo(32, y);
        context.lineTo(32 + reach, y - 9);
      }
      context.stroke();
      return;
    }
    if (kind === "snow") {
      // A soft clump: overlapping rounds
      for (const [x, y, r] of [
        [32, 40, 22],
        [18, 30, 14],
        [46, 30, 14],
        [32, 18, 15],
      ] as const) {
        context.moveTo(x + r, y);
        context.arc(x, y, r, 0, Math.PI * 2);
      }
      context.fill();
      return;
    }
    if (kind === "bauble") {
      // A glossy ball, lit from the upper left, with a small cap on top
      const ball = context.createRadialGradient(24, 28, 2, 32, 36, 24);
      ball.addColorStop(0, "#ffffff");
      ball.addColorStop(0.25, "#e8e8e8");
      ball.addColorStop(1, "#6a6a6a");
      context.fillStyle = ball;
      context.beginPath();
      context.arc(32, 36, 24, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#d8d0b8";
      context.fillRect(28, 8, 8, 6);
      return;
    }
    if (kind === "bloom") {
      // A whole open blossom seen from its face: six rounded petals, each
      // lighter at its tip, round a darker heart
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        context.save();
        context.translate(32, 32);
        context.rotate(a);
        const petal = context.createLinearGradient(0, 0, 0, -30);
        petal.addColorStop(0, "#c8c8c8");
        petal.addColorStop(1, "#ffffff");
        context.fillStyle = petal;
        context.beginPath();
        context.ellipse(0, -16, 9.5, 15, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
      context.fillStyle = "#8a8a8a";
      context.beginPath();
      context.arc(32, 32, 6, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (kind === "cluster") {
      // A round head of small four-petal florets, packed close
      let seed = 3;
      const random = () => {
        seed = (seed * 16_807) % 2_147_483_647;
        return seed / 2_147_483_647;
      };
      for (let k = 0; k < 26; k++) {
        const a = random() * Math.PI * 2;
        const d = Math.sqrt(random()) * 22;
        const x = 32 + Math.cos(a) * d;
        const y = 32 + Math.sin(a) * d;
        const tone = Math.round(200 + 55 * (1 - d / 22));
        context.fillStyle = `rgb(${tone},${tone},${tone})`;
        for (let p = 0; p < 4; p++) {
          const b = (p / 4) * Math.PI * 2 + a;
          context.beginPath();
          context.ellipse(
            x + Math.cos(b) * 3.2,
            y + Math.sin(b) * 3.2,
            3.4,
            2.4,
            b,
            0,
            Math.PI * 2,
          );
          context.fill();
        }
      }
      return;
    }
    if (kind === "petal") {
      // A rounded petal, narrow at its foot
      context.moveTo(32, 62);
      context.bezierCurveTo(4, 44, 6, 6, 32, 3);
      context.bezierCurveTo(58, 6, 60, 44, 32, 62);
    } else {
      // A pointed leaf with a midrib
      context.moveTo(32, 63);
      context.bezierCurveTo(6, 40, 12, 12, 32, 1);
      context.bezierCurveTo(52, 12, 58, 40, 32, 63);
    }
    context.fill();
    if (kind === "leaf") {
      context.strokeStyle = "rgba(0,0,0,0.25)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(32, 62);
      context.lineTo(32, 6);
      context.stroke();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * A fir bough, painted: a stem with side twigs, every one dense with
 * needles in many greys (the card's colour tints them), darker towards its
 * foot and between the needles, lighter at the tips. Its outline is in the
 * alpha; a solid darker body under the needles keeps it whole when small.
 */
function boughTexture(): THREE.CanvasTexture {
  const S = 256;
  const texture = paintTexture(S * 2, S, (context) => {
    context.clearRect(0, 0, S * 2, S);
    for (const picture of [0, 1]) {
      context.save();
      context.translate(picture * S, 0);
      // The second picture: a shorter, broader spray
      const pairs = picture === 0 ? 9 : 6;
      const gap = picture === 0 ? 25 : 34;
      const splay = picture === 0 ? 0.8 : 1.02;
      let seed = picture === 0 ? 11 : 29;
      const random = () => {
        seed = (seed * 16_807) % 2_147_483_647;
        return seed / 2_147_483_647;
      };
      context.lineCap = "round";
      // The twigs: the stem, then pairs of side twigs, shorter towards the
      // tip, each a spike of its own so the card's edge is jagged
      const twigs: { x0: number; y0: number; x1: number; y1: number }[] = [
        { x0: 128, y0: 254, x1: 128, y1: 12 },
      ];
      for (let i = 0; i < pairs; i++) {
        const y = 240 - i * gap;
        const reach =
          (picture === 0 ? 116 : 124) - i * (picture === 0 ? 10.5 : 15);
        for (const side of [-1, 1]) {
          const lean = splay + random() * 0.28;
          const long = reach * (0.86 + random() * 0.2);
          twigs.push({
            x0: 128,
            y0: y,
            x1: 128 + side * long * Math.sin(lean),
            y1: y - long * Math.cos(lean),
          });
        }
      }
      // Each twig's body under its needles: a dark tapering spike
      context.fillStyle = "#666666";
      for (const [index, t] of twigs.entries()) {
        const dx = t.x1 - t.x0;
        const dy = t.y1 - t.y0;
        const length = Math.hypot(dx, dy);
        const wide = index === 0 ? 13 : 9;
        const nx = (-dy / length) * wide;
        const ny = (dx / length) * wide;
        context.beginPath();
        context.moveTo(t.x0 + nx, t.y0 + ny);
        context.lineTo(t.x1, t.y1);
        context.lineTo(t.x0 - nx, t.y0 - ny);
        context.fill();
      }
      // Needles, two passes: a darker under layer, then lighter ones over it;
      // lighter towards each twig's tip and up the bough
      for (const pass of [0, 1]) {
        for (const [index, t] of twigs.entries()) {
          const dx = t.x1 - t.x0;
          const dy = t.y1 - t.y0;
          const length = Math.hypot(dx, dy);
          const along = Math.atan2(dy, dx);
          const count = Math.round(length / (pass === 0 ? 3 : 4.2));
          for (let k = 0; k <= count; k++) {
            const f = k / count;
            const x = t.x0 + dx * f;
            const y = t.y0 + dy * f;
            for (const side of [-1, 1]) {
              const angle = along + side * (0.5 + random() * 0.45);
              const needle =
                (index === 0 ? 15 : 13) *
                (0.7 + random() * 0.6) *
                (1 - 0.45 * f);
              const height = 1 - y / S;
              const tone = Math.round(
                (pass === 0 ? 100 : 140) +
                  height * 50 +
                  f * 40 +
                  random() * (pass === 0 ? 30 : 33),
              );
              context.strokeStyle = `rgb(${tone},${tone},${tone})`;
              context.lineWidth = pass === 0 ? 4.2 : 2.6;
              context.beginPath();
              context.moveTo(x, y);
              context.lineTo(
                x + Math.cos(angle) * needle,
                y + Math.sin(angle) * needle,
              );
              context.stroke();
            }
          }
        }
      }
      context.restore();
    }
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * A bough card's shape: its length curls down towards the tip and its two
 * halves fold back from the stem, moved along z only (see Cards).
 */
export function boughShape(curl = 0.16, fold = 0.1): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 2, 4);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    position.setZ(i, -curl * y * y - fold * Math.abs(x) * 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}
