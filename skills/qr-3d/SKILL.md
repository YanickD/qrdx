---
name: qr-3d
description: Get a QR code in 3D with QRdx, either as a 3D picture (the code drawn as raised blocks, a PNG or SVG for slides, sites and posts) or as a model for a 3D printer (an STL or a 3MF with a base plate and raised modules, sized in millimeters). Today both are made in the QRdx web editor, so this skill designs the code, hands over the editor link and walks the person through the download, with the right width, heights and colors for a print that scans. Use when the user says "3D QR code", "3D print a QR code", "STL of a QR code", "3MF QR code", "QR code for my 3D printer", "isometric QR code", "QR code as blocks", "raised QR code", "QR keychain, coaster, sign or plaque", or asks what size to print a 3D code.
license: MIT
compatibility: Designing the code needs network access to the QRdx MCP server (https://mcp.qrdx.dev/mcp). The 3D files are downloaded by the person in a web browser at qrdx.dev. No account or API key.
metadata:
  version: "1.0.0"
---

# QR codes in 3D

QRdx makes two 3D things from a code:

- **A 3D picture**: the code drawn as raised blocks, saved as a PNG or SVG. It is a picture for slides, sites and posts, and it still scans.
- **A 3D print model**: an STL or 3MF file with a base plate and raised modules, for a 3D printer.

**Where they come from today.** Both are made in the QRdx web editor's Download dialog, by a person in a browser. The QRdx CLI, the MCP server and the REST API don't make 3D files, and the `qrdx` npm package as published at 0.0.69 doesn't export the 3D functions. So don't look for a flag, a tool or an endpoint, and don't write an STL yourself: design the code, hand over the editor link, and guide the download. Say plainly that the last step is theirs.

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
4. **Give the person the `playground_url`** from the answer. It opens that design in the QRdx editor. Without the MCP server, send them to https://qrdx.dev/playground to type the content there.
5. **Walk them through the download** (next two sections).
6. **For a print, give the numbers**: the width, the module size it gives, and how far it scans from (Sizing).

## The 3D print model, in the editor

1. Open **Download**.
2. Under **More formats**, pick **3D**, then **3D print model**.
3. Set the code's width in millimeters, the **Module height**, the **Base**, and which modules are **Raised** (dark or light). Under the width, the dialog shows the module size and how far the code scans from.
4. Pick **STL · one part** or **3MF · two colors**, and download.

## The 3D picture, in the editor

1. Open **Download**, then **More formats**, then **3D**, then **3D picture**.
2. Choose the **Block height** (Low, Medium or High) and the **View** (Front or Corner).
3. Download the PNG or SVG.

In the 3D picture the corner eyes are drawn as rounded squares so that the code scans; the design itself doesn't change. The picture is not a print file.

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
- **The editor link leaves out a logo** the design had. That doesn't matter for a print, which has no logo. For a 3D picture with a logo, the person adds it again under the editor's Logo tab.
- **A keychain-sized code is at the limit.** At 20 mm wide, a 33-module code has 0.6 mm modules, under what a 0.4 mm nozzle draws cleanly. Say so, and suggest a larger piece or a finer nozzle.
- **This skill covers the 3D picture and the print model only.** It has no steps for 3D scenes.

More: https://qrdx.dev/docs/features/3d-printing
