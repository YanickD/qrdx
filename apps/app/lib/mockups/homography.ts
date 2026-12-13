// The projective map ("homography") behind "See it on…": it takes a flat
// picture of a code onto a four-cornered area of a scene so that straight
// lines stay straight and the code shrinks toward the far edge the way the
// surface does. Pure, so the browser's compositor, the scene scripts and the
// tests share it.

/** A point in pixels (or any plane units). */
export type Point = readonly [number, number];

/**
 * An area's corners, in order: top left, top right, bottom right, bottom
 * left, as the surface is read (not as they fall on screen).
 */
export type Quad = readonly [Point, Point, Point, Point];

/** A 3 × 3 matrix, row by row. */
export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

const EPSILON = 1e-12;

/**
 * The map from the unit square onto `quad`: (0,0) to its top left, (1,0) to
 * its top right, (1,1) to its bottom right and (0,1) to its bottom left
 * (the square-to-quad solution in closed form). Throws when three corners
 * line up, since no straight-edged surface looks like that.
 */
export function squareToQuad(quad: Quad): Mat3 {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad;
  const dx3 = x0 - x1 + x2 - x3;
  const dy3 = y0 - y1 + y2 - y3;
  if (Math.abs(dx3) < EPSILON && Math.abs(dy3) < EPSILON) {
    // A parallelogram: the map is affine.
    const affine: Mat3 = [x1 - x0, x3 - x0, x0, y1 - y0, y3 - y0, y0, 0, 0, 1];
    assertInvertible(affine);
    return affine;
  }
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(den) < EPSILON) {
    throw new RangeError("The area's corners don't make a four-sided shape");
  }
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const h = (dx1 * dy3 - dx3 * dy1) / den;
  const matrix: Mat3 = [
    x1 - x0 + g * x1,
    x3 - x0 + h * x3,
    x0,
    y1 - y0 + g * y1,
    y3 - y0 + h * y3,
    y0,
    g,
    h,
    1,
  ];
  assertInvertible(matrix);
  return matrix;
}

function determinant(m: Mat3): number {
  return (
    m[0] * (m[4] * m[8] - m[5] * m[7]) -
    m[1] * (m[3] * m[8] - m[5] * m[6]) +
    m[2] * (m[3] * m[7] - m[4] * m[6])
  );
}

function assertInvertible(m: Mat3): void {
  if (!(Math.abs(determinant(m)) > EPSILON)) {
    throw new RangeError("The area's corners don't make a four-sided shape");
  }
}

/** a × b. */
export function multiply(a: Mat3, b: Mat3): Mat3 {
  const out = new Array<number>(9);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      out[row * 3 + col] =
        a[row * 3] * b[col] +
        a[row * 3 + 1] * b[3 + col] +
        a[row * 3 + 2] * b[6 + col];
    }
  }
  return out as unknown as Mat3;
}

/** The inverse map. Throws for a matrix that flattens the plane. */
export function invert(m: Mat3): Mat3 {
  const det = determinant(m);
  if (!(Math.abs(det) > EPSILON)) {
    throw new RangeError("This map can't be undone");
  }
  const inv = [
    m[4] * m[8] - m[5] * m[7],
    m[2] * m[7] - m[1] * m[8],
    m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8],
    m[0] * m[8] - m[2] * m[6],
    m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6],
    m[1] * m[6] - m[0] * m[7],
    m[0] * m[4] - m[1] * m[3],
  ].map((value) => value / det);
  return inv as unknown as Mat3;
}

/** Where `m` takes a point. */
export function project(m: Mat3, [x, y]: Point): Point {
  const w = m[6] * x + m[7] * y + m[8];
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
}

/**
 * The map from a `width` × `height` picture (pixels from its top left) onto
 * `quad`: the picture's corners land on the quad's corners.
 */
export function rectToQuad(width: number, height: number, quad: Quad): Mat3 {
  if (!(width > 0 && height > 0)) {
    throw new RangeError("The picture needs a width and a height");
  }
  const scale: Mat3 = [1 / width, 0, 0, 0, 1 / height, 0, 0, 0, 1];
  return multiply(squareToQuad(quad), scale);
}

/** Every corner of `quad` scaled by `factor` (a scene drawn at another size). */
export function scaleQuad(quad: Quad, factor: number): Quad {
  return quad.map(([x, y]) => [x * factor, y * factor]) as unknown as Quad;
}

/** The smallest pixel box holding `quad`, clamped to a width × height picture. */
export function quadBounds(
  quad: Quad,
  width: number,
  height: number,
): { x0: number; y0: number; x1: number; y1: number } {
  const xs = quad.map(([x]) => x);
  const ys = quad.map(([, y]) => y);
  return {
    x0: Math.max(0, Math.floor(Math.min(...xs))),
    y0: Math.max(0, Math.floor(Math.min(...ys))),
    x1: Math.min(width, Math.ceil(Math.max(...xs))),
    y1: Math.min(height, Math.ceil(Math.max(...ys))),
  };
}

/** Whether the corners run around the shape without crossing (convex). */
export function isConvexQuad(quad: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = quad[i];
    const [bx, by] = quad[(i + 1) % 4];
    const [cx, cy] = quad[(i + 2) % 4];
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(cross) < EPSILON) return false;
    const next = Math.sign(cross);
    if (sign !== 0 && next !== sign) return false;
    sign = next;
  }
  return true;
}
