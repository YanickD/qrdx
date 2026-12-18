# AGENTS.md

Guidance for coding agents working in `skills/`. The repository-wide rules are in [`../AGENTS.md`](../AGENTS.md).

## What lives here

Agent Skills for QRdx, in the open [Agent Skills](https://agentskills.io/specification) format. A skill is a folder with a `SKILL.md`: YAML frontmatter that tells an agent when to load it, then the instructions it follows. Skill indexes such as skills.sh and SkillsMP read these folders straight from GitHub, so whatever is merged here is what they list.

```
skills/
  {skill-name}/       # kebab-case, same as the name in the frontmatter
    SKILL.md          # required
    LICENSE           # the skill's license
  {skill-name}.zip    # the folder, packaged for claude.ai uploads
```

## Frontmatter

Use only the keys the spec allows: `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`. Validators reject anything else.

- `name`: the folder name, lowercase letters, numbers and hyphens.
- `description`: what the skill does and when to use it, with trigger phrases. Say "QRdx" in it so keyword searches find it. At most 1024 characters.
- `license`: `MIT`, with the full text in the folder's `LICENSE`.
- `compatibility`: what the skill needs to run, such as the Node.js version and network access.
- `metadata`: string values only. The skill's own version goes here as `version: "x.y.z"`; bump it when the skill changes.

Check a skill with the reference validator:

```bash
uvx --from "git+https://github.com/agentskills/agentskills#subdirectory=skills-ref" skills-ref validate skills/generate-qr
```

## Rules

- **Pin the CLI version.** Every command runs `npx @qrdx/cli@<version>`, never a bare `npx @qrdx/cli` or `@latest`. Security scanners and directories fail unpinned launchers. Every skill that runs the CLI (`generate-qr`, `bulk-qr`, `qr-for-print`, `qr-brand-kit`) pins the same version, and a test fails when they differ. To move the pin, run `npm view @qrdx/cli version`, check every flag and value list in each `SKILL.md` against that version's `--help` (and by generating a code), then change the version in every command here, in `README.md` and in `plugins/agent/README.md`. `qr-scan-check` pins the library the same way (`npm install qrdx@<version>`): check its two functions still exist before moving it.
- **Ground every step in what's live.** A skill names only tools that the public MCP server lists (`tools/list` on `https://mcp.qrdx.dev/mcp`), endpoints in `apps/app/public/openapi.json` that production serves, and flags of the pinned CLI. Run each example before you commit it and decode the codes it makes. When something is only in the web editor (3D files, the print-ready PDF), the skill says so and walks the person through the editor. When something needs an API key, a sign-in or a paid plan, the skill says that before the step, and its `description` stays free of prices and plan names (plugin directories refuse them).
- **Only document what the pinned version does.** Flags and values that exist in `packages/cli/src` or `packages/qrdx/src` but aren't published yet don't belong in a skill.
- **Name tools as the server does**, and don't write for one client: the same `SKILL.md` is read by Claude, ChatGPT, Codex, Copilot, Cursor and Gemini. Say "the `design_qr` tool of the QRdx MCP server", not a client's menu.
- **The agent never handles a secret.** No step has the agent ask for, hold or type a password, token or key, in a command, a file or a reply; scanners such as Snyk fail a skill that does (W007, insecure credential handling). A Wi-Fi code goes through the CLI's `wifi` command, which the person runs in their own terminal and which asks for the password without showing it; the agent gives them the command and doesn't decode the file. An API key stays in the `QRDX_API_KEY` environment variable, and the agent never prints it.
- **No helper scripts that write outside the output file.** A skill runs the CLI or `curl` directly. The one inline script, in `qr-scan-check`, only reads a PNG and prints a line.
- **Rebuild the zip whenever a skill changes**, from inside `skills/`, without macOS metadata (a test fails while a zip differs from its folder):

  ```bash
  cd skills && rm -f generate-qr.zip && zip -r -X generate-qr.zip generate-qr -x '*.DS_Store'
  ```

  For all of them at once: `cd skills && for s in */; do s=${s%/}; rm -f "$s.zip" && zip -r -X "$s.zip" "$s" -x '*.DS_Store'; done`

- **Resync the agent plugin's copies whenever a skill changes, or one is added or removed.** `plugins/agent/skills/<name>` are real copies, because plugin directories refuse symlinks. This folder stays the source, since the skill indexes link to it. From the repository root, run `bun run sync:agent-plugin` (`scripts/sync-agent-plugin.mjs`); `apps/app/tests/repo/agent-plugin.test.ts` fails while a copy differs, and lists the skills by name, so add a new one there too. Then raise `version` in `plugins/agent/plugin.json`, `plugins/agent/.claude-plugin/plugin.json`, `gemini-extension.json` and the plugin entry in `.cursor-plugin/marketplace.json`, so installed plugins pick up the change.
