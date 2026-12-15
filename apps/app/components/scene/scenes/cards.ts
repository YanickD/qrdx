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
  /** Where it moves to at an angle (world units) */
  push?: THREE.Vector3;
  /** Its size at an angle, as a multiple of its tidy size */
  scale: number;
}

/**
 * Lets a card material draw each card at its lush pose at an angle, easing
 * to its tidy pose (the instance matrix) by `tidy.value` (0 at an angle, 1
 * facing you). Apply after flattenAsItFaces (this keeps its edit).
 */
export function lushCards(material: THREE.Material, tidy: { value: number }) {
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
        "#include <common>\nattribute vec4 lushA;\nattribute vec4 lushB;\nattribute vec4 lushC;\nattribute vec4 lushD;\nuniform float uTidy;",
      )
      .replace(
        "void main() {",
        "void main() {\n#ifdef USE_INSTANCING\n\tmat4 lushMatrix = mat4(lushA, lushB, lushC, lushD);\n\tmat4 cardMatrix = lushMatrix + (instanceMatrix - lushMatrix) * uTidy;\n#endif",
      )
      .replace(
        "#include <defaultnormal_vertex>",
        instanced(THREE.ShaderChunk.defaultnormal_vertex),
      )
      .replace(
        "#include <project_vertex>",
        instanced(THREE.ShaderChunk.project_vertex),
      )
      .replace(
        "#include <worldpos_vertex>",
        instanced(THREE.ShaderChunk.worldpos_vertex),
      );
  };
  material.customProgramCacheKey = () => `${previousKey()}|lush-cards`;
}

/** The shadow-casting twin of a card material: its alpha cut-out, the same two poses. */
export function cardDepth(
  map: THREE.Texture | null,
  tidy: { value: number },
): THREE.MeshDepthMaterial {
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest: 0.5,
  });
  lushCards(depth, tidy);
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
  private readonly lush: THREE.InstancedBufferAttribute[];
  constructor(
    material: THREE.Material,
    capacity: number,
    role: CardRole,
    depth?: THREE.Material,
    /** Width over height of the card's picture (a petal or leaf is narrow, a whole blossom round) */
    private readonly aspect = 0.62,
  ) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    // The card's foot at its origin, so it stands up from where it's put
    geometry.translate(0, 0.5, 0);
    // The lush pose's matrix, a column per attribute
    this.lush = ["lushA", "lushB", "lushC", "lushD"].map((name) => {
      const attribute = new THREE.InstancedBufferAttribute(
        new Float32Array(capacity * 4),
        4,
      );
      geometry.setAttribute(name, attribute);
      return attribute;
    });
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
    tmp.scale.set(size * this.aspect, size, 1);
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
    const e = lushPose.matrix.elements;
    for (let column = 0; column < 4; column++) {
      (this.lush[column] as THREE.InstancedBufferAttribute).setXYZW(
        this.count,
        e[column * 4] as number,
        e[column * 4 + 1] as number,
        e[column * 4 + 2] as number,
        e[column * 4 + 3] as number,
      );
    }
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
    this.mesh.computeBoundingBox();
    this.mesh.computeBoundingSphere();
  }
}

/** A card's shape, white with soft shading, its outline in the alpha. */
export function cardTexture(
  kind: "petal" | "leaf" | "needle" | "snow" | "bloom" | "cluster" | "bauble",
  pale = false,
): THREE.CanvasTexture {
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
