// A one-page PDF of the print PNG at its printed size. The page is the
// image, edge to edge; the image is the PNG's own compressed rows (PDF reads
// PNG row filters as its Predictor 15), so the PDF holds exactly the pixels
// that passed the print gate, with nothing decoded or encoded again.

import { pngRows } from "./png";

const POINTS_PER_MM = 72 / 25.4;
const encoder = new TextEncoder();

/** A PDF literal string of `text`, printable ASCII only. */
function pdfString(text: string): string {
  const ascii = text.replace(/[^\x20-\x7e]/g, "");
  return `(${ascii.replace(/[\\()]/g, (c) => `\\${c}`)})`;
}

/** Points, with at most 3 decimals. */
const pt = (mm: number) => String(Math.round(mm * POINTS_PER_MM * 1000) / 1000);

/**
 * The PDF of `png` (8-bit RGB, as art-blend.ts encodePng writes it) on a
 * page `widthMm` wide, its height in proportion.
 */
export function pngToPdf(
  png: Uint8Array,
  { widthMm, title }: { widthMm: number; title: string },
): Uint8Array {
  const { width, height, idat } = pngRows(png);
  const w = pt(widthMm);
  const h = pt((widthMm * height) / width);
  const content = `q ${w} 0 0 ${h} 0 0 cm /Art Do Q\n`;
  const objects: (string | [string, Uint8Array])[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Art 4 0 R >> >> /Contents 5 0 R >>`,
    [
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${width} >> /Length ${idat.length} >>`,
      idat,
    ],
    [`<< /Length ${content.length} >>`, encoder.encode(content)],
    `<< /Title ${pdfString(title)} /Creator (QRdx) /Producer (QRdx) >>`,
  ];

  const parts: Uint8Array[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  // The second line's bytes above 127 mark the file as binary.
  add("%PDF-1.4\n");
  add(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(length);
    add(`${index + 1} 0 obj\n`);
    if (typeof object === "string") {
      add(`${object}\nendobj\n`);
    } else {
      add(`${object[0]}\nstream\n`);
      add(object[1]);
      add("\nendstream\nendobj\n");
    }
  });
  const xref = length;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (const offset of offsets) {
    add(`${String(offset).padStart(10, "0")} 00000 n \n`);
  }
  add(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
