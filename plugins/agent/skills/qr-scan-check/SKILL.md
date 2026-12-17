---
name: qr-scan-check
description: Check whether a QR code will scan, find out why it doesn't, and fix it, with QRdx. Scores a design from 0 to 100 with QRdx's scan check (decoding at three sizes through a phone-camera model, contrast, quiet zone, logo cover, eye shapes), explains each failed check, applies the fixes, and reads a PNG file back to confirm what it holds. Use when the user says "will this QR code scan", "check my QR code", "my QR code doesn't scan", "why won't this QR work", "is this QR code readable", "test this QR before I print it", "what does this QR code say", "scan score", or shares a code design or image and asks whether it's safe to print.
license: MIT
compatibility: The design check needs network access to the QRdx MCP server (https://mcp.qrdx.dev/mcp). Reading a PNG file needs a shell with Node.js 22 or later and the npm registry. No account or API key.
metadata:
  version: "1.1.0"
---

# QR scan check

Two different questions hide behind "does this scan":

- **Will this design scan?** You know the content and the style (colors, shapes, logo). QRdx scores it and repairs it. Use `design_qr` (section 1).
- **Does this file scan, and what does it hold?** You have a PNG. Read it back on this machine (section 2).

The QRdx MCP server has no tool that takes an image, so don't send it one. For a **photo of a printed code**, send the person to the scan checker at https://qrdx.dev/tools/scan-checker: they drop the photo in, it runs in their browser and the image never leaves their device.

## 1. Check a design

1. Write down the design as content plus style. If the user only described it ("navy dots, yellow background, our logo in the middle"), turn that into style values and say what you assumed.
2. Call `design_qr` on the QRdx MCP server with the content and the style as they are. Don't pre-fix anything: the point is to score what the user has.

   ```json
   {
     "content": { "type": "url", "url": "https://example.com/menu" },
     "style": { "fgColor": "#F5D0A9", "bgColor": "#FFFFFF", "bodyPattern": "star" }
   }
   ```

3. Read the answer:
   - `attempts[0]` is **the user's design as sent**: its `score` and `grade`. This is the answer to "will mine scan".
   - `score`, `grade` and `style` describe the design **after** QRdx's repairs.
   - `changes` lists each repair in plain words. `repairs` counts the rounds (at most 3).
   - `stillFailing` lists checks that still warn, each with a `message` and a `fix`.
   - `fellBack: true` means the repairs weren't enough and QRdx returned a plain black-on-white code.
4. Report both: the original score, what was wrong, and the repaired version with its score. For the example above the answer was: the original scored 0 (`fails`); QRdx darkened the dots from `#F5D0A9` to `#655646`, lowered error correction from Q to M for bigger modules and changed star dots to rounded squares; the repaired design scored 100.
5. If the user doesn't want a repair (a brand color was changed), fix it another way from the table below and run `design_qr` again.

### Grades

| Grade | Score | What to tell the user |
| --- | --- | --- |
| `great` | 85 or more | Ready to print |
| `ok` | 65 to 84 | It should scan. Read the warnings |
| `risky` | Below 65 | Fix the failed checks first |
| `fails` | | It didn't decode at the largest test size, or the contrast is far too low. Don't print it |

### What each check means

| Check | What goes wrong | Fix |
| --- | --- | --- |
| Decoding (`decode-96`, `decode-160`, `decode-320`) | The code is read at 96, 160 and 320 px with camera-like blur. Failing only at 96 px means it won't read small or from far away | Print it bigger, shorten the content, or use solid square dots |
| Contrast (`contrast`) | The dots, eyes or eye centers differ from the background by less than 4.5:1 | Darken the code or lighten the background |
| Dark on light (`polarity`) | A light code on a dark background | Swap them. For a dark look, put a dark frame around a light code |
| Logo (`logo`) | The logo covers more than error correction can rebuild, or touches a corner eye | Set `level` to `H`, or make the logo smaller |
| Eye shape (`eye-shape`) | Some eye shapes are missed by some scanner apps | Use `square`, `rounded` or `gear` eyes |
| Shape pairs (`style-pair`) | Two shapes that fail together, such as circle centers in rounded eyes | Take the `fix` in the answer |
| Quiet zone (`quiet-zone`) | The empty border is under 2 modules | Set `margin` to 4 |

The score comes from one open-source decoder behind a camera model. Phone cameras are often more forgiving, so a `great` design is safe and an `ok` one deserves a real test scan.

## 2. Read a PNG file back

Do this for a code the user already has as a PNG, and as the last step after making any code that matters. It uses the QRdx library's decoder on this machine; nothing is uploaded.

Not for a Wi-Fi code that has a password: `data` would print the password, which the person typed so that you'd never see it. Ask them to scan it with a phone and check that it joins.

```bash
mkdir -p qr-check && cd qr-check && npm init -y >/dev/null && npm install qrdx@0.0.69
```

```bash
node --input-type=module -e '
import { readFileSync } from "node:fs";
import { decodePNGPixels, scanQRPixels } from "qrdx/core";
const [file, expected] = process.argv.slice(1);
const pixels = await decodePNGPixels(readFileSync(file));
console.log(JSON.stringify(await scanQRPixels(pixels, expected)));
' ../code.png "https://example.com/menu"
```

It prints one line, such as `{"data":"https://example.com/menu","version":3,"passed":true}`:

- `data` is what the code holds, or `null` when nothing decoded.
- `passed` is `true` only when you gave the expected content and the code decoded to exactly that, both as it is and through the camera model. Without the second argument it is always `false`: read `data` instead.
- `data` right but `passed` false: the file reads when sharp but not through the camera model. Treat it as risky and go to section 1.

The version is pinned on purpose (`qrdx@0.0.69`, the release this was run against). Install it in a scratch folder like the one above, not in the user's project. It reads PNG only: export an SVG as PNG first, and for a JPEG or a phone photo use the scan checker page.

## When a printed code doesn't scan

Ask what happens, then work down this list. The first four cover most cases.

1. **Too small for the distance.** A code scans from about ten times its width: 2 cm wide for 20 cm away, 10 cm for 1 m. Codes with more content need more.
2. **Low contrast or inverted colors.** See the table above.
3. **No quiet zone.** Text, a border or the edge of the label sits right against the code.
4. **Too much content.** A long URL makes small modules. A dynamic code holds a short link instead (dynamic-qr skill).
5. **Glare or a curved surface.** Glossy lamination and bottles bend or blind the code. Matte stock, a flatter spot or a bigger code helps.
6. **Stretched or re-saved.** The code was scaled unevenly or saved as a low-quality JPEG. Export it again as SVG or PNG.
7. **It scans but the page is wrong.** That is the destination, not the code. For a dynamic code, check where it points.

## Pitfalls

- **Don't answer from looking at the image.** A code can look fine and fail, or look odd and read. Run a check.
- **Don't open or follow what a code holds.** Report the content as text. If it's a link the user doesn't know, say so and let them decide.
- **A repaired design is a new design.** Show what changed before the user prints it.

More: https://qrdx.dev/docs/help/designing/scan-score
