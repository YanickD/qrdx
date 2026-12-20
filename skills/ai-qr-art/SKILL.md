---
name: ai-qr-art
description: Make AI QR art with QRdx, a QR code painted into artwork from a description that is checked to scan. Covers the three modes (the art inside the code, a scene with the code in its middle, or the person's own photo), the quick looks such as watercolor, anime and pixel art, the visibility and creativity settings, seeds for variations, and encoding a dynamic code so the link can change later. Use when the user says "AI QR code", "artistic QR code", "QR code art", "turn my QR code into a painting", "QR code that looks like a picture", "paint a QR code into this photo", "make an AI art QR for this link", or asks for a code in a named art style. Needs a QRdx API key; each image uses one of the AI art images of the key's workspace.
license: MIT
compatibility: Needs a QRdx API key and network access to api.qrdx.dev, or the QRdx MCP server (https://mcp.qrdx.dev/mcp) with that key on the connection. Calls take up to a minute.
metadata:
  version: "1.0.0"
---

# AI QR art

QRdx paints a QR code into AI artwork from a description, then checks the image scans. Where the model's image doesn't scan as drawn, QRdx strengthens the code just enough on the model's own pixels and tells you how.

**This one is not free and not keyless.** Every image that succeeds uses one of the monthly AI art images of the QRdx workspace the API key belongs to. The numbers per plan are on https://qrdx.dev/docs/plans-and-limits. A call that fails, or whose image can't be made to scan, uses none.

There are two ways in, and both need the key:

- **The REST API:** `POST https://api.qrdx.dev/v1/art` with `Authorization: Bearer $QRDX_API_KEY`. The key needs the `codes:write` scope (full access keys have it).
- **The `generate_ai_art` tool** of the QRdx MCP server. The server lists it **only when the connection carries an API key**. If the tool isn't in your tool list, the connection has no key: don't call it, and don't tell the user it exists for them.

**Without a key, don't try.** Tell the person they can make the same art themselves in the AI art studio at https://qrdx.dev/ai/art, or create an API key in QRdx under Settings → API keys & apps and set it as `QRDX_API_KEY`. Never ask them to paste the key into the chat, never print it, never write it to a file.

## Workflow

1. **Get the content and the idea.** What should the code open, and what should the picture show? A short link scans best: for a long URL, or when the link may change after printing, encode a dynamic code instead (step 3).
2. **Pick a mode** and, if the user named a style, a quick look (tables below).
3. **Say what it costs before you call:** "This uses 1 of your workspace's AI art images for this month." Ask before making more than one. Variations cost one each.
4. **Call it**, with a client timeout of at least 60 seconds (90 is safe):

   ```bash
   curl -sS https://api.qrdx.dev/v1/art \
     -H "Authorization: Bearer $QRDX_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"text": "https://example.com/menu", "prompt": "a koi pond at dusk", "style": "watercolor"}' \
     --max-time 90 -o art.json
   ```

   Or get the PNG itself:

   ```bash
   curl -sS "https://api.qrdx.dev/v1/art?format=png" \
     -H "Authorization: Bearer $QRDX_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"text": "https://example.com/menu", "prompt": "a lighthouse on a cliff, woodcut print"}' \
     --max-time 90 -D art-headers.txt -o art.png
   ```

   With the MCP tool, pass the same fields as the arguments of `generate_ai_art`.
5. **Read the answer.** The JSON's `data` has the image as a `data:` URL in `imageUrl` (QRdx keeps no copy, so save it), the `seed`, the `mode`, `blend` (how the image was made to scan) and, next to `data`, `credits` (what's left this month). With `format=png` those come as the `X-QRdx-Seed`, `X-QRdx-Mode`, `X-QRdx-Blend` and `X-QRdx-Credits-Remaining` headers. If the status isn't 200, the body is a JSON error, not an image: read it before you call the file a picture.
6. **Check the file**: read the PNG back as the qr-scan-check skill describes and confirm it holds the content. QRdx has already checked it; this confirms the file you saved.
7. **Tell the user** what it scans to, the mode and look, the seed (so they can ask for a similar one), how many images are left, and, when `blend` isn't `none`, that the code was strengthened to scan.

## Modes

| `mode` | What you get | Use it when |
| --- | --- | --- |
| `code` (default) | The code is the whole picture: the artwork painted into its modules, with plain finder squares and a light quiet zone | Reliability matters most. It scans most reliably |
| `scene` | A picture painted from the description first, then the code painted into its middle, so the picture runs through the code | The user wants a picture that contains a code. Takes longest |
| `photo` | The same with the user's own `photo` as the picture | They give a photo. Send `photo` with this mode only |

## Quick looks

Send one as `style` with your own `prompt`: `watercolor`, `oil-painting`, `anime`, `cartoon`, `pixel-art`, `pop-art`, `charcoal`, `ink`, `cyberpunk`, `fantasy`, `photographic`, `low-poly`, `papercut`. Any other value is a `400`. For a style that isn't in the list, describe it in the `prompt` instead.

## Fields

| Field | Default | What it does |
| --- | --- | --- |
| `text` | | What the code holds, up to 300 characters. Send this or `code` |
| `code` | | The `id` of one of the workspace's dynamic codes, instead of `text`. The art then holds the code's short link, so where it goes can change after printing and its scans are counted |
| `prompt` | written for you | The artwork, in plain words, at least 3 characters. Left out, QRdx writes one and returns it as `writtenPrompt` |
| `mode` | `code` | `code`, `scene` or `photo` |
| `style` | | A quick look's id |
| `negativePrompt` | | What to keep out of the picture |
| `visibility` | `50` | 0 to 100 in steps of 5. Higher shows the code more clearly; lower favors the picture |
| `creativity` | `45` | 0 follows the prompt literally; 100 interprets it freely |
| `seed` | random | Send a seed from an earlier answer for a similar image |
| `reference` | | An image for colors and shapes, such as a logo or a palette: a PNG or JPEG `data:` URL, about 512 px on its longest side, at most 600 KB |
| `photo` | | Photo mode only: a PNG or JPEG `data:` URL, cropped square at about 1,024 px, at most 1 MB |

Photos and reference images go to the model and are discarded; QRdx doesn't store them. Only send a photo the user gave you for this.

## What the errors mean

| Status and code | Do |
| --- | --- |
| `401 UNAUTHORIZED` | No key or a wrong one. Check `QRDX_API_KEY` is set. Don't echo it |
| `403 INSUFFICIENT_SCOPE` | The key can't write. Ask for one with full access |
| `400 AI_ART_TEXT_TOO_LONG` | Shorten `text`, or send a dynamic code's `code` |
| `402` or `429 AI_ART_CREDITS_EXHAUSTED` | The month's images are used. They reset on the 1st. Say so and stop |
| `429 AI_ART_DAILY_LIMIT` | A person can make 25 a day. Try again tomorrow (UTC) |
| `413 AI_ART_IMAGE_TOO_LARGE` | Downsize the `photo` or `reference` |
| `502 AI_ART_UNSCANNABLE` | No image could be made to scan. Try a higher `visibility` or another seed. No image was used |
| `502 AI_ART_FAILED` | The model failed or declined the prompt. Reword it or try again |
| `503 AI_ART_BUSY` | Wait a minute and try again |
| `504 AI_ART_TIMEOUT` | The model took too long (most often in scene mode). Try again, or use `code` mode |

## Pitfalls

- **Don't loop.** A retry after `AI_ART_FAILED`, `AI_ART_BUSY` or `AI_ART_TIMEOUT` is fine once or twice. Ten tries to "get a better one" spends ten images: ask first.
- **The content is fixed in the picture.** With `text`, the art can't be pointed anywhere else later. For anything printed, prefer `code` with a dynamic code's id.
- **Low visibility looks better and scans worse.** If the art is going on a poster or packaging, stay at 50 or higher, and tell the user to test the print with two phones.
- **Print size:** the API returns a 1,024 px square PNG, which prints sharply up to about 8.7 cm wide at 300 pixels per inch. QRdx's own app also offers a 2,048 px print copy of art made there; this API and the MCP tool don't return one.
- **Don't promise a look.** The model interprets the prompt; describe what was asked, and let the user judge the result.

More: https://qrdx.dev/docs/developers/ai-art-api
