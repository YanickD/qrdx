/**
 * One part of a scene: a rectangle of dark modules (a house, a tower, a
 * box). `x` is the column and `y` the row of its top-left module.
 */
export interface Block {
  h: number;
  w: number;
  x: number;
  y: number;
}

export interface BlockLimits {
  maxH: number;
  maxW: number;
}

/**
 * Splits the dark modules into rectangles, each covering only dark modules
 * and each dark module covered once, so every part of the scene stands on
 * dark modules and every dark module has its part. Rows are read top to
 * bottom and left to right: a block starts at the first dark module not yet
 * taken, runs right along free dark modules, then down while the whole row
 * under it is free and dark. Sizes are picked by `rand`, larger more often.
 */
export function partitionDark(
  dark: readonly (readonly boolean[])[],
  limits: BlockLimits,
  rand: () => number,
): Block[] {
  const size = dark.length;
  const taken = dark.map((row) => row.map(() => false));
  const free = (x: number, y: number) =>
    y < size && x < size && dark[y][x] && !taken[y][x];
  const blocks: Block[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!free(x, y)) {
        continue;
      }
      let runW = 1;
      while (runW < limits.maxW && free(x + runW, y)) {
        runW++;
      }
      const w = pickSize(runW, rand);
      let runH = 1;
      while (
        runH < limits.maxH &&
        Array.from({ length: w }, (_, i) => free(x + i, y + runH)).every(
          Boolean,
        )
      ) {
        runH++;
      }
      const h = pickSize(runH, rand);
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          taken[y + dy][x + dx] = true;
        }
      }
      blocks.push({ x, y, w, h });
    }
  }
  return blocks;
}

/** 1 to `max`, the larger sizes more likely (weights 1, 2, 3, …). */
function pickSize(max: number, rand: () => number): number {
  const total = (max * (max + 1)) / 2;
  let pick = rand() * total;
  for (let n = 1; n <= max; n++) {
    pick -= n;
    if (pick < 0) {
      return n;
    }
  }
  return max;
}
