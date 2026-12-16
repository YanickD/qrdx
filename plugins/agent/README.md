# QRdx agent plugin

Styled, scannable QR codes from your coding agent. This plugin bundles two things:

- **The QRdx skills**, each a set of steps the agent loads when a task needs it:
  - `generate-qr`: QR codes with the QRdx CLI: URLs, text, Wi-Fi logins and vCards as SVG, PNG, WebP or EPS, with colors, gradients, patterns, frames and a center logo.
  - `bulk-qr`: one code per row of a CSV file, with names, skipped rows and a zip.
  - `qr-for-print`: the size for the scanning distance and the file a printer wants.
  - `barcodes`: EAN, UPC, ISBN, Code 128, GS1-128, Data Matrix and more, with check digits verified.
  - `qr-brand-kit`: brand colors and a logo turned into one reusable style that scans.
  - `qr-scan-check`: will it scan, why not, the fix, and reading a PNG back.
  - `dynamic-qr`: codes whose link can change after printing, and their scans.
  - `ai-qr-art`: a code painted into AI artwork. It needs a QRdx API key.
  - `qr-3d`: a 3D picture of a code or a file for a 3D printer. Those are made in the QRdx web editor, so the skill designs the code and guides you through the download.
- **The QRdx MCP server** at `https://mcp.qrdx.dev/mcp`. Its tools design a code and check how well it scans, build Wi-Fi, contact, email, SMS, location and bank-payment payloads, and draw barcodes (EAN-13, UPC, Code 128, Data Matrix, PDF417, Aztec and more).

No account or API key is needed to draw codes. Four tools, `create_dynamic_code`, `update_code_destination`, `get_code_stats` and `list_codes`, make and manage dynamic codes in your own QRdx workspace: the first time one is called, your client asks you to sign in to QRdx ([MCP docs](https://qrdx.dev/docs/developers/mcp#sign-in)).

## Install

Claude Code:

```text
/plugin marketplace add qrdxinc/qrdx
/plugin install qrdx@qrdx
```

GitHub Copilot CLI:

```bash
copilot plugin marketplace add qrdxinc/qrdx
copilot plugin install qrdx@qrdx
```

Codex:

```bash
codex plugin marketplace add qrdxinc/qrdx
codex plugin add qrdx@qrdx
```

Gemini CLI installs the repository as an extension with the same MCP server and skills:

```bash
gemini extensions install https://github.com/qrdxinc/qrdx
```

## What it runs and what it sends

- **`generate-qr`, `bulk-qr`, `qr-for-print` and `qr-brand-kit` run `npx @qrdx/cli@0.0.22`.** npx downloads that exact version of the CLI from the npm registry the first time, and it needs Node.js 22 or later. The code is drawn on your machine and written to the file the agent names. The CLI sends nothing to QRdx. If the agent passes `--logo` with a URL, the CLI fetches that image.
- **`qr-scan-check` reads a PNG file back with `qrdx@0.0.69`**, the QRdx library, which it installs from npm into a scratch folder. The file is read on your machine and nothing is uploaded.
- **`barcodes` and `qr-for-print` can fetch images with `curl`** from the keyless image APIs at `api.qrdx.dev`, which sends the value to encode to QRdx. `dynamic-qr`, `bulk-qr` and `ai-qr-art` call the REST API only when you have set a QRdx API key in the `QRDX_API_KEY` environment variable; the skills never hold a key and tell the agent not to print it.
- **The MCP server is remote.** When the agent calls one of its tools, your client sends the tool's arguments, such as the text to encode and the style, to `mcp.qrdx.dev`, which returns the code. The [privacy policy](https://qrdx.dev/legal/privacy-policy) covers that service.
- **No keys or headers are set.** Three tools, `save_template`, `save_barcode` and `generate_ai_art`, act on a QRdx workspace and need an API key, which you add in your client's MCP settings yourself ([MCP docs](https://qrdx.dev/docs/developers/mcp)); the server lists them only once you do. The dynamic-code tools use the sign-in your client keeps instead. Everything else works without either.

The plugin has no hooks and no scripts of its own.

## Files

| File | For |
| --- | --- |
| `.claude-plugin/plugin.json` | Claude Code manifest |
| `.mcp.json` | MCP server for Claude Code |
| `plugin.json` | [Agent Plugins](https://github.com/agentplugins/agent-plugins-spec) 1.0.0 manifest, read by Copilot CLI, Cursor and Codex; `extensions.com.openai` holds the OpenAI plugin directory's listing, review cases and release notes |
| `mcp.json` | MCP server in the Agent Plugins format |
| `skills/<name>/` | Copies of the skill folders in [`skills/`](../../skills) |
| `LICENSE` | MIT |

The marketplaces that list this folder are [`.claude-plugin/marketplace.json`](../../.claude-plugin/marketplace.json) (Claude Code) and [`.cursor-plugin/marketplace.json`](../../.cursor-plugin/marketplace.json) (Cursor) at the repository root, and the Gemini CLI manifest is [`gemini-extension.json`](../../gemini-extension.json) next to them. The OpenAI plugin directory takes a ZIP upload of `plugin.json`, `mcp.json`, `skills/` and `assets/` from this folder.

## Changing the plugin

The folders in `skills/` are the canonical skills. After changing, adding or removing one, copy them here with `bun run sync:agent-plugin` from the repository root; a test fails while the two differ. Raise `version` in `plugin.json`, `.claude-plugin/plugin.json`, `gemini-extension.json` and the entry in `.cursor-plugin/marketplace.json` with every change, because Claude Code keeps people on the version they installed until it changes. For an OpenAI update, also rewrite `release_notes` under `extensions.com.openai.publication` and upload a new ZIP.

## License

MIT, like the other folders under `plugins/` (see [LICENSE](LICENSE)).
