---
name: qr-brand-kit
description: Turn a brand's colors and logo into a QR code style that still scans, with QRdx. Picks which brand color goes on the dots, the eyes and the background, checks contrast, places a logo with the right error correction, runs QRdx's scan check and keeps the result as a reusable style for every later code. Use when the user says "make a QR code in our brand colors", "on-brand QR code", "QR with our logo", "match our brand guidelines", "create a QR style for the company", "brand kit for QR codes", "our QR codes should all look the same", or hands over hex colors and a logo and asks for a code.
license: MIT
compatibility: Needs network access to the QRdx MCP server (https://mcp.qrdx.dev/mcp). The local route needs Node.js 22 or later and the npm registry. No account or API key.
metadata:
  version: "1.0.1"
---

# QR brand kit

Make one QR code style from a brand's colors and logo, prove it scans, and reuse it. The work is choosing where each color goes: a scanner needs dark shapes on a light ground with clear space around them, and most brand palettes can give it that.

The main route uses two tools of the QRdx MCP server (connected by the QRdx plugin): `design_qr`, which draws the code, scores how well it scans and repairs the style when it has to, and `list_options`, which lists every accepted value. The last section does the same job on this machine with the QRdx CLI.

## Workflow

1. **Collect the brand.** Ask for the hex colors and what each is for (primary, accent, background), the logo, and where the code will be used (screen, print, packaging). If they give a website instead, ask for the hex values; don't guess colors from a description.
2. **Assign the colors.** Rules that hold for every brand:
   - **Dots (`fgColor`)**: the darkest brand color. It needs a contrast of at least 4.5:1 with the background.
   - **Background (`bgColor`)**: white or the lightest brand color. Never put the dark color here: light dots on a dark background fail in many scanner apps.
   - **Corner eyes (`eyeColor`)**: the accent, if it is also dark enough against the background (same 4.5:1). Otherwise use the dot color.
   - **Eye centers (`dotColor`)**: the dot color or the accent.
   - A bright accent that fails contrast (yellow, a light orange, a pastel) still has a place: use it as the frame color, not in the code.
3. **Pick shapes that fit the brand's feel**, staying with ones that scan well: `rounded` or `square` dots, `square`, `rounded` or `gear` eyes. Call `list_options` for the full lists before using anything else.
4. **Design and check it.** Call `design_qr`:

   ```json
   {
     "content": { "type": "url", "url": "https://example.com/menu" },
     "style": {
       "fgColor": "#0B3D2E",
       "bgColor": "#FFF8E7",
       "eyeColor": "#C2410C",
       "dotColor": "#0B3D2E",
       "bodyPattern": "rounded",
       "cornerEyePattern": "rounded",
       "cornerEyeDotPattern": "rounded",
       "level": "H",
       "logo": "link",
       "frame": { "style": "banner-bottom", "text": "See the menu" }
     }
   }
   ```

   The style keys are exactly these: `fgColor`, `bgColor`, `eyeColor`, `dotColor`, `bodyPattern`, `cornerEyePattern`, `cornerEyeDotPattern`, `level`, `margin`, `logo`, `frame`, `gradients`, `finish`. A key the tool doesn't know is dropped without an error. The answer may name the dropped keys under `ignored` and at the start of its text; whether it does or not, **compare the `style` in the answer with what you sent** before you show the code.
5. **Read the answer.**
   - `score` and `grade`: 85 or more is `great`, ready to print.
   - `changes`: what QRdx changed to make it scan, such as `Darkened the dots (#F5D0A9 → #655646) for contrast`. If a brand color was changed, tell the user which and why, and offer the fix from step 2 (move that color to the frame).
   - `stillFailing`: warnings that remain, each with a `fix`. Pass on the ones that matter for where the code will be used.
   - `fellBack: true`: three repairs weren't enough and the code is plain black on white. Go back to step 2 with darker dots.
   - `qrdxStyle`: **this is the brand kit.** Keep it.
6. **Reuse the kit.** Pass the saved `qrdxStyle` as `style` to `design_qr` for each new code, or to `generate_qr_code` (as `style`, with the new `data`) for quick codes and public image URLs, or to `create_dynamic_code` for a dynamic code. Give the user the JSON too, so they can keep it with their brand files.
7. **Show it.** Give the image, the score, the colors as assigned, anything QRdx changed, and the `playground_url`, which opens the style in the QRdx editor for more changes. The link carries the style, and a web address when that is the content. If the editor opens on a sample code, or `playgroundLeftOut` lists `content`, the person types their content there.

## The logo

- **A quick icon or a known brand mark:** set `logo` to `wifi`, `location`, `phone`, `email`, `link`, `file`, `calendar`, `whatsapp` or `instagram`, or to a brand's slug from Simple Icons (`spotify`, `paypal`). Add `:black` or `:white` for those colors. QRdx draws it in the center.
- **The company's own logo file:** `design_qr` takes it as `logo_file_id`, a file the person uploaded to their QRdx workspace. That needs the person signed in to QRdx on the connection, or an API key on it. Without either, use the CLI route below with the logo's public URL, or give the `playground_url` and tell the person to add the logo under the editor's Logo tab.
- Use `"level": "H"` with any logo. The logo hides modules, and H lets a scanner rebuild the most.
- The `playground_url` doesn't carry the logo either (`playgroundLeftOut` in the answer says so). Tell the user to add it again in the editor.
- Only use a company's logo for that company's own codes.

## The same kit with the CLI

The QRdx CLI draws on this machine and can fetch a logo from a URL. It has no scan check, so check the result as the qr-scan-check skill describes.

```bash
npx @qrdx/cli@0.0.23 generate "https://example.com/menu" -o brand.png --size 1024 \
  --fg "#0B3D2E" --bg "#FFF8E7" --eye-color "#C2410C" \
  --body rounded --eye rounded --dot rounded --level H --margin 4 \
  --frame banner-bottom --frame-text "See the menu" --frame-color "#0B3D2E"
```

Add `--logo "<public image URL>"` for the company's logo. The generate-qr skill lists every flag and value.

## Pitfalls

- **Contrast is measured, not judged by eye.** Mid-tone brand colors (a medium blue on a light grey) look fine and still fail. Trust the score.
- **Gradients:** both ends of a gradient need the same contrast as a solid color. A gradient that fades to a light tint loses modules at the light end.
- **Keep the quiet zone.** `margin` 4 is the default and the right value. Don't trade it for a bigger code.
- **Inverted codes** (light on dark) are the most common brand request and the most common failure. Offer a dark frame around a light code instead.
- **One style, many codes.** Change the content, not the style, between codes, so every code the brand prints looks the same.
- Saving the kit as a theme in a QRdx workspace is done with `save_template`, a tool the server lists only when the connection has a QRdx API key. Without it, the JSON is the kit.

More: https://qrdx.dev/docs/help/designing/colors-and-contrast
