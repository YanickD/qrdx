// The "See it on…" scene catalogue (lib/mockups/scenes.ts): every scene has
// its photo and thumbnail at the stated size, corners that make a convex
// shape inside the photo, a real size that holds its code at the printed
// width given, and a name and alt text in messages/en.json; every photo in
// public/images/mockups is listed.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { isConvexQuad } from "@/lib/mockups/homography";
import { placeCode } from "@/lib/mockups/placement";
import {
  MOCKUP_SCENES,
  MOCKUP_SUBJECTS,
  SCENE_HEIGHT,
  SCENE_WIDTH,
} from "@/lib/mockups/scenes";
import en from "@/messages/en.json";

const PUBLIC = join(import.meta.dirname, "../../public");
const DIR = join(PUBLIC, "images/mockups/photo");

describe("mockup scenes", () => {
  it("have unique ids and use every subject once", () => {
    const ids = MOCKUP_SCENES.map((scene) => scene.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(MOCKUP_SCENES.map((scene) => scene.subject).sort()).toEqual(
      [...MOCKUP_SUBJECTS].sort(),
    );
  });

  it("list every photo in public/images/mockups and nothing else", () => {
    const listed = MOCKUP_SCENES.flatMap((scene) => [scene.src, scene.thumb])
      .map((src) => src.replace("/images/mockups/photo/", ""))
      .sort();
    expect(readdirSync(DIR).sort()).toEqual(listed);
    expect(readdirSync(join(PUBLIC, "images/mockups"))).toEqual(["photo"]);
  });

  it.each(MOCKUP_SCENES.map((scene) => [scene.id, scene] as const))(
    "%s: photo, thumbnail, corners, size and copy",
    async (_, scene) => {
      const photo = await sharp(join(PUBLIC, scene.src)).metadata();
      expect([photo.format, photo.width, photo.height]).toEqual([
        "webp",
        SCENE_WIDTH,
        SCENE_HEIGHT,
      ]);
      expect([scene.width, scene.height]).toEqual([SCENE_WIDTH, SCENE_HEIGHT]);
      expect(statSync(join(PUBLIC, scene.src)).size).toBeLessThan(160 * 1024);
      const thumb = await sharp(join(PUBLIC, scene.thumb)).metadata();
      expect([thumb.format, thumb.width]).toEqual(["webp", 384]);
      expect(statSync(join(PUBLIC, scene.thumb)).size).toBeLessThan(12 * 1024);

      const { corners, widthMm, heightMm } = scene.area;
      expect(isConvexQuad(corners)).toBe(true);
      for (const [x, y] of corners) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(scene.width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(scene.height);
      }
      expect(widthMm).toBeGreaterThan(0);
      expect(heightMm).toBeGreaterThan(0);
      // The printed width shown is the one asked for: the area holds it.
      expect(placeCode(scene.area, scene.code).widthMm).toBe(
        scene.code.widthMm,
      );
      // The code doesn't spill past the area at its spot either.
      const [cx, cy] = scene.code.center ?? [widthMm / 2, heightMm / 2];
      const half = scene.code.widthMm / 2;
      expect(cx - half).toBeGreaterThanOrEqual(0);
      expect(cx + half).toBeLessThanOrEqual(widthMm);
      expect(cy - half).toBeGreaterThanOrEqual(0);
      expect(cy + half).toBeLessThanOrEqual(heightMm);

      const copy = en.mockups.subjects[scene.subject];
      expect(copy.name.trim()).not.toBe("");
      expect(copy.alt.trim().length).toBeGreaterThan(20);
    },
  );

  it("have copy only for subjects that have a scene", () => {
    expect(Object.keys(en.mockups.subjects).sort()).toEqual(
      [...MOCKUP_SUBJECTS].sort(),
    );
  });
});
