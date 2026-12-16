---
name: dynamic-qr
description: Create and manage dynamic QR codes with QRdx. A dynamic code encodes a short link, so where it goes can be changed after it's printed and its scans are counted. Covers making a code with a design, finding a code, pointing it at a new address, and reading its scan numbers, through the QRdx MCP server (the person signs in to QRdx) or the QRdx REST API (an API key). Use when the user says "make a QR code I can change later", "editable QR code", "trackable QR code", "change where my QR code goes", "update the link behind this code", "how many scans did my code get", "list my QR codes", or is printing menus, flyers, packaging or signs whose link may change. For a code that never changes, use the generate-qr skill instead.
license: MIT
compatibility: Needs network access to the QRdx MCP server (https://mcp.qrdx.dev/mcp) with the person signed in to QRdx, or to api.qrdx.dev with a QRdx API key.
metadata:
  version: "1.0.0"
---

# Dynamic QR codes

A static QR code holds the address itself, so it can never change. A **dynamic** code holds a QRdx short link (`qrdx.dev/q/…`) that forwards to a destination. Change the destination and every printed copy goes to the new place. QRdx also counts the scans.

Dynamic codes live in a QRdx workspace, so they need an account. There are two ways to reach it:

- **The QRdx MCP server** (`https://mcp.qrdx.dev/mcp`, connected by the QRdx plugin). Four tools: `create_dynamic_code`, `list_codes`, `get_code_stats`, `update_code_destination`. The first call makes the client ask the person to sign in to QRdx; people without an account can sign up on that screen. No key is typed anywhere.
- **The REST API** (`https://api.qrdx.dev/v1`) with an API key the person makes in QRdx under Settings → API keys & apps. Use it in scripts and where there's no MCP client.

The QRdx CLI makes static codes only.

**Secrets.** Read the API key from an environment variable (`$QRDX_API_KEY`). Never ask the person to paste a key into the chat, never print it, and never write it to a file.

## Before you make one

Ask yourself whether the code needs to be dynamic. If the link will never change and nobody needs scan counts, a static code (generate-qr skill, or the `design_qr` tool) is simpler and needs no account. Say which one you're making and why.

Each plan includes a number of active dynamic codes; the numbers are on https://qrdx.dev/docs/plans-and-limits. When a workspace is at its limit, creating a code fails with a message that says so. Pass that on; don't retry.

## With the MCP server

### Create a code

1. Optional: design it first with `design_qr` (content `{ "type": "url", "url": "<destination>" }` and a style). Keep the `qrdxStyle` it returns.
2. Call `create_dynamic_code`:

   ```json
   {
     "destinationUrl": "https://example.com/spring-menu",
     "title": "Spring menu",
     "style": { "fgColor": "#0B3D2E", "bgColor": "#FFF8E7", "bodyPattern": "rounded" }
   }
   ```

   `destinationUrl` is a full `http(s)` URL. `title` (up to 100 characters) is the code's name in the dashboard. `style` is the `qrdxStyle` from step 1; leave it out for the workspace's default theme.
3. The answer has the short link, the code as a PNG with image URLs, the code's `id` and a dashboard link. Tell the person all four, and that the printed code keeps working when the destination changes.

### Change where a code goes

1. Find the code: `list_codes` with `{ "q": "menu" }` searches titles, short links and destinations. Take its `id`.
2. **Say what will change and wait for a yes.** This redirects a code that may already be printed: "Spring menu (qrdx.dev/q/…) goes to A now. Point it at B?"
3. Call `update_code_destination` with `{ "id": "<id>", "destinationUrl": "https://example.com/summer-menu" }`.
4. Confirm the new destination from the answer.

A code that opens a QRdx hosted page instead of a website is changed in the dashboard, not with this tool.

### Read the scans

Call `get_code_stats` with `{ "id": "<id>", "range": "30d" }`. `range` is `7d`, `30d` (default), `90d`, `6m`, `365d`, `1095d` or `all`. It returns scans and unique visitors in the range, all-time scans, the last scan, the top countries, devices and operating systems, and scans per day. How far back it reaches depends on the plan.

Report the numbers as they are. Don't call a change a trend from a few days of data.

## With the REST API

```bash
# Create a code. The response's data.shortLink is what the QR code encodes.
curl -fsS https://api.qrdx.dev/v1/codes \
  -H "Authorization: Bearer $QRDX_API_KEY" -H "Content-Type: application/json" \
  -d '{"destinationUrl":"https://example.com/spring-menu","title":"Spring menu"}'

# Draw the code for that short link (the image API needs no key)
curl -fsS -o spring-menu.svg "https://api.qrdx.dev/v1/qr?data=<shortLink>"

# Find a code by its title, destination or short link
curl -fsS "https://api.qrdx.dev/v1/codes?q=menu" -H "Authorization: Bearer $QRDX_API_KEY"

# Point it somewhere else (send only the fields to change)
curl -fsS -X PATCH https://api.qrdx.dev/v1/codes/<id> \
  -H "Authorization: Bearer $QRDX_API_KEY" -H "Content-Type: application/json" \
  -d '{"destinationUrl":"https://example.com/summer-menu"}'

# Scan analytics for the last 30 days
curl -fsS "https://api.qrdx.dev/v1/codes/<id>/scans?range=30d" -H "Authorization: Bearer $QRDX_API_KEY"
```

`PATCH` also takes `title`, `style` and `"archived": true`, which stops the code redirecting and frees its place in the plan (`false` brings it back). Deleting is `DELETE /v1/codes/<id>`: it removes the code and its scan history for good, and the short link stops working at once, so every printed copy is dead. Offer archiving first, and delete only after a clear yes.

The full reference, with every field: https://qrdx.dev/docs/developers/rest-api

## What the errors mean

| You see | It means | Do |
| --- | --- | --- |
| The client asks to sign in, or the MCP call answers `401` | The person isn't signed in to QRdx on this connection | Let them sign in, then call again |
| `401 UNAUTHORIZED` from the REST API | No key, or a wrong one | Check `$QRDX_API_KEY` is set; never echo it |
| `403 INSUFFICIENT_SCOPE` | The key's scope doesn't allow this (writes need `codes:write`) | Ask for a key with full access |
| `402 CODE_FROZEN` | The workspace has more active codes than its plan includes, and this one is frozen. It still records scans, but its analytics and edits need an upgrade or archiving other codes | Say exactly that, with the total scans the answer includes |
| `402 LIMIT_REACHED` | The workspace has as many active dynamic codes as its plan includes | Offer to archive an old code, or point to the plans page |
| `402 PLAN_REQUIRED` | The request uses something the workspace's plan doesn't include, such as creating many codes in one request or a custom back-half | Say which part, and make the code without it if that still does the job |
| `422 UNSAFE_DESTINATION` | The destination is flagged for malware, phishing or unwanted software | Tell the person. Don't try to get around it |
| `429` | Too many requests | Wait the seconds in `Retry-After` |

## Pitfalls

- **Print the short link's code, not the destination's.** If you draw a QR code straight from the destination URL, it's static again.
- **Don't shorten a QRdx short link again** with another service: it adds a second redirect that QRdx can't keep alive.
- **Test before printing.** Scan the code with a phone and check it lands on the destination.
- **One code per placement** (one for the poster, one for the flyer) if the person wants to compare where scans come from.

More: https://qrdx.dev/docs/dynamic-qr-codes
