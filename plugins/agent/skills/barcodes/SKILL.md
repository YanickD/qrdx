---
name: barcodes
description: Make a 1D or 2D barcode with QRdx and get it as SVG, PNG, PDF or EPS. Covers EAN-13, EAN-8, UPC-A, UPC-E, ISBN, ISSN, ISMN, ITF-14, GS1-128, GS1 DataBar, Code 128, Code 39, Code 93, Codabar, USPS Intelligent Mail, Data Matrix, PDF417, Aztec, Micro QR, rMQR, MaxiCode and DotCode. QRdx checks the value against the format's rules and adds or verifies the check digit. Use when the user says "make a barcode", "generate an EAN-13", "UPC for this product", "ISBN barcode for my book", "Code 128 label", "GS1-128 pallet label", "Data Matrix for this serial number", "what's the check digit", or needs barcodes for product labels, packaging or shipping. For QR codes use the generate-qr skill instead.
license: MIT
compatibility: Needs network access to the QRdx MCP server (https://mcp.qrdx.dev/mcp) or to api.qrdx.dev. No account or API key.
metadata:
  version: "1.0.0"
---

# Barcodes

Draw a barcode with QRdx. There are two ways in, and they make the same image:

- **The `generate_barcode` tool** of the QRdx MCP server, when it is connected (the QRdx plugin connects it).
- **The barcode image API**, a plain URL that needs no key: `https://api.qrdx.dev/v1/barcode`. Use it with `curl` when the MCP server isn't connected, or to save a file.

The QRdx CLI doesn't make barcodes. Don't look for a `barcode` command in it.

Both ways send the value to QRdx's servers to draw it. If the value is private, use the `POST` form in step 4 so it stays out of URLs and logs.

## Workflow

1. **Pick the format** from what the barcode is for (table below). If the user names a format, use it. If they only say "a barcode for my product", ask which one their retailer or marketplace wants; don't guess between EAN-13 and UPC-A.
2. **Take the value as the user gave it.** Don't work out a check digit yourself. Leave it off and QRdx adds it, or send the full number and QRdx verifies it.
3. **Draw it.** With the MCP server:

   ```json
   { "format": "ean13", "data": "590123412345" }
   ```

   passed to `generate_barcode`. The answer says what was added (`Check digit 7 added.`), shows a PNG, and lists image URLs. Without the MCP server, or to write a file:

   ```bash
   curl -fsS -o barcode.png "https://api.qrdx.dev/v1/barcode?format=ean13&data=590123412345&type=png"
   ```

4. **For a private value**, send JSON instead of a URL (same fields, the response is not cached):

   ```bash
   curl -fsS -o label.png https://api.qrdx.dev/v1/barcode \
     -H "Content-Type: application/json" \
     -d '{"format":"code128","data":"<value>","type":"png"}'
   ```

5. **If QRdx refuses the value**, pass its message on as it is. It names the problem (`The check digit should be 7, not 0`). Never change the user's digits to make a number pass: a wrong check digit usually means a typo in the number.
6. **Tell the user** the format, the full value that was encoded (with the check digit QRdx added), the file or URL, and that retail numbers must be ones they own (see Pitfalls).

## Formats

| `format` | For | Takes |
| --- | --- | --- |
| `ean13` | Retail products outside North America | 12 digits (check digit added) or 13 (checked) |
| `ean8` | Small retail packs | 7 digits or 8 |
| `upca` | Retail products in North America | 11 digits or 12 |
| `upce` | Small packs in North America | 6 to 8 digits, or a 12-digit UPC-A that can be shortened |
| `isbn` | Books | An ISBN-13 or a whole ISBN-10 (converted to 978), hyphens optional; a 2- or 5-digit add-on after a space |
| `issn` | Magazines and journals | The ISSN (`0317-8471`), then an optional 2-digit sequence variant and add-on, with spaces between |
| `ismn` | Printed music | 13 digits starting 979-0, or the old form starting with M |
| `itf14` | Cartons and cases | 13 digits or 14 |
| `gs1-128` | Logistics labels | Application Identifiers in brackets: `(01)09501101530003(17)261231(10)AB-123` |
| `gs1-databar` | Loose produce, coupons | A GTIN: `(01)` and 14 digits, or 13 |
| `gs1-databar-expanded` | A GTIN with extra data | Application Identifiers in brackets, as for `gs1-128` |
| `code128` | Internal labels, shipping | Up to 80 printable ASCII characters |
| `code39` | Older industrial systems | Up to 40 capitals, digits, spaces and `- . $ / + %` |
| `code93` | A denser Code 39 | The same characters; its two check characters are added |
| `codabar` | Libraries, blood banks | A start and a stop letter A to D around digits and `- $ : / . +` |
| `intelligent-mail` | USPS mail | The 20-digit tracking code, then a routing ZIP Code of 0, 5, 9 or 11 digits |
| `datamatrix` | Small parts, electronics | Any text up to 1,000 characters |
| `pdf417` | IDs, boarding passes | Any text up to 1,000 characters |
| `aztec` | Tickets | Any text up to 1,000 characters |
| `microqr` | Very small labels | Text up to 35 digits, 21 capital letters or 15 characters |
| `rmqr` | Long, narrow labels | Text up to 361 digits or 150 characters |
| `maxicode` | UPS parcels | A UPS carrier message (postcode, country, service class, then the rest) or Latin-1 text; `scale` 4 to 10 |
| `dotcode` | High-speed printing lines | Text, up to about 390 letters or 780 digits |

Case and dashes in the format name don't matter: `EAN-13` works too.

## Options

The tool and the URL take the same options.

| Option | Default | What it does |
| --- | --- | --- |
| `type` (URL only) | `svg` | The file: `svg`, `png`, `jpg`, `webp`, `avif`, `bmp`, `pdf` or `eps`. The tool returns a PNG and lists the URLs of the others |
| `scale` | `4` | Pixels per module in raster images, 1 to 10 |
| `height` | by format | Bar height of linear barcodes in millimeters, 5 to 60 |
| `quietZone` | the format's minimum | Blank margin in modules |
| `text` | `true` | Print the digits or text under the bars |
| `fg`, `bg` | `000000`, `ffffff` | Bar and background colors as hex. In a URL leave out the `#` |
| `rotate` | `0` | Clockwise: 0, 90, 180 or 270 |
| `include_svg` (tool only) | `false` | Also return the SVG markup, to save an `.svg` file |

For print, ask for `type=pdf` or `type=eps`: they are vectors and stay sharp at any size. SVG, PDF and EPS come out at one point (0.353 mm) per module.

## Examples

Each of these was run against the live API; the notes say what came back.

```bash
# EAN-13 from 12 digits: QRdx adds the check digit (7)
curl -fsS -o ean13.png "https://api.qrdx.dev/v1/barcode?format=ean13&data=590123412345&type=png"

# UPC-A from 11 digits, bigger pixels
curl -fsS -o upca.png "https://api.qrdx.dev/v1/barcode?format=upca&data=03600029145&type=png&scale=6"

# ISBN with a 5-digit price add-on
curl -fsS -o isbn.png "https://api.qrdx.dev/v1/barcode?format=isbn&type=png&data=978-1-873671-00-9%2052250"

# Code 128 as a vector PDF for print
curl -fsS -o shelf.pdf "https://api.qrdx.dev/v1/barcode?format=code128&data=SHELF-A12-0042&type=pdf"

# GS1-128 logistics label, brackets around each Application Identifier
curl -fsS -o pallet.png "https://api.qrdx.dev/v1/barcode?format=gs1-128&type=png&data=(01)09501101530003(17)261231(10)AB-123"

# Data Matrix as SVG
curl -fsS -o part.svg "https://api.qrdx.dev/v1/barcode?format=datamatrix&data=SN-2026-000417"

# A wrong check digit: HTTP 400, and the message says which digit it should be
curl -sS "https://api.qrdx.dev/v1/barcode?format=ean13&data=5901234123450"
```

`curl -f` makes a refused value fail the command instead of saving the error as the image. Run the command again without `-f` and `-o` to read the reason.

## Pitfalls

- **QRdx draws numbers; it doesn't issue them.** EAN, UPC, ITF-14 and GS1 numbers are licensed to companies by GS1, and ISBNs, ISSNs and ISMNs come from national agencies. An invented number makes a valid image that a shop's till won't know. Say so when the user has no number yet.
- **Don't shrink a retail barcode freely.** Keep the quiet zone QRdx adds, and keep dark bars on a light background. Light bars on a dark background don't read on most tills.
- **These are static.** A barcode's value can't change after printing, and its scans aren't counted. For a code whose destination can change, the user wants a dynamic QR code: see the dynamic-qr skill.
- **Saving a barcode to a QRdx workspace** needs an API key: with one on the MCP connection the server also lists `save_barcode`, and the REST API has `/v1/barcodes`. Without a key that tool isn't offered; don't promise it.
- **Limit:** 300 requests a minute per IP address. The same URL always returns the same bytes, so fetch each image once.

More: https://qrdx.dev/docs/developers/barcode-api
