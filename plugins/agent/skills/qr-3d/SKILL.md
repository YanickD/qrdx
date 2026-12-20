---
name: qr-3d
description: Get a QR code in 3D with QRdx, either as a 3D picture (the code drawn as raised blocks, a PNG or SVG for slides, sites and posts) or as a model for a 3D printer (an STL or a 3MF with a base plate and raised modules, sized in millimeters). Both are made in the QRdx web editor, or in code with the qrdx npm package (0.0.70 or later), so this skill designs the code, then hands over the editor link and walks the person through the download, or shows the library call, with the right width, heights and colors for a print that scans. Use when the user says "3D QR code", "3D print a QR code", "STL of a QR code", "3MF QR code", "QR code for my 3D printer", "isometric QR code", "QR code as blocks", "raised QR code", "QR keychain, coaster, sign or plaque", or asks what size to print a 3D code.
license: MIT
compatibility: Designing the code needs network access to the QRdx MCP server (https://mcp.qrdx.dev/mcp). The 3D files are downloaded by the person in a web browser at qrdx.dev, or made in code with the qrdx npm package (Node.js or a browser). No account or API key.
metadata:
  version: "1.1.0"
---

# QR codes in 3D

QRdx makes two 3D things from a code:

- **A 3D picture**: the code drawn as raised blocks, saved as a PNG or SVG. It is a picture for slides, sites and posts, and it still scans.
- **A 3D print model**: an STL or 3MF file with a base plate and raised modules, for a 3D printer.

**Where they come from.** A person makes both in the QRdx web editor's Download dialog. In code, the `qrdx` npm package makes them from version 0.0.70 on (In code, below). The QRdx CLI, the MCP server and the REST API don't make 3D files, so don't look for a flag, a tool or an endpoint, and don't write an STL yourself: design the code, then hand over the editor link and guide the download (say plainly that the last step is theirs), or, when the person is writing code, show the library call.

## Workflow

1. **Ask what it's for.** A picture, or a printed object? For a print: how wide, and one filament or several?
2. **Keep the content short.** Fewer modules means bigger modules at the same width, which prints and scans better. For a long URL, or a link that may change, make a dynamic code first (dynamic-qr skill) and use its short link.
3. **Design the code** with the `design_qr` tool of the QRdx MCP server:

   ```json
   {
     "content": { "type": "url", "url": "https://example.com/menu" },
     "style": { "fgColor": "#111111", "bgColor": "#FFFFFF", "level": "M" }
   }
   ```

   Use plain colors with strong contrast. For a print, don't spend time on dot and eye shapes or a logo: the model doesn't carry them (see What the model holds).
4. **Give the person the `playground_url`** from the answer, together with the link or text the code holds. The URL opens the editor with that **style**. When the content is a web address, the link can carry it too and the editor opens with it filled in. For any other content, or when `playgroundLeftOut` in the answer lists `content`, or when the editor opens on a sample code, the link didn't bring it: **Download** stays switched off until they type their link into **Website address** (or pick another type under **Change**). Without the MCP server, send them to https://qrdx.dev/playground to do both there.
5. **Walk them through the download** (next two sections), or, when the person is writing code, give them the library call (In code).
6. **For a print, give the numbers**: the width, the module size it gives, and how far it scans from (Sizing).

## The 3D print model, in the editor

These are the labels of the editor's **Download QR code** dialog, checked on qrdx.dev.

1. With the content typed in, click **Download** (top right). The dialog opens on the **Image file** tab.
2. In the **Format** list, under **More formats**, pick **3D**.
3. Under **Make**, pick **3D print model**.
4. Choose what is **Raised**: **Dark modules** or **Light modules**.
5. Set the **Code width** in mm. Next to it the dialog shows the module size and the distance, such as `Modules 1 mm · scans from about 25 cm`.
6. Set the **Module height** and the **Base**.
7. Under **File**, pick **STL · one part** or **3MF · two colors**, then click the download button. The file is named like `qr-code-3d-33mm.stl`.

The left side of the dialog shows the model from the front with its format, width and height.

## The 3D picture, in the editor

1. Click **Download**, and under **More formats** pick **3D**.
2. Under **Make**, pick **3D picture**.
3. Choose what is **Raised**, the **Block height** (**Low**, **Medium** or **High**) and the **View** (**Front** or **Corner**).
4. Under **File**, pick **PNG** or **SVG**, and for a PNG the **Width** (1024, 2048 or 4096 px). **Base plate** adds or removes the plate under the blocks.
5. Click the download button. The file is named `qr-code-3d.png`.

In the 3D picture the corner eyes are drawn as rounded squares so that the code scans; the design itself doesn't change. The picture is not a print file.

## In code

The `qrdx` npm package (`npm install qrdx`, version 0.0.70 or later; earlier versions don't have these functions) makes the same files without a browser. Import them from `qrdx/core`: the plain `qrdx` entry also loads React, so in a Node script without React it fails.

- `getQRAsSTL(props, { widthMm, moduleHeightMm, baseMm, raise })` returns the STL's bytes (`Uint8Array`), one solid.
- `getQRAs3MF(props, options)` returns a promise of the 3MF's bytes, the plate and the modules in two colors.
- `toIsometricSVGString(props, { size, height, view, raise, plate, background })` returns the 3D picture as SVG markup. In Node, `getQRAsIsometricPNG(props, options)` from `qrdx/node` returns it as PNG bytes (install `@resvg/resvg-js` next to it).

```ts
import { writeFileSync } from "node:fs";
import { getQRAs3MF, getQRAsSTL } from "qrdx/core";

const props = { value: "https://example.com/menu", fgColor: "#111111", bgColor: "#ffffff" };
writeFileSync("qr-code.stl", getQRAsSTL(props, { widthMm: 40 }));
writeFileSync("qr-code.3mf", await getQRAs3MF(props, { widthMm: 40 }));
```

`props` are the same design props the library's other functions take. The same width, height and base ranges apply (Sizing a print), and a value outside its range throws a `RangeError`.

## Sizing a print

- **Default:** each module is 1 mm, so the code is as many millimeters wide as it has modules, quiet zone included. A small code is 25 modules across; with a quiet zone of 4 modules on each side that is 33, so it prints 33 mm wide.
- **Width:** anything from 10 to 1,000 mm. Go bigger, not smaller: a common 0.4 mm nozzle needs about a millimeter per module to draw each light gap between two dark modules as a line of its own.
- **Scanning distance:** at 1 mm modules a code scans from about 25 cm. Twice the width scans from twice as far.
- **Module height:** 1 mm by default, from 0.2 to 20 mm. The code is read from above, so it only needs a few clean layers.
- **Base:** 2 mm by default, from 0.4 to 20 mm. A thicker plate is stiffer and warps less.

## What the model holds

- **Square modules.** The model is built from the code's grid, so every module is a square and the corner eyes print as squares. Dot patterns and eye styles don't carry over.
- **No logo.** The modules under a logo stay clear, as on screen, but the logo isn't printed.
- **The quiet zone.** The plate includes the design's margin, and never less than 2 modules on each side.
- **Two colors.** The plate takes the background color and the raised modules the dot color. A gradient prints as its first color.

## One color or two

**Color makes the code readable, not height.** A code printed in a single filament differs from its plate only in height, and scanners don't read that.

- **STL** is one solid: the plate and the modules fused. For two colors, change filament (or pause and swap) at the height where the modules start, which is the base thickness. The dialog shows that height.
- **3MF** holds the plate and the modules as two parts in the code's two colors, for printers with more than one filament.

Use a dark filament for the modules and a light one for the plate. With the light modules raised, the colors stay where they are, so the code is never inverted.

## Check it

- Print one at the size wanted and scan it with a phone before printing many.
- If it doesn't read, look for glare on the tops of the modules and tilt the phone or the code a little.
- Keep the quiet zone clear: no text or border right against the code.

## Pitfalls

- **Don't claim you made the file.** You designed the code; the person downloads the model.
- **The editor link carries the style, and at most a web address.** Any other content is typed by the person (`playgroundLeftOut` in the answer lists `content`), and a logo the design had is left out too. That doesn't matter for a print, which has no logo. For a 3D picture with a logo, the person adds it again under the editor's Logo tab.
- **A keychain-sized code is at the limit.** At 20 mm wide, a 33-module code has 0.6 mm modules, under what a 0.4 mm nozzle draws cleanly. Say so, and suggest a larger piece or a finer nozzle.
- **This skill covers the 3D picture and the print model only.** It has no steps for 3D scenes.

More: https://qrdx.dev/docs/features/3d-printing
