import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { LightId, SkyId } from "./catalog";
import { createSky, createSnowfall, type Effect } from "./effects";
import { LIGHT_PRESETS } from "./lights";
import { getSceneMatrix, QUIET_ZONE } from "./matrix";
import { mergeByMaterial } from "./merge";
import { partitionDark } from "./partition";
import { createRandom, seedFrom } from "./random";
import type { SceneDefinition } from "./scenes/types";

const DEG = Math.PI / 180;
/** The faced view's field of view just before it turns orthographic. */
const FACED_FOV = 1.2;
/** The most device pixels per CSS pixel the stage draws (cost vs crispness). */
const MAX_PIXEL_RATIO = 2;

/** A rectangle on the canvas, in CSS pixels from its top-left corner. */
export interface FrameRect {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface Stage {
  /** True when frames change over time (snow, smoke, twinkle): keep drawing */
  readonly animated: boolean;
  /** Parts drawn, one per block (for checks) */
  readonly blockCount: number;
  dispose: () => void;
  /** Draws a frame; `time` in seconds moves the snow and lights */
  render: (time: number) => void;
  resize: () => void;
  /**
   * Where on the canvas the scene sits (the rest is backdrop): the page
   * keeps it clear of the control bar. `faced` is where the code goes when
   * it faces you (clear of the cookie banner too); the view eases from one
   * to the other as it turns. Null for the whole canvas.
   */
  setFrame: (frame: FrameRect | null, faced?: FrameRect | null) => void;
  /** 0 = at an angle, 1 = facing the viewer (the readable code) */
  setTurn: (turn: number) => void;
  /** Colour, light and sky: no rebuild (a new frame or scene builds a new stage) */
  setOptions: (options: { colour: string; light: LightId; sky: SkyId }) => void;
  /**
   * Draws the current view once at `width` × `height` pixels, filling the
   * picture, and returns it as a PNG data URL (for downloads); the canvas
   * keeps its size.
   */
  snapshot: (width: number, height: number, time?: number) => string;
}

export interface StageOptions {
  /** The scene's colour, frame, light and sky (catalog.ts); hero scenes only */
  choice?: { colour: string; frame: string; light: LightId; sky: SkyId };
  link: string;
  /** False for reduced motion: no falling snow, smoke or twinkle */
  motion?: boolean;
  scene: SceneDefinition;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (from: number, to: number, t: number) => {
  const x = clamp01((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};

export function createStage(
  canvas: HTMLCanvasElement,
  { choice, link, motion = true, scene: definition }: StageOptions,
): Stage {
  const matrix = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const blocks = partitionDark(matrix.dark, definition.limits, rand);
  const half = matrix.size / 2 + QUIET_ZONE;
  const hero = definition.hero;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !hero,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = hero?.exposure ?? 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  // A light, warm backdrop: a gentle gradient, top of the frame to the foot
  scene.background = createBackdrop(definition.sky.top, definition.sky.horizon);
  let pmrem: THREE.PMREMGenerator | null = null;
  if (hero && hero.environment > 0) {
    pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = hero.environment;
  }

  const camera = new THREE.PerspectiveCamera(definition.angled.fov, 1, 0.1, 10);
  // Fully faced, the view is truly orthographic: upright faces (walls, lit
  // windows) have no width at all, even at the frame's edge
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  let eye: THREE.Camera = camera;

  const hemisphere = new THREE.HemisphereLight(
    definition.hemisphere.sky,
    definition.hemisphere.bounce,
    definition.hemisphere.intensity,
  );
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(
    definition.sun.color,
    definition.sun.intensity,
  );
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun, sun.target);

  if (!hero) {
    scene.add(createGround(definition.ground, half));
    if (definition.bed !== undefined) {
      scene.add(createBed(matrix.dark, definition.bed));
    }
  }
  const built = definition.build({
    choice: choice && {
      colour: choice.colour,
      frame: choice.frame,
      light: choice.light,
    },
    blocks,
    dark: matrix.dark,
    motion,
    rand,
    size: matrix.size,
  });
  // Many small parts draw as one mesh per material
  const parts = hero ? mergeByMaterial(built) : built;
  scene.add(parts);
  const onTurn = parts.userData.onTurn as
    | ((t: number, layers?: Record<string, THREE.Object3D>) => void)
    | undefined;
  /** The scene's layers as drawn (merged), for it to move as it turns */
  const layers = parts.userData.layers as
    | Record<string, THREE.Object3D>
    | undefined;
  const onFrame = parts.userData.onFrame as
    | ((time: number) => void)
    | undefined;
  const effects: Effect[] = [...((parts.userData.effects as Effect[]) ?? [])];

  // What an angled view keeps in frame
  const reach =
    (parts.userData.radius as number | undefined) ?? half * Math.SQRT2;
  const framePoints: THREE.Vector3[] =
    (parts.userData.framePoints as THREE.Vector3[] | undefined) ??
    boxCorners(new THREE.Box3().setFromObject(parts));
  Object.assign(sun.shadow.camera, {
    left: -reach * 1.05,
    right: reach * 1.05,
    top: reach * 1.05,
    bottom: -reach * 1.05,
    near: 1,
    far: 260,
  });

  // The air: a hero scene's sky (snow, petals, leaves, fireflies), swapped
  // by setOptions; an older scene's own snow
  let skyEffect: Effect | null = null;
  const setSky = (sky: SkyId) => {
    if (skyEffect) {
      scene.remove(skyEffect.object);
      skyEffect.object.geometry.dispose();
      (skyEffect.object.material as THREE.Material).dispose();
      effects.splice(effects.indexOf(skyEffect), 1);
      skyEffect = null;
    }
    if (!motion || sky === "none") {
      return;
    }
    skyEffect = createSky(sky, {
      width: reach * 2.2,
      height: reach * 1.5,
      bottom: -1,
    });
    scene.add(skyEffect.object);
    effects.push(skyEffect);
  };
  if (hero && choice) {
    setSky(choice.sky);
  }
  const snowCount = motion && !hero ? definition.snow : 0;
  if (snowCount > 0) {
    const fall = createSnowfall({
      count: snowCount,
      width: reach * 2.6,
      height: reach * 1.4,
      bottom: -2,
    });
    scene.add(fall.object);
    effects.push(fall);
  }

  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  let renderPass: RenderPass | null = null;
  let ao: GTAOPass | null = null;
  if (hero) {
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    composer = new EffectComposer(renderer, target);
    renderPass = new RenderPass(scene, camera);
    bloom = new UnrealBloomPass(
      new THREE.Vector2(1, 1),
      hero.bloom.strength,
      hero.bloom.radius,
      hero.bloom.threshold,
    );
    composer.addPass(renderPass);
    if (hero.ao) {
      ao = new GTAOPass(scene, camera, 1, 1);
      ao.updateGtaoMaterial({
        radius: hero.ao.radius,
        distanceExponent: 1.6,
        thickness: 1.2,
        scale: 1,
        samples: 12,
      });
      composer.addPass(ao);
    }
    // A tight glow round each light: the widest blur levels, summed over a
    // few hundred windows, would lay a warm haze over the whole scene
    bloom.compositeMaterial.uniforms.bloomFactors.value = [
      1, 0.55, 0.22, 0.06, 0.015,
    ];
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  let preset = LIGHT_PRESETS[choice?.light ?? "night"];
  const angledSun = new THREE.Color();
  const facedSun = new THREE.Color();
  const angledSky = new THREE.Color();
  const facedSky = new THREE.Color();
  const applyPreset = () => {
    angledSun.setHex(preset.sun.color);
    facedSun.setHex(preset.faced.sunColor);
    angledSky.setHex(preset.sky.color);
    facedSky.setHex(preset.faced.skyColor);
    hemisphere.groundColor.setHex(preset.sky.ground);
    renderer.toneMappingExposure = preset.exposure;
    sun.shadow.radius = preset.shadowSoftness;
    if (hero) {
      (scene.background as THREE.Texture | null)?.dispose();
      scene.background = createBackdrop(
        preset.backdrop.top,
        preset.backdrop.bottom,
      );
    }
    if (bloom) {
      bloom.threshold = preset.bloom.threshold;
      bloom.radius = preset.bloom.radius;
    }
  };
  const sunColor = new THREE.Color(definition.sun.color);
  const white = new THREE.Color(0xff_ff_ff);
  let turn = 0;
  let frame: FrameRect | null = null;
  let facedFrame: FrameRect | null = null;
  let viewport = { width: 1, height: 1 };
  /** The scene's place on the drawing (fractions), and its aspect */
  const placeOf = () => {
    const { width, height } = viewport;
    const whole = { x: 0, y: 0, width, height };
    const from = frame ?? whole;
    const to = facedFrame ?? from;
    const k = turn * turn * (3 - 2 * turn);
    const rect = {
      x: lerp(from.x, to.x, k),
      y: lerp(from.y, to.y, k),
      width: lerp(from.width, to.width, k),
      height: lerp(from.height, to.height, k),
    };
    return {
      aspect: rect.width / Math.max(1, rect.height),
      sx: rect.width / width,
      sy: rect.height / height,
      tx: ((rect.x + rect.width / 2) / width) * 2 - 1,
      ty: 1 - ((rect.y + rect.height / 2) / height) * 2,
    };
  };
  // Squeezes a projection into the frame rectangle (clip space)
  const shift = new THREE.Matrix4();
  const aim = (target: THREE.Camera, place: ReturnType<typeof placeOf>) => {
    shift.set(
      place.sx,
      0,
      0,
      place.tx,
      0,
      place.sy,
      0,
      place.ty,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    );
    target.projectionMatrix.premultiply(shift);
    target.projectionMatrixInverse.copy(target.projectionMatrix).invert();
  };

  const angledView = angledFit(definition, framePoints);
  /** Facing you, the view shows the whole tile with its frame */
  const faceRadius = (parts.userData.faceRadius as number | undefined) ?? half;
  if (hero) {
    applyPreset();
  }

  const applyTurn = () => {
    const t = turn;
    const place = placeOf();
    const { aspect } = place;
    const { angled } = definition;
    // The perspective flattens late, so the scene keeps its depth while it turns
    const fov = Math.exp(
      lerp(Math.log(angled.fov), Math.log(FACED_FOV), t ** 1.6),
    );
    // On a tall, narrow frame (a phone) the base may run off the sides a
    // little, so the village itself is larger
    const angledRadius = hero
      ? angledView.radius(aspect) * (aspect < 0.9 ? 0.86 : 1)
      : half * angled.zoom;
    const radius = lerp(angledRadius, faceRadius, t);
    const pitch = lerp(angled.pitch, 90, t);
    const yaw = lerp(angled.yaw, 0, t);
    const tanV = Math.tan((fov / 2) * DEG);
    const distance = radius / Math.min(tanV, tanV * aspect);
    camera.fov = fov;
    camera.aspect = aspect;
    camera.rotation.set(-pitch * DEG, yaw * DEG, 0, "YXZ");
    const view = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    const target = hero
      ? angledView.target.clone().lerp(new THREE.Vector3(0, 0, 0), t)
      : new THREE.Vector3(0, lerp(angled.targetY, 0, t), 0);
    camera.position.copy(target).addScaledVector(view, -distance);
    camera.near = Math.max(0.1, distance - reach * 3);
    camera.far = distance + reach * 4;
    camera.updateProjectionMatrix();
    aim(camera, place);
    if (t >= 0.999) {
      const w = aspect >= 1 ? radius * aspect : radius;
      const h = aspect >= 1 ? radius : radius / aspect;
      Object.assign(flat, { left: -w, right: w, top: h, bottom: -h });
      flat.near = camera.near;
      flat.far = camera.far;
      flat.position.copy(camera.position);
      flat.quaternion.copy(camera.quaternion);
      flat.updateProjectionMatrix();
      aim(flat, place);
      eye = flat;
    } else {
      eye = camera;
    }
    if (renderPass) {
      renderPass.camera = eye;
    }
    if (ao && hero?.ao) {
      // Gone well before the view turns orthographic (the pass stays on the
      // perspective camera)
      ao.blendIntensity = hero.ao.intensity * (1 - smooth(0.25, 0.65, t));
      ao.enabled = ao.blendIntensity > 0.01;
    }

    // The sun climbs overhead, so no shadow falls on a light module
    const elevation =
      lerp(hero ? preset.sun.elevation : definition.sun.elevation, 90, t) * DEG;
    if (hero) {
      // The mood eases into a top light bright enough to read the code
      const k = smooth(0.2, 0.95, t);
      sun.color.copy(angledSun).lerp(facedSun, k);
      hemisphere.color.copy(angledSky).lerp(facedSky, k);
      sun.intensity = lerp(preset.sun.intensity, preset.faced.sun, k);
      hemisphere.intensity = lerp(preset.sky.intensity, preset.faced.sky, k);
      scene.environmentIntensity = lerp(
        preset.environment,
        preset.faced.environment,
        k,
      );
    } else {
      sun.color.copy(sunColor).lerp(white, t);
      const dim = lerp(definition.angledLight ?? 1, 1, t);
      hemisphere.intensity =
        (definition.hemisphere.intensity +
          definition.sun.intensity * (1 - Math.sin(elevation)) * 0.8) *
        dim;
      sun.intensity = definition.sun.intensity * dim;
    }
    const azimuth = (hero ? preset.sun.azimuth : definition.sun.azimuth) * DEG;
    sun.position.set(
      Math.cos(elevation) * Math.sin(azimuth) * 120,
      Math.sin(elevation) * 120,
      Math.cos(elevation) * Math.cos(azimuth) * 120,
    );
    onTurn?.(t, layers);
    // Snow and smoke clear away and the glow settles as it faces you
    const left = 1 - smooth(0.15, 0.7, t);
    for (const effect of effects) {
      effect.setOpacity(left);
    }
    if (bloom && hero) {
      bloom.strength = preset.bloom.strength * (1 - smooth(0.45, 0.9, t));
      bloom.enabled = bloom.strength > 0.001;
    }
  };

  /** Point sprites are sized in world units: half the drawing's height in pixels */
  const scaleEffects = (pixels: number) => {
    for (const effect of effects) {
      const material = effect.object.material as THREE.ShaderMaterial;
      material.uniforms.uScale.value = pixels / 2;
    }
  };

  const setSize = (width: number, height: number, ratio: number) => {
    viewport = { width, height };
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer?.setPixelRatio(ratio);
    composer?.setSize(width, height);
    scaleEffects(height * ratio);
  };

  const draw = () => {
    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, eye);
    }
  };

  const resize = () => {
    pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    setSize(
      Math.max(1, canvas.clientWidth),
      Math.max(1, canvas.clientHeight),
      pixelRatio,
    );
    applyTurn();
  };
  resize();

  const tick = (time: number) => {
    if (motion) {
      onFrame?.(time);
    }
    for (const effect of effects) {
      effect.update(time);
    }
  };

  return {
    animated: motion && (effects.length > 0 || onFrame !== undefined),
    blockCount: blocks.length,
    snapshot(width, height, time = 0) {
      const previous = { ...viewport };
      const previousFrame = frame;
      const previousFaced = facedFrame;
      frame = null;
      facedFrame = null;
      setSize(width, height, 1);
      applyTurn();
      tick(time);
      draw();
      const url = canvas.toDataURL("image/png");
      frame = previousFrame;
      facedFrame = previousFaced;
      setSize(previous.width, previous.height, pixelRatio);
      applyTurn();
      draw();
      return url;
    },
    setOptions(options) {
      preset = LIGHT_PRESETS[options.light];
      applyPreset();
      (
        parts.userData.applyOptions as
          | ((o: { colour: string; light: LightId }) => void)
          | undefined
      )?.({ colour: options.colour, light: options.light });
      setSky(options.sky);
      scaleEffects(viewport.height * pixelRatio);
      applyTurn();
    },
    setFrame(next, faced) {
      const usable = (rect?: FrameRect | null) =>
        rect && rect.width > 0 && rect.height > 0 ? rect : null;
      frame = usable(next);
      facedFrame = usable(faced);
      setSize(viewport.width, viewport.height, pixelRatio);
      applyTurn();
    },
    setTurn(next) {
      turn = clamp01(next);
      applyTurn();
    },
    render(time) {
      tick(time);
      draw();
    },
    resize,
    dispose() {
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          for (const material of materials) {
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) {
                value.dispose();
              }
            }
            material.dispose();
          }
        }
      });
      (scene.background as THREE.Texture | null)?.dispose();
      scene.environment?.dispose();
      pmrem?.dispose();
      composer?.dispose();
      renderer.dispose();
    },
  };
}

