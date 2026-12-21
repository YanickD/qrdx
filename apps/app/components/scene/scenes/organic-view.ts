import * as THREE from "three";
import { ORGANIC_VIEW } from "./organic-kit";
import type { SceneDefinition } from "./types";

/**
 * A closer angled view for the low organic scenes (festivals on bare
 * paving): the stage fits its angled view round `userData.framePoints`,
 * which `frameHero` sets to a roomy square well past the slab. For a low
 * subject that leaves it small in an empty frame. These helpers frame the
 * subject itself and only the inner part of the base, so the subject fills
 * the frame and the slab's side corners may run past its edges. Only the
 * angled view changes: the faced view, the code and the scores do not.
 */

type Angled = SceneDefinition["angled"];

/** A low scene's angled view and what it keeps in frame. */
export interface CloseFraming {
  /** The view's field of view in degrees (`ORGANIC_VIEW`'s 22 when left out) */
  fov?: number;
  /**
   * How much of the slab must stay in frame: its corners at this share of
   * its half width at an angle (1 the whole slab; under 1 its outer
   * corners may run off)
   */
  inner: number;
  /** The view's pitch in degrees (`ORGANIC_VIEW`'s 30 when left out) */
  pitch?: number;
  /** Room round the subject: its outline scaled out from the base's middle by this */
  room: number;
  /**
   * The lowest a part may stand (modules above the base's top) and still
   * count as the subject: lower parts (loose petals, flat marks) lie on the
   * paving and may leave the frame with the slab's corners
   */
  stand?: number;
}

/**
 * The low scenes' framing as tried on Diwali, Holi and Pongal at a square,
 * a 16:9 and a 9:19.5 frame (21 Dec): a 38 degree view so the floor
 * pictures (rangoli, kolam, powder) read while the lamps and canes still
 * stand; the subject's outline with a quarter's room round it; the slab's
 * corners at four fifths, so its tips may run off. ORGANIC_VIEW's field of
 * view (22): a narrower one changed little. Not used by a scene yet: with
 * the 105-character link, Diwali's side plates touch a phone frame's sides
 * mid-turn at this room, and its subject reads about a third larger than
 * the village's, so the room is still being tuned.
 */
export const CLOSE_FRAMING = {
  inner: 0.8,
  pitch: 38,
  room: 1.25,
} as const satisfies CloseFraming;

/** The organic view with its own pitch and field of view; yaw and the rest as `ORGANIC_VIEW`. */
export function closeView({
  fov = ORGANIC_VIEW.fov,
  pitch = ORGANIC_VIEW.pitch,
}: Pick<CloseFraming, "fov" | "pitch">): Angled {
  return { ...ORGANIC_VIEW, fov, pitch };
}

/** Points the outline keeps: the furthest along this many directions across the view */
const DIRECTIONS = 32;
/** At most this many of a large mesh's corners are read */
const MOST = 6000;

/**
 * The subject's outline as seen from `angled`: of every visible mesh part
 * standing at least `stand` above the base's top (the slab, the paving and
 * the bed lie lower), the points furthest out in each of 32 directions
 * across the view. Instanced parts count by each instance's box. Reads the
 * build as it stands (call it after the build is posed at its angled
 * view); draws nothing from the scene's random stream.
 */
export function subjectOutline(
  group: THREE.Object3D,
  angled: Angled,
  stand = 0.3,
): THREE.Vector3[] {
  group.updateMatrixWorld(true);
  const toView = new THREE.Quaternion()
    .setFromEuler(
      new THREE.Euler(
        (-angled.pitch * Math.PI) / 180,
        (angled.yaw * Math.PI) / 180,
        0,
        "YXZ",
      ),
    )
    .invert();
  const best: { at: THREE.Vector3; reach: number }[] = Array.from(
    { length: DIRECTIONS },
    () => ({ at: new THREE.Vector3(), reach: Number.NEGATIVE_INFINITY }),
  );
  const axes = best.map((_, i) => {
    const a = (i / DIRECTIONS) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)] as const;
  });
  const seen = new THREE.Vector3();
  const offer = (p: THREE.Vector3) => {
    if (!Number.isFinite(p.x + p.y + p.z) || p.y < stand) return;
    seen.copy(p).applyQuaternion(toView);
    for (const [i, [cx, cy]] of axes.entries()) {
      const reach = seen.x * cx + seen.y * cy;
      const slot = best[i] as { at: THREE.Vector3; reach: number };
      if (reach > slot.reach) {
        slot.reach = reach;
        slot.at.copy(p);
      }
    }
  };
  const point = new THREE.Vector3();
  const box = new THREE.Box3();
  const instance = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  group.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const positions = geometry.attributes.position;
    if (!positions) return;
    if (object instanceof THREE.InstancedMesh) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const own = geometry.boundingBox as THREE.Box3;
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, instance);
        world.multiplyMatrices(object.matrixWorld, instance);
        box.copy(own).applyMatrix4(world);
        if (box.isEmpty() || box.max.y < stand) continue;
        for (const x of [own.min.x, own.max.x]) {
          for (const y of [own.min.y, own.max.y]) {
            for (const z of [own.min.z, own.max.z]) {
              offer(point.set(x, y, z).applyMatrix4(world));
            }
          }
        }
      }
      return;
    }
    const step = Math.max(1, Math.ceil(positions.count / MOST));
    for (let i = 0; i < positions.count; i += step) {
      offer(
        point
          .fromBufferAttribute(positions, i)
          .applyMatrix4(object.matrixWorld),
      );
    }
  });
  return best
    .filter((slot) => Number.isFinite(slot.reach))
    .map((slot) => slot.at.clone());
}

/**
 * Sets a low scene's frame points: its subject's outline (`subjectOutline`)
 * scaled out by `room` from the base's middle, and the slab's corners at `inner`
 * of its half width at an angle. Replaces what `frameHero` set; keeps its
 * `radius`, `faceRadius` and `footprint`, so the faced view is unchanged.
 */
export function closeFrame(
  group: THREE.Object3D,
  { inner, room, stand, ...view }: CloseFraming,
) {
  const footprint = group.userData.footprint as
    | ((t: number) => number)
    | undefined;
  const slab = (footprint?.(0) ?? 0) * inner;
  const outline = subjectOutline(group, closeView(view), stand).map((p) =>
    p.multiplyScalar(room),
  );
  group.userData.framePoints = [
    ...outline,
    ...[
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(
      ([x, z]) =>
        new THREE.Vector3((x as number) * slab, 0, (z as number) * slab),
    ),
  ];
}

/** A scene with a closer angled view: its own pitch and field of view, framed by `closeFrame`. */
export function framedClose(
  definition: SceneDefinition,
  framing: CloseFraming,
): SceneDefinition {
  const { build } = definition;
  return {
    ...definition,
    angled: closeView(framing),
    build: (context) => {
      const group = build(context);
      closeFrame(group, framing);
      return group;
    },
  };
}
