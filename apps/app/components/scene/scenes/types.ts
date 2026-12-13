import type { Object3D } from "three";
import type { Block, BlockLimits } from "../partition";

/** What a scene builder gets: the parts to draw and the code's size. */
export interface BuildContext {
  blocks: Block[];
  /** The code's modules, row by row, `true` for dark (no quiet zone) */
  dark: readonly (readonly boolean[])[];
  rand: () => number;
  /** Modules across the symbol, without the quiet zone */
  size: number;
}

/**
 * One scene. Every scene is seen from above when it faces the viewer: the
 * tops of its parts are the dark modules, the ground is the light ones, and
 * everything else (walls, windows, ribbons down a side) sits on surfaces
 * that turn edge-on and vanish.
 */
export interface SceneDefinition {
  /** The view at an angle */
  angled: {
    fov: number;
    pitch: number;
    targetY: number;
    yaw: number;
    /** How much room around the code at an angle (1 = the code's half width) */
    zoom: number;
  };
  /** Light at an angle, as a share of the faced light (dusk to day) */
  angledLight?: number;
  /** The bed under the parts, exactly on the dark modules (see stage.ts) */
  bed: number;
  build: (context: BuildContext) => Object3D;
  /** The ground's colour (the light modules) */
  ground: number;
  /** A subtle repeating texture on the ground (light values only) */
  groundMap?: () => import("three").Texture;
  /** Hemisphere light: sky and bounce colours, intensity */
  hemisphere: { bounce: number; intensity: number; sky: number };
  id: string;
  limits: BlockLimits;
  /** The sky behind the scene, top of the frame to the horizon */
  sky: { horizon: number; top: number };
  /** How many flakes fall at an angle (0 for none) */
  snow: number;
  /** The low sun at an angle; it climbs overhead as the scene faces you */
  sun: {
    azimuth: number;
    color: number;
    elevation: number;
    intensity: number;
  };
}
