/** biome-ignore-all lint/style/noMagicNumbers: file layouts and tolerances */
// Test-only mesh tools for the 3D print files: read an STL or a 3MF back,
// check that a mesh is closed (watertight, consistently wound, no flat
// triangles), and draw it from straight above into pixels a decoder reads.
import { strFromU8, unzipSync } from "fflate";

export interface ReadMesh {
  name: string;
  color?: string;
  /** x, y, z per vertex */
  positions: number[];
  /** three vertex indices per triangle */
  triangles: number[];
}

/** A binary STL as a mesh (three vertices per triangle, not yet shared). */
export function readSTL(bytes: Uint8Array): ReadMesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(80, true);
  if (bytes.length !== 84 + count * 50) {
    throw new Error(
      `STL is ${bytes.length} bytes; ${count} triangles need ${84 + count * 50}`
    );
  }
  const positions: number[] = [];
  const triangles: number[] = [];
  for (let t = 0; t < count; t++) {
    const at = 84 + t * 50 + 12;
    for (let v = 0; v < 3; v++) {
      positions.push(
        view.getFloat32(at + v * 12, true),
        view.getFloat32(at + v * 12 + 4, true),
        view.getFloat32(at + v * 12 + 8, true)
      );
      triangles.push(t * 3 + v);
    }
  }
  return { name: "stl", positions, triangles };
}

/** The mesh objects of a 3MF file, with their base material colours. */
export function read3MF(bytes: Uint8Array): {
  files: string[];
  unit: string | null;
  meshes: ReadMesh[];
  components: string[];
} {
  const files = unzipSync(bytes);
  const model = files["3D/3dmodel.model"];
  if (!model) {
    throw new Error("3MF has no 3D/3dmodel.model");
  }
  const xml = strFromU8(model);
  const colors = [...xml.matchAll(/<base [^>]*displaycolor="([^"]+)"/g)].map(
    (match) => match[1] as string
  );
  const meshes: ReadMesh[] = [];
  for (const match of xml.matchAll(
    /<object id="(\d+)"[^>]*name="([^"]*)"[^>]*pindex="(\d+)"[^>]*>([\s\S]*?)<\/object>/g
  )) {
    const body = match[4] as string;
    const positions = [
      ...body.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"\/>/g),
    ].flatMap((vertex) => [
      Number(vertex[1]),
      Number(vertex[2]),
      Number(vertex[3]),
    ]);
    const triangles = [
      ...body.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"\/>/g),
    ].flatMap((triangle) => [
      Number(triangle[1]),
      Number(triangle[2]),
      Number(triangle[3]),
    ]);
    meshes.push({
      name: match[2] as string,
      color: colors[Number(match[3])],
      positions,
      triangles,
    });
  }
  const components = [...xml.matchAll(/<component objectid="(\d+)"/g)].map(
    (match) => match[1] as string
  );
  return {
    files: Object.keys(files).sort(),
    unit: /<model [^>]*unit="([^"]+)"/.exec(xml)?.[1] ?? null,
    meshes,
    components,
  };
}

export interface MeshReport {
  triangles: number;
  vertices: number;
  edges: number;
  /** Edges used by one triangle only (holes) */
  openEdges: number;
  /** Edges used by more than two triangles (non-manifold) */
  crowdedEdges: number;
  /** Edges two triangles use the same way round (inconsistent winding) */
  flippedEdges: number;
  /** Triangles with (next to) no area */
  flatTriangles: number;
  /** Enclosed volume (mm³); positive when the triangles face outward */
  volume: number;
  /** Separate closed pieces */
  shells: number;
  bounds: { min: [number, number, number]; max: [number, number, number] };
}

