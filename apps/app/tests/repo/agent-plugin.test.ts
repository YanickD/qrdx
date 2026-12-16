// plugins/agent is the QRdx plugin for Claude Code, Copilot CLI, Cursor and
// Codex (listed by .claude-plugin/marketplace.json for Claude Code and by
// .cursor-plugin/marketplace.json for Cursor), and gemini-extension.json
// at the root is the Gemini CLI extension. The plugin carries a real copy of
// every skill in skills/, because directories refuse symlinks; this keeps the
// copies, the skills' frontmatter and zips, the manifests and the MCP server
// URL in step.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { MCP_PUBLIC_URL } from "@/lib/mcp-clients";

const REPO = join(import.meta.dirname, "..", "..", "..", "..");
const PLUGIN = join(REPO, "plugins", "agent");

function readJson(...path: string[]) {
  return JSON.parse(readFileSync(join(...path), "utf8"));
}

const agentPlugin = readJson(PLUGIN, "plugin.json");
const claudePlugin = readJson(PLUGIN, ".claude-plugin", "plugin.json");
const gemini = readJson(REPO, "gemini-extension.json");
const cursorMarketplace = readJson(REPO, ".cursor-plugin", "marketplace.json");

const SKILLS = join(REPO, "skills");
/** The skills: the folders of skills/ that hold a SKILL.md. */
const skillNames = readdirSync(SKILLS, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() && existsSync(join(SKILLS, entry.name, "SKILL.md")),
  )
  .map((entry) => entry.name)
  .sort();

/** The keys the Agent Skills spec allows in a SKILL.md's frontmatter. */
const FRONTMATTER_KEYS = new Set([
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
]);

/** A SKILL.md's top-level frontmatter keys and their one-line values. */
function frontmatter(skill: string) {
  const text = readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8");
  const block = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "";
  const fields = new Map<string, string>();
  for (const line of block.split("\n")) {
    const field = line.match(/^([a-z-]+):\s?(.*)$/);
    if (field) fields.set(field[1], field[2]);
  }
  return { text, block, fields };
}

describe("plugins/agent", () => {
  it("has the skills this test expects", () => {
    expect(skillNames).toEqual([
      "ai-qr-art",
      "barcodes",
      "bulk-qr",
      "dynamic-qr",
      "generate-qr",
      "qr-3d",
      "qr-brand-kit",
      "qr-for-print",
      "qr-scan-check",
    ]);
  });

  it("carries an exact copy of every skill in skills/", () => {
    const out = execFileSync(
      process.execPath,
      [join(REPO, "scripts", "sync-agent-plugin.mjs"), "--check"],
      { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    expect(out).toContain(
      `plugins/agent/skills matches skills (${skillNames.length} skills`,
    );
    for (const skill of skillNames) {
      expect(
        readFileSync(join(PLUGIN, "skills", skill, "SKILL.md"), "utf8"),
      ).toBe(readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8"));
    }
  });

  it.each(skillNames)("%s has spec frontmatter and an MIT license", (skill) => {
    const { block, fields } = frontmatter(skill);
    for (const key of fields.keys()) {
      expect(FRONTMATTER_KEYS.has(key), `${skill}: ${key}`).toBe(true);
    }
    expect(fields.get("name")).toBe(skill);
    const description = fields.get("description") ?? "";
    expect(description.length).toBeGreaterThan(80);
    expect(description.length).toBeLessThanOrEqual(1024);
    // Keyword searches in skill indexes find it by the product's name.
    expect(description).toContain("QRdx");
    // When to use it, in the person's words.
    expect(description).toMatch(/Use when the user says "/);
    expect(fields.get("license")).toBe("MIT");
    expect(fields.get("compatibility")?.length).toBeGreaterThan(10);
    expect(block).toMatch(/^metadata:\n {2}version: "\d+\.\d+\.\d+"$/m);
    expect(readFileSync(join(SKILLS, skill, "LICENSE"), "utf8")).toMatch(
      /^MIT License/,
    );
  });

  it.each(skillNames)("%s.zip holds the folder as it is", (skill) => {
    const zip = unzipSync(readFileSync(join(SKILLS, `${skill}.zip`)));
    const files = Object.keys(zip)
      .filter((name) => !name.endsWith("/"))
      .sort();
    expect(files).toEqual([`${skill}/LICENSE`, `${skill}/SKILL.md`]);
    for (const file of files) {
      expect(strFromU8(zip[file]), file).toBe(
        readFileSync(join(SKILLS, file), "utf8"),
      );
    }
  });

  it("pins one CLI version in every skill that runs the CLI", () => {
    const pins = new Set<string>();
    for (const skill of skillNames) {
      const { text } = frontmatter(skill);
      // No command launches the CLI bare or at @latest: directories fail
      // unpinned launchers. (Prose may name the bare form to forbid it.)
      expect(text, skill).not.toMatch(/^\s*npx (-y )?@qrdx\/cli(?!@\d)/m);
      for (const match of text.matchAll(/@qrdx\/cli@(\d+\.\d+\.\d+)/g)) {
        pins.add(match[1]);
      }
    }
    expect([...pins]).toHaveLength(1);
  });

  it("names the same plugin and version in every manifest", () => {
    for (const manifest of [agentPlugin, claudePlugin, gemini]) {
      expect(manifest.name).toBe("qrdx");
      expect(manifest.version).toBe(agentPlugin.version);
    }
    expect(agentPlugin.$schema).toBe(
      "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    );
    expect(agentPlugin.license).toBe("MIT");
    expect(claudePlugin.license).toBe("MIT");
    expect(cursorMarketplace.plugins[0].version).toBe(agentPlugin.version);
  });

  it("connects the public MCP server with no headers", () => {
    expect(readJson(PLUGIN, "mcp.json").mcpServers).toEqual({
      qrdx: { type: "streamable-http", url: MCP_PUBLIC_URL },
    });
    expect(readJson(PLUGIN, ".mcp.json").mcpServers).toEqual({
      qrdx: { type: "http", url: MCP_PUBLIC_URL },
    });
    expect(gemini.mcpServers).toEqual({
      qrdx: { type: "http", url: MCP_PUBLIC_URL },
    });
  });

  it("is listed by the marketplace at the repository root", () => {
    const marketplace = readJson(REPO, ".claude-plugin", "marketplace.json");
    expect(marketplace.name).toBe("qrdx");
    expect(marketplace.plugins).toEqual([
      expect.objectContaining({ name: "qrdx", source: "./plugins/agent" }),
    ]);
  });

  it("is listed for Cursor, with a logo that exists", () => {
    expect(cursorMarketplace.name).toBe("qrdx");
    expect(cursorMarketplace.plugins).toEqual([
      expect.objectContaining({
        name: "qrdx",
        source: "plugins/agent",
        logo: "assets/logo.png",
      }),
    ]);
    expect(() =>
      readFileSync(join(PLUGIN, cursorMarketplace.plugins[0].logo)),
    ).not.toThrow();
  });

  it("states the CLI version the skill pins", () => {
    const skill = readFileSync(
      join(PLUGIN, "skills", "generate-qr", "SKILL.md"),
      "utf8",
    );
    const pin = skill.match(/npx @qrdx\/cli@(\d+\.\d+\.\d+)/)?.[1];
    expect(pin).toBeDefined();
    expect(readFileSync(join(PLUGIN, "README.md"), "utf8")).toContain(
      `npx @qrdx/cli@${pin}`,
    );
  });
});
