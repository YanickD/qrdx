// The 3D print files (src/print-3d.ts): sizes in millimetres, closed meshes
// whose volumes add up, the STL and 3MF layouts, and a render of the model
// seen from above that ZXing reads.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeAll, describe, expect, it } from "vitest";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import {
  getPrint3DDefaultWidth,
  getPrint3DGrid,
  getQR3DModel,
  getQRAs3MF,
  getQRAsSTL,
  meshToSTL,
  PRINT_3D_DEFAULTS,
  PRINT_3D_LIMITS,
  PRINT_3D_MIN_MODULE_MM,
  PRINT_3D_MIN_QUIET_ZONE,
  type QRMesh,
} from "../src/print-3d";
import type { QRProps } from "../types";
import {
  checkMesh,
  isWatertight,
  type ReadMesh,
  read3MF,
  readSTL,
  renderTopDown,
} from "./support/mesh";

const require = createRequire(import.meta.url);

beforeAll(async () => {
  const wasm = readFileSync(
    require.resolve("zxing-wasm/reader/zxing_reader.wasm")
  );
  await prepareZXingModule({
    overrides: {
      wasmBinary: wasm.buffer.slice(
        wasm.byteOffset,
        wasm.byteOffset + wasm.byteLength
      ) as ArrayBuffer,
    },
    fireImmediately: true,
  });
});

