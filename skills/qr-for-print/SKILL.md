---
name: qr-for-print
description: Prepare a QR code for print with QRdx. Works out how big the code must be for the distance it is scanned from, picks the file a printer wants (vector EPS or SVG, CMYK TIFF, or PNG at 300 pixels per inch), sets error correction and the quiet zone, and explains bleed and crop marks. Use when the user says "QR code for a poster", "QR for a business card", "print-ready QR code", "what size should my QR code be", "how small can a QR code be", "the print shop asked for EPS", "CMYK QR code", "vector QR code", "300 dpi QR code", "QR code for packaging, a banner, a sticker or a menu", or is about to send a code to a printer.
license: MIT
compatibility: Requires Node.js 22 or later and network access to the npm registry for the QRdx CLI. The keyless image URLs need network access to api.qrdx.dev.
metadata:
  version: "1.0.0"
---

# QR codes for print

A code that scans on a screen can fail on paper for three reasons: it is too small for where people stand, the file is the wrong kind, or there is no clear space around it. Settle those before the file goes to a printer.

Files are made with the QRdx CLI, `@qrdx/cli`, on this machine. Every command runs `npx @qrdx/cli@0.0.22`: the version is pinned on purpose, so don't drop it or use `@latest`. The generate-qr skill has the full list of flags and styles.

## Workflow

1. **Ask three things:** what the code is printed on (card, poster, label, banner), how far away people scan it, and what file the printer asked for. If the link might change after printing, make a dynamic code first (dynamic-qr skill) and print its short link.
2. **Work out the width** (next section) and tell the user the minimum, in centimeters.
3. **Pick the file** from the table below.
4. **Generate it** with `--margin 4`, and `--level H` if there is a logo.
5. **Check it**: read the file back as the qr-scan-check skill describes, and tell the user to print one copy and scan it with a phone from the real distance before the full run.

## How big

A QR code scans from about **ten times its width**. So the code's width is the scanning distance divided by 10.

| Where | Scanned from | Minimum code width |
| --- | --- | --- |
| Business card, product label | 20 cm | 2 cm |
| Flyer, menu, table card | 30 to 40 cm | 3 to 4 cm |
| Poster in a corridor | 1 m | 10 cm |
| Shop window | 2 m | 20 cm |
| Banner or billboard | 10 m | 1 m |

That width is the code itself. The quiet zone and any frame come on top.

- **More content needs more room.** A long URL makes more, smaller modules, so the table is a floor, not a target. The print size calculator at https://qrdx.dev/tools/print-size works out the minimum for the real content and distance; send the user there when the content is long or the space is tight.
- Bigger is always safe. When the layout allows more, take it.

## Which file

| The printer wants | Make | Why |
| --- | --- | --- |
| "Vector", "EPS", or doesn't say | `.eps` | Sharp at any size. The usual file for print shops |
| A file for a design tool or the web | `.svg` | Vector too. Opens in every design tool |
| "CMYK" or "TIFF" | `.tif` with `--format tiff-cmyk` | 300 dpi, and pure black prints as black ink only, with no color under the fine modules |
| "PNG" or "300 dpi" | `.png` sized for the width | Pixels: size it for the print (below) |

For a PNG, the pixels you need are the printed width in inches times 300: **width in cm × 118**. A 5 cm code needs 590 px; a 10 cm code needs 1,180 px. Round up. PNG and TIFF go up to 10,000 px; past that, use EPS or SVG.

For EPS, `--size` is the width in points, and 72 points are one inch (28.35 points are one centimeter). A vector file can be scaled in the layout anyway, so the exact number matters less than for a PNG.

## Commands

```bash
# Vector EPS for a print shop, 5 cm wide (5 × 28.35 ≈ 142 points)
npx @qrdx/cli@0.0.22 generate "https://example.com/menu" -o menu.eps --size 142 --margin 4

# SVG for a designer's layout
npx @qrdx/cli@0.0.22 generate "https://example.com/menu" -o menu.svg --margin 4

# CMYK TIFF at 300 dpi, 10 cm wide (10 × 118 = 1180 px)
npx @qrdx/cli@0.0.22 generate "https://example.com/menu" -o menu.tif --format tiff-cmyk --size 1180 --margin 4

# PNG for a 10 cm print at 300 pixels per inch, with a logo
npx @qrdx/cli@0.0.22 generate "https://example.com/menu" -o menu.png --size 1180 --margin 4 --level H \
  --logo "https://qrdx.dev/logo.png"
```

The CLI prints `Saved to <path> (<width>×<height>)`. A frame makes the file larger than `--size`, and the margin is inside `--size`.

Without Node, the keyless image API returns the same formats from a URL, up to 2,048 px: `https://api.qrdx.dev/v1/qr?data=<url-encoded content>&format=eps` (`format` is `svg`, `png`, `webp`, `tiff`, `tiff-cmyk` or `eps`; its default `margin` is already 4). It sends the content to QRdx's servers to draw it.

## Settings that matter on paper

- **Quiet zone:** `--margin 4`. The CLI's default is 0, which is only safe on a plain white page with nothing near the code. Keep text, borders and the trim edge out of the margin.
- **Error correction:** the default `Q` suits print. Use `H` with a logo, or where the code may get scuffed (packaging, outdoor signs). Higher levels make smaller modules, so on a very small print with no logo, `M` reads better.
- **Colors:** dark code, light background, strong contrast. Printed colors come out duller than on screen, so leave headroom. Never light on dark.
- **Shapes:** `square` and `rounded` dots hold up best at small sizes and on rough stock. Thin and decorative dot shapes lose detail when ink spreads.
- **Surface:** matte beats gloss. On a curved surface (a bottle, a cup) keep the code narrow enough to sit on the flattest part.

## Bleed and crop marks

The CLI writes the code alone, with no bleed and no crop marks. That is what a designer wants when the code is placed into a larger layout: the layout carries the bleed.

When the code itself is the whole print (a sticker, a table card), a print-ready PDF with bleed, crop marks and CMYK comes from the QRdx editor, not from the CLI or the MCP server:

1. Open https://qrdx.dev/playground and make the design, or open the `playground_url` that the `design_qr` tool returns: it brings the style, and a web address when that is the content; anything else the person types.
2. Open **Download**, then the **Print-ready** tab.
3. Under **Scanned from about**, pick the distance; set the **Code width**. The dialog suggests a minimum width for that distance.
4. Set **Bleed** to 3 mm if the background runs to the edge, and turn on **Crop marks (PDF)**.

Say plainly that this step is done by the person in the editor.

## Barcodes and 3D prints

- **Barcodes** for print come as vector PDF or EPS from the barcode image API: see the barcodes skill.
- **3D printing** a code (STL or 3MF) and the 3D picture of a code are made in the editor only: see the qr-3d skill.

## Pitfalls

- **Don't enlarge a small PNG.** Upscaling blurs the module edges. Generate again at the right size.
- **Don't send a JPEG.** Compression smears the edges. Use PNG, TIFF or a vector.
- **A static code can't be fixed after printing.** Check the content character by character before the run, or print a dynamic code.
- **Scan the proof**, not the screen. Use the printer's proof on the real stock, from the real distance, with two different phones.

More: https://qrdx.dev/docs/help/getting-started/download-and-print
