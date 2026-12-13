import * as THREE from "three";
import { getSceneMatrix, QUIET_ZONE } from "./matrix";
import { partitionDark } from "./partition";
import { createRandom, seedFrom } from "./random";
import type { SceneDefinition } from "./scenes/types";

const DEG = Math.PI / 180;
/** The faced view's field of view: narrow enough to read as flat. */
const FACED_FOV = 1.2;

export interface Stage {
  /** True when frames change over time (falling snow): keep drawing */
  readonly animated: boolean;
  /** Parts drawn, one per block (for checks) */
  readonly blockCount: number;
  dispose: () => void;
  /** Draws a frame; `time` in seconds moves the snow */
  render: (time: number) => void;
  resize: () => void;
  /** 0 = at an angle, 1 = facing the viewer (the readable code) */
  setTurn: (turn: number) => void;
  /**
   * Draws the current view once at `width` × `height` pixels and returns it
   * as a PNG data URL (for downloads); the canvas keeps its size.
   */
  snapshot: (width: number, height: number, time?: number) => string;
}

export interface StageOptions {
  link: string;
  /** False for reduced motion: no falling snow */
  motion?: boolean;
  scene: SceneDefinition;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function createStage(
  canvas: HTMLCanvasElement,
  { link, motion = true, scene: definition }: StageOptions,
): Stage {
  const matrix = getSceneMatrix(link);
  const rand = createRandom(seedFrom(`${definition.id}:${link}`));
  const blocks = partitionDark(matrix.dark, definition.limits, rand);
  const half = matrix.size / 2 + QUIET_ZONE;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  // A soft sky behind the scene; fog melts the far ground into its horizon
  scene.background = createSky(definition.sky.top, definition.sky.horizon);
  const fog = new THREE.Fog(definition.sky.horizon, 10, 20);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(definition.angled.fov, 1, 0.1, 10);
  // Fully faced, the view is truly orthographic: upright faces (walls, lit
  // windows, page edges) have no width at all, even at the frame's edge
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
  const reach = half * 1.6;
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: 200,
  });
  sun.shadow.radius = 4;
  sun.shadow.blurSamples = 12;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  scene.add(createGround(definition.ground, half, definition.groundMap?.()));
  scene.add(createBed(matrix.dark, definition.bed));
  const parts = definition.build({
    blocks,
    dark: matrix.dark,
    rand,
    size: matrix.size,
  });
  scene.add(parts);
  const snow =
    motion && definition.snow > 0 ? createSnow(definition.snow, half) : null;
  if (snow) {
    scene.add(snow.points);
  }

  const sunColor = new THREE.Color(definition.sun.color);
  const white = new THREE.Color(0xff_ff_ff);
  let turn = 0;
  const applyTurn = () => {
    const t = turn;
    const { angled } = definition;
    // The perspective flattens late, so the scene keeps its depth while it turns
    const fov = Math.exp(
      lerp(Math.log(angled.fov), Math.log(FACED_FOV), t ** 1.6),
    );
    const radius = lerp(half * angled.zoom, half * 1.0, t);
    const pitch = lerp(angled.pitch, 90, t);
    const yaw = lerp(angled.yaw, 0, t);
    const aspect =
      aspectOverride ?? canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const tanV = Math.tan((fov / 2) * DEG);
    const distance = radius / Math.min(tanV, tanV * aspect);
    camera.fov = fov;
    camera.aspect = aspect;
    camera.rotation.set(-pitch * DEG, yaw * DEG, 0, "YXZ");
    const view = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    camera.position
      .set(0, lerp(angled.targetY, 0, t), 0)
      .addScaledVector(view, -distance);
    camera.near = Math.max(0.1, distance - half * 4);
    camera.far = distance + half * 8;
    camera.updateProjectionMatrix();
    if (t >= 0.999) {
      const w = aspect >= 1 ? radius * aspect : radius;
      const h = aspect >= 1 ? radius : radius / aspect;
      Object.assign(flat, { left: -w, right: w, top: h, bottom: -h });
      flat.near = camera.near;
      flat.far = camera.far;
      flat.position.copy(camera.position);
      flat.quaternion.copy(camera.quaternion);
      flat.updateProjectionMatrix();
      eye = flat;
    } else {
      eye = camera;
    }
    // Fog only past the code, so it never greys a module
    fog.near = distance + half * 0.9;
    fog.far = distance + half * 4.5;

    // The sun climbs overhead, so no shadow falls on a light module
    const elevation = lerp(definition.sun.elevation, 90, t) * DEG;
    sun.color.copy(sunColor).lerp(white, t);
    // The sky makes up for a low sun, so the ground stays as light as the
    // page at every angle
    const dim = lerp(definition.angledLight ?? 1, 1, t);
    hemisphere.intensity =
      (definition.hemisphere.intensity +
        definition.sun.intensity * (1 - Math.sin(elevation)) * 0.8) *
      dim;
    sun.intensity = definition.sun.intensity * dim;
    const azimuth = definition.sun.azimuth * DEG;
    sun.position.set(
      Math.cos(elevation) * Math.sin(azimuth) * 60,
      Math.sin(elevation) * 60,
      Math.cos(elevation) * Math.cos(azimuth) * 60,
    );
    parts.userData.onTurn?.(t);
    if (snow) {
      snow.material.opacity = 0.85 * (1 - t) ** 2;
      snow.points.visible = t < 0.98;
    }
  };

  let aspectOverride: number | null = null;
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    applyTurn();
  };
  resize();

  return {
    animated: snow !== null,
    blockCount: blocks.length,
    snapshot(width, height, time = 0) {
      const ratio = renderer.getPixelRatio();
      const previous = new THREE.Vector2();
      renderer.getSize(previous);
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      aspectOverride = width / height;
      applyTurn();
      snow?.update(time);
      renderer.render(scene, eye);
      const url = canvas.toDataURL("image/png");
      aspectOverride = null;
      renderer.setPixelRatio(ratio);
      renderer.setSize(previous.x, previous.y, false);
      applyTurn();
      renderer.render(scene, eye);
      return url;
    },
    setTurn(next) {
      turn = clamp01(next);
      applyTurn();
    },
    render(time) {
      snow?.update(time);
      renderer.render(scene, eye);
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
      renderer.dispose();
    },
  };
}

