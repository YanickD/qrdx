import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ORGANIC_VIEW } from "@/components/scene/scenes/organic-kit";
import {
  closeView,
  subjectOutline,
} from "@/components/scene/scenes/organic-view";

describe("closeView", () => {
  it("keeps the organic view's yaw and turns only its pitch and field of view", () => {
    const view = closeView({ fov: 20, pitch: 38 });
    expect(view).toEqual({ ...ORGANIC_VIEW, fov: 20, pitch: 38 });
    expect(closeView({})).toEqual(ORGANIC_VIEW);
  });
});

describe("subjectOutline", () => {
  it("keeps what stands up and leaves what lies on the paving", () => {
    const group = new THREE.Group();
    // A low mat over the whole floor: under `stand`, so not the subject
    const mat = new THREE.Mesh(new THREE.BoxGeometry(40, 0.1, 40));
    mat.position.y = 0.05;
    // A post at one side: the subject
    const post = new THREE.Mesh(new THREE.BoxGeometry(1, 6, 1));
    post.position.set(5, 3, -2);
    group.add(mat, post);
    const points = subjectOutline(group, ORGANIC_VIEW);
    expect(points.length).toBeGreaterThan(0);
    for (const p of points) {
      expect(p.y).toBeGreaterThanOrEqual(0.3);
      expect(Math.abs(p.x - 5)).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(p.z + 2)).toBeLessThanOrEqual(0.5 + 1e-9);
    }
    // The post's top and foot are both kept
    const ys = points.map((p) => p.y);
    expect(Math.max(...ys)).toBeCloseTo(6);
    expect(Math.min(...ys)).toBeCloseTo(0.3, 0);
  });

  it("counts an instanced part by each instance", () => {
    const group = new THREE.Group();
    const instanced = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial(),
      2,
    );
    instanced.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-8, 1, 0));
    instanced.setMatrixAt(1, new THREE.Matrix4().makeTranslation(8, 1, 0));
    group.add(instanced);
    const xs = subjectOutline(group, ORGANIC_VIEW).map((p) => p.x);
    expect(Math.min(...xs)).toBeCloseTo(-8.5);
    expect(Math.max(...xs)).toBeCloseTo(8.5);
  });
});
