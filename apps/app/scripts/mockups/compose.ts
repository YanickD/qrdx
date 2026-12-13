/**
 * Makes one "See it on…" mockup on the command line, the way the browser does
 * (lib/mockups: placeCode, then compositeCode), to check a scene by eye and
 * with zbarimg. The code is a PNG (--code, an AI art image for example) or a
 * plain code qrdx draws for --text.
 *
 * Usage (from apps/app, with the engine built):
 *   bun x tsx scripts/mockups/compose.ts --scene table-tent --text https://qrdx.dev \
 *     --out mockup.png [--width 2000]
 *   bun x tsx scripts/mockups/compose.ts --scene poster --code art.png --out mockup.png
 */

import { parseArgs } from "node:util";
import { getQRAsPNG } from "qrdx/node";
import sharp from "sharp";
import { compositeCode, type Pixels } from "../../lib/mockups/composite";
import { scaleQuad } from "../../lib/mockups/homography";
import { placeCode } from "../../lib/mockups/placement";
import { MOCKUP_SCENES, sceneById } from "../../lib/mockups/scenes";

function fail(message: string): never {
  console.error(`compose: ${message}`);
  process.exit(1);
}

async function raw(
  input: Buffer | string,
  width?: number,
  density?: number,
): Promise<Pixels> {
  const { data, info } = await sharp(input, density ? { density } : {})
    .resize(width ? { width, kernel: "lanczos3" } : undefined)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data };
}

async function main() {
  const { values } = parseArgs({
    options: {
      scene: { type: "string" },
      code: { type: "string" },
      text: { type: "string" },
      out: { type: "string" },
      width: { type: "string", default: "2000" },
    },
  });
  const scene = values.scene ? sceneById(values.scene) : undefined;
  if (!scene) {
    fail(`--scene is one of ${MOCKUP_SCENES.map((s) => s.id).join(", ")}`);
  }
  if (!values.out) fail("--out is required");
  if (!(values.code || values.text))
    fail("pass --code <png> or --text <value>");
  const width = Number(values.width);

  const codeBytes = values.code
    ? values.code
    : Buffer.from(
        await getQRAsPNG(
          { value: values.text ?? "", level: "M", margin: 2 },
          { size: 1024 },
        ),
      );
  const code = await raw(codeBytes);
  // A drawing is rasterized at about the output size (72 dpi is its own size).
  const picture = await raw(
    `public${scene.src}`,
    width,
    scene.src.endsWith(".svg") ? (72 * width) / scene.width : undefined,
  );
  const placement = placeCode(scene.area, scene.code, code.height / code.width);
  const quad = scaleQuad(placement.quad, picture.width / scene.width);
  const started = performance.now();
  compositeCode(picture, code, quad);
  const ms = performance.now() - started;
  await sharp(
    Buffer.from(
      picture.data.buffer,
      picture.data.byteOffset,
      picture.data.byteLength,
    ),
    {
      raw: { width: picture.width, height: picture.height, channels: 4 },
    },
  )
    .png()
    .toFile(values.out);
  console.log(
    `${values.out}: ${picture.width}×${picture.height}, code ${placement.widthMm.toFixed(1)} mm wide, composited in ${ms.toFixed(0)} ms`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