/** A vertical gradient, top of the frame to the horizon. */
function createSky(top: number, horizon: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, `#${new THREE.Color(top).getHexString()}`);
    gradient.addColorStop(0.62, `#${new THREE.Color(horizon).getHexString()}`);
    gradient.addColorStop(1, `#${new THREE.Color(horizon).getHexString()}`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The light ground: snow, paving, a table, tissue paper. */
function createGround(
  color: number,
  half: number,
  map?: THREE.Texture,
): THREE.Object3D {
  const extent = half * 10;
  if (map) {
    map.repeat.set(extent / 4, extent / 4);
  }
  // With a texture, the texture carries the colour (it is painted in the
  // ground's colour), so the plain sheet below matches it
  const material = new THREE.MeshStandardMaterial({
    color: map ? 0xff_ff_ff : color,
    roughness: 1,
    ...(map && { map }),
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(extent, extent),
    material,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.renderOrder = -1;
  if (!map) {
    return ground;
  }
  // The code and its quiet zone sit on a plain sheet of the same colour:
  // grain inside a light module reads as an edge to a camera
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2, half * 2),
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 0.002;
  sheet.receiveShadow = true;
  const group = new THREE.Group();
  group.add(ground, sheet);
  return group;
}

/**
 * The bed: a flat dark mask exactly on the dark modules, just above the
 * ground, under the parts. Seen from above, the seams between two parts show
 * this dark bed, not the light ground, so every dark run reads unbroken (a
 * camera loses a code to hairlines a module's 2 % wide). One quad per
 * module, corners shared, so no crack shows between them.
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

/** A few slow flakes; positions come from the time, so frames repeat. */
function createSnow(count: number, half: number) {
  const rand = createRandom(7);
  const top = 14;
  const base = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    base[i * 4] = (rand() * 2 - 1) * half * 1.3;
    base[i * 4 + 1] = rand() * top;
    base[i * 4 + 2] = (rand() * 2 - 1) * half * 1.3;
    base[i * 4 + 3] = 0.35 + rand() * 0.5;
  }
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dot = document.createElement("canvas");
  dot.width = 32;
  dot.height = 32;
  const context = dot.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.5, "rgba(255,255,255,0.8)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
  }
  const material = new THREE.PointsMaterial({
    color: 0xff_ff_ff,
    size: 0.16,
    map: new THREE.CanvasTexture(dot),
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  return {
    points,
    material,
    update(time: number) {
      for (let i = 0; i < count; i++) {
        const speed = base[i * 4 + 3];
        const fall = (base[i * 4 + 1] - time * speed) % top;
        positions[i * 3] = base[i * 4] + Math.sin(time * 0.6 + i) * 0.25;
        positions[i * 3 + 1] = fall < 0 ? fall + top : fall;
        positions[i * 3 + 2] = base[i * 4 + 2];
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