/** Checks a mesh after sharing its vertices by position (to 1e-5 mm). */
export function checkMesh(mesh: ReadMesh): MeshReport {
  const ids = new Map<string, number>();
  const shared: number[] = [];
  const points: [number, number, number][] = [];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i] as number;
    const y = mesh.positions[i + 1] as number;
    const z = mesh.positions[i + 2] as number;
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = points.length;
      ids.set(key, id);
      points.push([x, y, z]);
    }
    shared.push(id);
  }
  const directed = new Map<string, number>();
  const undirected = new Map<string, number[]>();
  let flat = 0;
  let volume = 0;
  const count = mesh.triangles.length / 3;
  for (let t = 0; t < count; t++) {
    const corner = [0, 1, 2].map(
      (k) => shared[mesh.triangles[t * 3 + k] as number] as number
    ) as [number, number, number];
    const [a, b, c] = corner.map(
      (id) => points[id] as [number, number, number]
    ) as [
      [number, number, number],
      [number, number, number],
      [number, number, number],
    ];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cross = [
      (u[1] as number) * (v[2] as number) - (u[2] as number) * (v[1] as number),
      (u[2] as number) * (v[0] as number) - (u[0] as number) * (v[2] as number),
      (u[0] as number) * (v[1] as number) - (u[1] as number) * (v[0] as number),
    ];
    if (Math.hypot(...cross) / 2 < 1e-9) {
      flat++;
    }
    volume +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
    for (let k = 0; k < 3; k++) {
      const from = corner[k] as number;
      const to = corner[(k + 1) % 3] as number;
      const key = `${from},${to}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
      const pair = from < to ? `${from},${to}` : `${to},${from}`;
      const list = undirected.get(pair);
      if (list) {
        list.push(t);
      } else {
        undirected.set(pair, [t]);
      }
    }
  }
  let open = 0;
  let crowded = 0;
  let flipped = 0;
  for (const [pair, list] of undirected) {
    if (list.length === 1) {
      open++;
    } else if (list.length > 2) {
      crowded++;
    }
    const [from, to] = pair.split(",");
    if (
      (directed.get(`${from},${to}`) ?? 0) > 1 ||
      (directed.get(`${to},${from}`) ?? 0) > 1
    ) {
      flipped++;
    }
  }
  // Shells: triangles joined through shared edges
  const parent = Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i] as number] as number;
      i = parent[i] as number;
    }
    return i;
  };
  for (const list of undirected.values()) {
    for (let k = 1; k < list.length; k++) {
      parent[find(list[k] as number)] = find(list[0] as number);
    }
  }
  const roots = new Set<number>();
  for (let t = 0; t < count; t++) {
    roots.add(find(t));
  }
  const min: [number, number, number] = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
  ];
  const max: [number, number, number] = [
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  for (const point of points) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k] as number, point[k] as number);
      max[k] = Math.max(max[k] as number, point[k] as number);
    }
  }
  return {
    triangles: count,
    vertices: points.length,
    edges: undirected.size,
    openEdges: open,
    crowdedEdges: crowded,
    flippedEdges: flipped,
    flatTriangles: flat,
    volume,
    shells: roots.size,
    bounds: { min, max },
  };
}

/** What a closed, outward-facing mesh reports (see `checkMesh`). */
export function isWatertight(report: MeshReport): boolean {
  return (
    report.openEdges === 0 &&
    report.crowdedEdges === 0 &&
    report.flippedEdges === 0 &&
    report.flatTriangles === 0 &&
    report.volume > 0
  );
}

/**
 * The meshes seen from straight above, `pixels` across their bounds plus a
 * margin: at each pixel, the colour of the highest upward face over it
 * (`colorOf(mesh, z)`), on white. RGBA, row by row, the code's top row first.
 */
export function renderTopDown(
  meshes: ReadMesh[],
  pixels: number,
  colorOf: (mesh: ReadMesh, z: number) => [number, number, number]
): { data: Uint8ClampedArray; width: number; height: number } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const mesh of meshes) {
    for (let i = 0; i < mesh.positions.length; i += 3) {
      minX = Math.min(minX, mesh.positions[i] as number);
      maxX = Math.max(maxX, mesh.positions[i] as number);
      minY = Math.min(minY, mesh.positions[i + 1] as number);
      maxY = Math.max(maxY, mesh.positions[i + 1] as number);
    }
  }
  const span = Math.max(maxX - minX, maxY - minY);
  const margin = Math.round(pixels * 0.08);
  const size = pixels + 2 * margin;
  const scale = pixels / span;
  const depth = new Float64Array(size * size).fill(Number.NEGATIVE_INFINITY);
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (const mesh of meshes) {
    const p = mesh.positions;
    for (let t = 0; t < mesh.triangles.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(
        (k) => (mesh.triangles[t + k] as number) * 3
      ) as [number, number, number];
      const ax = p[a] as number;
      const ay = p[a + 1] as number;
      const bx = p[b] as number;
      const by = p[b + 1] as number;
      const cx = p[c] as number;
      const cy = p[c + 1] as number;
      // Upward faces only: counter-clockwise from above
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area <= 1e-12) {
        continue;
      }
      const z =
        ((p[a + 2] as number) + (p[b + 2] as number) + (p[c + 2] as number)) /
        3;
      const color = colorOf(mesh, z);
      const toPixel = (x: number, y: number): [number, number] => [
        margin + (x - minX) * scale,
        margin + (maxY - y) * scale,
      ];
      const [px0, py0] = toPixel(ax, ay);
      const [px1, py1] = toPixel(bx, by);
      const [px2, py2] = toPixel(cx, cy);
      const x0 = Math.max(0, Math.floor(Math.min(px0, px1, px2)));
      const x1 = Math.min(size - 1, Math.ceil(Math.max(px0, px1, px2)));
      const y0 = Math.max(0, Math.floor(Math.min(py0, py1, py2)));
      const y1 = Math.min(size - 1, Math.ceil(Math.max(py0, py1, py2)));
      const edge = (
        xa: number,
        ya: number,
        xb: number,
        yb: number,
        x: number,
        y: number
      ) => (xb - xa) * (y - ya) - (yb - ya) * (x - xa);
      const total = edge(px0, py0, px1, py1, px2, py2);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const sx = x + 0.5;
          const sy = y + 0.5;
          const w0 = edge(px1, py1, px2, py2, sx, sy) / total;
          const w1 = edge(px2, py2, px0, py0, sx, sy) / total;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) {
            continue;
          }
          const at = y * size + x;
          if (z > (depth[at] as number)) {
            depth[at] = z;
            data[at * 4] = color[0];
            data[at * 4 + 1] = color[1];
            data[at * 4 + 2] = color[2];
            data[at * 4 + 3] = 255;
          }
        }
      }
    }
  }
  return { data, width: size, height: size };
}
