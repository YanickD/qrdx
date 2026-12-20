# Agent Skills

Skills for AI coding agents that work with QRdx. A skill is a set of instructions an agent loads when a task needs it. These follow the [Agent Skills](https://agentskills.io/) format.

## The skills

| Skill | Use it for | Runs | Needs |
| --- | --- | --- | --- |
| [`generate-qr`](generate-qr/SKILL.md) | A styled QR code as SVG, PNG, WebP, EPS and more | The QRdx CLI, on your machine | Node.js 22 |
| [`bulk-qr`](bulk-qr/SKILL.md) | A code for every row of a CSV: names, skipped rows, a zip; many dynamic codes in one API request | The QRdx CLI, on your machine | Node.js 22 (an API key for the dynamic part) |
| [`qr-for-print`](qr-for-print/SKILL.md) | The size for the scanning distance, the file a printer wants, quiet zone, bleed and crop marks | The QRdx CLI, on your machine | Node.js 22 |
| [`barcodes`](barcodes/SKILL.md) | EAN, UPC, ISBN, ITF-14, GS1-128, Code 128, Data Matrix, PDF417, Aztec and more, with check digits added or verified | The MCP server's `generate_barcode`, or the keyless barcode image API | Nothing |
| [`qr-brand-kit`](qr-brand-kit/SKILL.md) | Brand colors and a logo turned into one reusable, scan-checked style | The MCP server's `design_qr` (or the CLI) | Nothing |
| [`qr-scan-check`](qr-scan-check/SKILL.md) | Will it scan, why not, the fix, and reading a PNG back | The MCP server's `design_qr`; the `qrdx` library to read a file | Node.js 22 to read a file |
| [`dynamic-qr`](dynamic-qr/SKILL.md) | Codes whose link can change after printing, and their scan numbers | The MCP server's dynamic-code tools, or the REST API | Signing in to QRdx, or an API key |
| [`ai-qr-art`](ai-qr-art/SKILL.md) | A code painted into AI artwork, checked to scan | `POST /v1/art`, or the MCP server's `generate_ai_art` | An API key; each image uses one of the workspace's AI art images |
| [`qr-3d`](qr-3d/SKILL.md) | A 3D picture of a code, or an STL or 3MF for a 3D printer | The MCP server's `design_qr`, then the QRdx web editor | You download the file in the editor |

Each skill says what it needs and what it can't do. Three things to know before you rely on them:

- **3D files come from the web editor only.** The CLI, the MCP server and the REST API don't make a 3D picture, an STL or a 3MF, so `qr-3d` designs the code and walks you through the editor's download.
- **AI art and dynamic codes act on a QRdx workspace.** `ai-qr-art` needs an API key, and `dynamic-qr` needs you signed in to QRdx (or a key). The other skills need no account.
- **The MCP server can't read an image.** `qr-scan-check` scores a design through the server and reads a PNG file back on your machine with the `qrdx` library; for a photo of a printed code it sends you to the [scan checker](https://qrdx.dev/tools/scan-checker).

## Install

```bash
# With the skills CLI (asks which of your agents to add it to); name any skill from the table
npx skills add qrdxinc/qrdx --skill generate-qr

# Claude Code, by hand
cp -r skills/generate-qr ~/.claude/skills/

# claude.ai
# Upload the skill's zip (generate-qr.zip, barcodes.zip, ...) as a custom skill in settings,
# or paste its SKILL.md into the conversation
```

Every skill also ships in the QRdx plugin, together with the [MCP server](https://qrdx.dev/docs/developers/mcp) that most of them call. Install the plugin instead of a bare skill to get them all:

```bash
# Claude Code (inside a session)
/plugin marketplace add qrdxinc/qrdx
/plugin install qrdx@qrdx

# GitHub Copilot CLI
copilot plugin marketplace add qrdxinc/qrdx
copilot plugin install qrdx@qrdx

# Codex
codex plugin marketplace add qrdxinc/qrdx
codex plugin add qrdx@qrdx

# Gemini CLI
gemini extensions install https://github.com/qrdxinc/qrdx
```

The plugin is in [`plugins/agent`](../plugins/agent), and its [README](../plugins/agent/README.md) says what it runs and sends.

In ChatGPT, add the MCP server as a custom connector (`https://mcp.qrdx.dev/mcp`, [steps](https://qrdx.dev/docs/developers/mcp)): the tools the skills name are the server's own, so they work there by the same names. The skills that run a command (`generate-qr`, `bulk-qr`, `qr-for-print`, and reading a file in `qr-scan-check`) need an agent with a shell.

## What they run and send

- `generate-qr`, `bulk-qr` and `qr-for-print` run `npx @qrdx/cli@0.0.23`, which downloads that exact version from npm on first use and needs Node.js 22 or later. The version is pinned on purpose so agents never run an unreviewed release; [`AGENTS.md`](AGENTS.md) says how to move it. Codes are rendered locally and nothing is uploaded.
- `qr-scan-check` reads a PNG back with `qrdx@0.0.69` from npm, pinned the same way, on your machine.
- `barcodes`, `qr-brand-kit`, `qr-scan-check`, `dynamic-qr`, `ai-qr-art` and `qr-3d` call the QRdx MCP server or the QRdx API, so the content and style of the code go to QRdx to be drawn. The [privacy policy](https://qrdx.dev/legal/privacy-policy) covers that service.
- No skill carries a key. Where one is needed, the skill reads it from the `QRDX_API_KEY` environment variable and tells the agent never to print it.

## generate-qr in detail

Generates styled, scannable QR codes with the QRdx CLI, [`@qrdx/cli`](https://www.npmjs.com/package/@qrdx/cli). It works for URLs, plain text, Wi-Fi credentials, vCards and any other string, and can make one code per row of a CSV file.

Agents pick it up for requests like:

- "Create a QR code for this URL"
- "Generate a Wi-Fi QR code"
- "Make a QR for my contact card"
- "Build a branded QR with our colors and logo"
- "Add a Scan me frame"
- "Make QR codes for every row of this CSV"
- QR generation in a CI/CD or content pipeline

What it covers:

- SVG, PNG, WebP, GIF, BMP, ICO, TIFF and EPS output
- Every body, eye and corner dot pattern of the pinned CLI, listed in [`SKILL.md`](generate-qr/SKILL.md)
- Solid colors and linear, radial or angular gradients, with separate eye and dot colors
- Call-to-action and decorative frames (banners, bubbles, an arrow, a dot ring and more) with a label of up to 24 characters
- A center logo, with the modules behind it cleared
- Error correction levels L, M, Q and H
- The `batch` command: a code for every row of a CSV, with failed rows listed in `errors.csv`
- The `wifi` command for Wi-Fi codes: the agent asks only for the network's name and hands the command over, and the person types the password into their own terminal, so the agent never sees it
- Non-interactive runs that are safe in scripts; invalid flags exit with code 1

## Skill structure

Each skill has:

- `SKILL.md`: the instructions for the agent, with spec frontmatter
- `LICENSE`: the skill's license
- `{skill-name}.zip` next to the folder: the same files packaged for claude.ai

## License

Every skill folder is MIT, with the license text in its own `LICENSE` file (for example [generate-qr/LICENSE](generate-qr/LICENSE)), like the CLI and the library they run. The rest of this folder is [AGPL-3.0-or-later](../LICENSE), like the rest of this repository outside the folders listed in [LICENSING.md](../LICENSING.md).
