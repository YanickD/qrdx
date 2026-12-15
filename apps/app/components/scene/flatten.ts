import type * as THREE from "three";

/**
 * Lets materials be lit as if flat as a scene faces you: their normals ease
 * to straight up by `flatness.value` (0 at an angle, 1 faced). From straight
 * above a curved or sloped light part then reads as the same light as its
 * flat surroundings, and a curved dark part as the same dark, with no
 * shaded rims or highlights across the modules. The stage bakes parts into
 * world space (merge.ts), so "up" in the geometry is up in the world.
 */
export function flattenAsItFaces(
  materials: readonly THREE.Material[],
  flatness: { value: number },
) {
  for (const material of materials) {
    const previous = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.uFlatness = flatness;
      shader.vertexShader =
        `uniform float uFlatness;\n${shader.vertexShader}`.replace(
          "#include <beginnormal_vertex>",
          "#include <beginnormal_vertex>\n\tobjectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), uFlatness));",
        );
    };
    material.customProgramCacheKey = () => "flatten-as-it-faces";
  }
}
