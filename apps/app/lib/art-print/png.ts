// PNG details the print pack needs: the print resolution in the file (a
// pHYs chunk, so print and layout apps open it at its printed size) and the
// image's compressed rows, which a PDF can carry as they are (./pdf.ts).

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const METRES_PER_INCH = 0.0254;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c = (CRC_TABLE[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface Chunk {
  type: string;
  /** Where the chunk starts (its length field) */
  start: number;
  /** Where its data starts, and its length */
  data: number;
  length: number;
}

/** The chunks of a PNG, in order. Throws on anything that isn't one. */
export function pngChunks(png: Uint8Array): Chunk[] {
  if (!SIGNATURE.every((byte, i) => png[i] === byte)) {
    throw new Error("Not a PNG");
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const chunks: Chunk[] = [];
  let at = SIGNATURE.length;
  while (at + 12 <= png.length) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (at + 12 + length > png.length) throw new Error("Truncated PNG");
    chunks.push({ type, start: at, data: at + 8, length });
    at += 12 + length;
    if (type === "IEND") break;
  }
  if (chunks[0]?.type !== "IHDR") throw new Error("PNG without IHDR");
  return chunks;
}

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
}

/** Pixels per metre for `dpi`, as pHYs stores it. */
export const pixelsPerMetre = (dpi: number) =>
  Math.round(dpi / METRES_PER_INCH);

/**
 * `png` with its resolution set to `dpi` (a pHYs chunk right after IHDR,
 * replacing any it had). The pixels are untouched.
 */
export function withPngDpi(png: Uint8Array, dpi: number): Uint8Array {
  const chunks = pngChunks(png);
  const body = new Uint8Array(9);
  const view = new DataView(body.buffer);
  view.setUint32(0, pixelsPerMetre(dpi));
  view.setUint32(4, pixelsPerMetre(dpi));
  body[8] = 1; // the unit is the metre
  const phys = chunk("pHYs", body);
  const ihdr = chunks[0] as Chunk;
  const afterIhdr = ihdr.start + 12 + ihdr.length;
  const parts: Uint8Array[] = [png.subarray(0, afterIhdr), phys];
  for (const c of chunks.slice(1)) {
    if (c.type !== "pHYs") parts.push(png.subarray(c.start, c.start + 12 + c.length));
  }
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** The resolution a PNG declares, in dots per inch, or null without one. */
export function pngDpi(png: Uint8Array): number | null {
  const phys = pngChunks(png).find((c) => c.type === "pHYs");
  if (!phys || phys.length !== 9 || png[phys.data + 8] !== 1) return null;
  const view = new DataView(png.buffer, png.byteOffset + phys.data, 9);
  return Math.round(view.getUint32(0) * METRES_PER_INCH);
}

export interface PngRows {
  width: number;
  height: number;
  /** The zlib stream of every IDAT chunk, joined: filtered rows, deflated */
  idat: Uint8Array;
}

/**
 * The size and compressed rows of an 8-bit RGB, non-interlaced PNG (what
 * art-blend.ts encodePng writes), for a PDF to embed without decoding.
 */
export function pngRows(png: Uint8Array): PngRows {
  const chunks = pngChunks(png);
  const ihdr = chunks[0] as Chunk;
  const view = new DataView(png.buffer, png.byteOffset + ihdr.data, 13);
  const [depth, colorType, , , interlace] = png.subarray(
    ihdr.data + 8,
    ihdr.data + 13,
  );
  if (!(depth === 8 && colorType === 2 && interlace === 0)) {
    throw new Error("Only 8-bit RGB, non-interlaced PNGs");
  }
  const idats = chunks.filter((c) => c.type === "IDAT");
  const idat = new Uint8Array(idats.reduce((sum, c) => sum + c.length, 0));
  let offset = 0;
  for (const c of idats) {
    idat.set(png.subarray(c.data, c.data + c.length), offset);
    offset += c.length;
  }
  return { width: view.getUint32(0), height: view.getUint32(4), idat };
}