function boxCorners(box: THREE.Box3): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        points.push(new THREE.Vector3(x, y, z));
      }
    }
  }
  return points;
}

/**
 * The angled view's aim and reach: the point it looks at (the middle of
 * what it must show) and, for a frame's aspect, the half-height at that
 * point that keeps every frame point in view with a small margin.
 */
function angledFit(definition: SceneDefinition, points: THREE.Vector3[]) {
  const { fov, pitch, yaw } = definition.angled;
  const rotation = new THREE.Euler(-pitch * DEG, yaw * DEG, 0, "YXZ");
  const inverse = new THREE.Quaternion().setFromEuler(rotation).invert();
  const local = points.map((p) => p.clone().applyQuaternion(inverse));
  const tanV = Math.tan((fov / 2) * DEG);
  // Aim at the middle of the points as seen along the view
  const xs = local.map((p) => p.x);
  const ys = local.map((p) => p.y);
  const zs = local.map((p) => p.z);
  const mid = new THREE.Vector3(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  );
  const target = mid
    .clone()
    .applyQuaternion(new THREE.Quaternion().setFromEuler(rotation));
  const centred = local.map((p) => p.clone().sub(mid));
  return {
    target,
    radius(aspect: number) {
      const tanH = tanV * aspect;
      let distance = 0;
      for (const p of centred) {
        distance = Math.max(
          distance,
          p.z + Math.abs(p.x) / tanH,
          p.z + Math.abs(p.y) / tanV,
        );
      }
      // The stage turns a distance back into a half-height at the target
      return distance * Math.min(tanV, tanH) * 1.04;
    },
  };
}

/** A vertical gradient behind the scene, top of the frame to the bottom. */
function createBackdrop(top: number, bottom: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, `#${new THREE.Color(top).getHexString()}`);
    gradient.addColorStop(1, `#${new THREE.Color(bottom).getHexString()}`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The light ground under an older scene (no base of its own). */
function createGround(color: number, half: number): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 10, half * 10),
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/**
 * The bed: a flat dark mask exactly on the dark modules, just above the
 * ground, under the parts, so seams between parts read dark from above.
 */
function createBed(
  dark: readonly (readonly boolean[])[],
  color: number,
): THREE.Mesh {
  const size = dark.length;
  const positions: number[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!dark[y][x]) {
        continue;
      }
      const x0 = x - size / 2;
      const z0 = y - size / 2;
      const x1 = x0 + 1;
      const z1 = z0 + 1;
      positions.push(x0, 0, z0, x0, 0, z1, x1, 0, z1);
      positions.push(x0, 0, z0, x1, 0, z1, x1, 0, z0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  const bed = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  bed.position.y = 0.004;
  bed.receiveShadow = true;
  return bed;
}