const VALUE = "https://qrdx.dev/q/Ab3dE9x";
const LOGO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#155dfc"/></svg>'
)}`;
const PLAIN: QRProps = {
  value: VALUE,
  margin: 4,
  fgColor: "#111111",
  bgColor: "#ffffff",
};
const WITH_LOGO: QRProps = {
  ...PLAIN,
  size: 512,
  level: "H",
  imageSettings: { src: LOGO, width: 120, height: 120, excavate: true },
};

/** Dark (raised) modules of the grid, and the grid's size. */
function raisedCount(props: QRProps, light = false) {
  const { modules } = getPrint3DGrid(props);
  let count = 0;
  for (const row of modules) {
    for (const dark of row) {
      if (dark !== light) {
        count++;
      }
    }
  }
  return { count, size: modules.length };
}

/** A model's mesh in the shape the mesh check reads. */
const plain = (mesh: QRMesh | ReadMesh): ReadMesh => ({
  name: mesh.name,
  color: mesh.color,
  positions: Array.from(mesh.positions),
  triangles: Array.from(mesh.triangles),
});

const expectClosed = (mesh: QRMesh | ReadMesh) => {
  const report = checkMesh(plain(mesh));
  expect(report.openEdges).toBe(0);
  expect(report.crowdedEdges).toBe(0);
  expect(report.flippedEdges).toBe(0);
  expect(report.flatTriangles).toBe(0);
  expect(isWatertight(report)).toBe(true);
  return report;
};

describe("sizes", () => {
  it(`defaults to ${PRINT_3D_MIN_MODULE_MM} mm a module, quiet zone included`, () => {
    const { size } = raisedCount(PLAIN);
    expect(getPrint3DDefaultWidth(PLAIN)).toBe(size * PRINT_3D_MIN_MODULE_MM);
    const model = getQR3DModel(PLAIN);
    expect(model.moduleMm).toBeCloseTo(PRINT_3D_MIN_MODULE_MM, 9);
    expect(model.baseMm).toBe(PRINT_3D_DEFAULTS.baseMm);
    expect(model.moduleHeightMm).toBe(PRINT_3D_DEFAULTS.moduleHeightMm);
  });

  it(`gives the plate at least ${PRINT_3D_MIN_QUIET_ZONE} modules of quiet zone`, () => {
    expect(getPrint3DGrid({ ...PLAIN, margin: 0 }).quietZone).toBe(
      PRINT_3D_MIN_QUIET_ZONE
    );
    expect(getPrint3DGrid(PLAIN).quietZone).toBe(4);
  });

  it("measures the model in millimetres", () => {
    const model = getQR3DModel(PLAIN, {
      widthMm: 50,
      moduleHeightMm: 1.5,
      baseMm: 1.2,
    });
    const { bounds } = checkMesh(plain(model.solid));
    expect(bounds.min).toEqual([0, 0, 0]);
    expect(bounds.max[0]).toBeCloseTo(50, 4);
    expect(bounds.max[1]).toBeCloseTo(50, 4);
    expect(bounds.max[2]).toBeCloseTo(2.7, 4);
    expect(model.moduleMm).toBeCloseTo(50 / model.moduleCount, 9);
  });

  it("refuses sizes outside the limits", () => {
    const { widthMm, moduleHeightMm, baseMm } = PRINT_3D_LIMITS;
    expect(() => getQR3DModel(PLAIN, { widthMm: widthMm.max + 1 })).toThrow(
      RangeError
    );
    expect(() =>
      getQR3DModel(PLAIN, { moduleHeightMm: moduleHeightMm.min / 2 })
    ).toThrow(RangeError);
    expect(() => getQR3DModel(PLAIN, { baseMm: baseMm.max * 2 })).toThrow(
      RangeError
    );
    expect(() => getQR3DModel(PLAIN, { widthMm: Number.NaN })).toThrow(
      RangeError
    );
  });
});

describe("meshes", () => {
  for (const raise of ["dark", "light"] as const) {
    it(`are closed and add up (${raise} modules raised)`, () => {
      const model = getQR3DModel(PLAIN, { widthMm: 40, raise });
      const plate = expectClosed(model.plate);
      const modules = expectClosed(model.modules);
      const solid = expectClosed(model.solid);
      expect(plate.triangles).toBe(12);
      expect(solid.shells).toBe(1);
      const { count } = raisedCount(PLAIN, raise === "light");
      const cell = model.moduleMm ** 2 * model.moduleHeightMm;
      // Corners cut back where modules touch only diagonally take a hair off
      expect(modules.volume).toBeLessThanOrEqual(count * cell + 1e-6);
      expect(modules.volume).toBeGreaterThan(count * cell * 0.999);
      expect(plate.volume).toBeCloseTo(40 * 40 * model.baseMm, 4);
      expect(solid.volume).toBeCloseTo(plate.volume + modules.volume, 3);
      const { bounds } = modules;
      expect(bounds.min[2]).toBeCloseTo(model.baseMm, 6);
      expect(bounds.max[2]).toBeCloseTo(model.baseMm + model.moduleHeightMm, 6);
    });
  }

  it("leaves the logo's modules out", () => {
    const withLogo = getQR3DModel(WITH_LOGO);
    const without = getQR3DModel({ ...WITH_LOGO, imageSettings: undefined });
    expect(checkMesh(plain(withLogo.modules)).volume).toBeLessThan(
      checkMesh(plain(without.modules)).volume
    );
    expectClosed(withLogo.solid);
  });

  it("colours the plate and the modules from the code", () => {
    expect(getQR3DModel(PLAIN).plate.color).toBe("#ffffff");
    expect(getQR3DModel(PLAIN).modules.color).toBe("#111111");
    const light = getQR3DModel(PLAIN, { raise: "light" });
    expect(light.plate.color).toBe("#111111");
    expect(light.modules.color).toBe("#ffffff");
  });
});

describe("files", () => {
  it("writes a binary STL of the fused solid", () => {
    const model = getQR3DModel(PLAIN);
    const stl = getQRAsSTL(PLAIN);
    const triangles = model.solid.triangles.length / 3;
    expect(stl.length).toBe(84 + 50 * triangles);
    expect(new DataView(stl.buffer).getUint32(80, true)).toBe(triangles);
    expectClosed(readSTL(stl));
    expect(meshToSTL(model.plate).length).toBe(84 + 50 * 12);
  });

  it("writes a 3MF with the plate and the modules as two coloured objects", async () => {
    const file = read3MF(await getQRAs3MF(PLAIN));
    expect([...file.files].sort()).toEqual([
      "3D/3dmodel.model",
      "[Content_Types].xml",
      "_rels/.rels",
    ]);
    expect(file.unit).toBe("millimeter");
    expect(file.meshes.map((mesh) => mesh.name)).toEqual(["Plate", "Modules"]);
    expect(file.meshes.map((mesh) => mesh.color)).toEqual([
      "#FFFFFFFF",
      "#111111FF",
    ]);
    for (const mesh of file.meshes) {
      expectClosed(mesh);
    }
  });

  for (const raise of ["dark", "light"] as const) {
    it(`reads from above (${raise} modules raised)`, async () => {
      const file = read3MF(await getQRAs3MF(WITH_LOGO, { raise }));
      const hex = (color = "#808080") =>
        [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)) as [
          number,
          number,
          number,
        ];
      const image = renderTopDown(file.meshes, 600, (mesh) => hex(mesh.color));
      const [result] = await readBarcodes(
        {
          data: new Uint8ClampedArray(image.data),
          width: image.width,
          height: image.height,
        },
        { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 1 }
      );
      expect(result?.text).toBe(VALUE);
    });
  }
});
