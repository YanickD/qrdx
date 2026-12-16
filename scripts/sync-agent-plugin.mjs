#!/usr/bin/env node
// Copies every canonical skill (skills/<name>, a folder with a SKILL.md) into
// the agent plugin (plugins/agent/skills/<name>). Plugin directories and
// marketplaces refuse symlinks, so the plugin carries real copies; skill
// indexes and listings link to skills/<name>, so those stay the source. Run
// it after every change to a skill:
//
//   bun run sync:agent-plugin                    write the copies
//   node scripts/sync-agent-plugin.mjs --check   exit 1 if a copy differs
//
// apps/app/tests/repo/agent-plugin.test.ts runs --check.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = join(root, "skills");
const targetRoot = join(root, "plugins", "agent", "skills");

// macOS and Windows folder metadata, which directories refuse in a plugin.
const IGNORED = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);

/** The skills in `dir`: its folders that hold a SKILL.md, by name. */
function listSkills(dir) {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(join(dir, entry.name, "SKILL.md"))
    )
    .map((entry) => entry.name)
    .sort();
}

/** Every file under `dir`, as paths relative to it. */
function listFiles(dir, base = dir) {
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (IGNORED.has(entry.name)) {
      return [];
    }
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path, base) : [relative(base, path)];
  });
}

const skills = listSkills(sourceRoot);
if (skills.length === 0) {
  console.error(
    "No skills found in skills/ (a skill is a folder with a SKILL.md)."
  );
  process.exit(1);
}

// What differs, as paths relative to the two skills folders.
const changed = [];
const extra = [];
let fileCount = 0;
for (const skill of skills) {
  const source = join(sourceRoot, skill);
  const target = join(targetRoot, skill);
  const sourceFiles = listFiles(source).sort();
  fileCount += sourceFiles.length;
  for (const file of sourceFiles) {
    const copy = join(target, file);
    if (
      !(
        existsSync(copy) &&
        readFileSync(copy).equals(readFileSync(join(source, file)))
      )
    ) {
      changed.push(join(skill, file));
    }
  }
  for (const file of listFiles(target)) {
    if (!sourceFiles.includes(file)) {
      extra.push(join(skill, file));
    }
  }
}
// Skills the plugin still carries after their source folder was removed.
const stale = existsSync(targetRoot)
  ? readdirSync(targetRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !skills.includes(entry.name))
      .map((entry) => entry.name)
  : [];

if (process.argv.includes("--check")) {
  if (changed.length > 0 || extra.length > 0 || stale.length > 0) {
    console.error(
      [
        "plugins/agent/skills differs from skills:",
        ...changed.map((file) => `  changed or missing: ${file}`),
        ...extra.map((file) => `  not in skills: ${file}`),
        ...stale.map((skill) => `  no skills/${skill} for: ${skill}`),
        "Run: bun run sync:agent-plugin",
      ].join("\n")
    );
    process.exit(1);
  }
  console.log(
    `plugins/agent/skills matches skills (${skills.length} skills, ${fileCount} files): ${skills.join(", ")}.`
  );
} else {
  for (const file of changed) {
    mkdirSync(dirname(join(targetRoot, file)), { recursive: true });
    writeFileSync(join(targetRoot, file), readFileSync(join(sourceRoot, file)));
    console.log(`copied ${file}`);
  }
  for (const file of extra) {
    rmSync(join(targetRoot, file));
    console.log(`removed ${file}`);
  }
  for (const skill of stale) {
    rmSync(join(targetRoot, skill), { recursive: true });
    console.log(`removed ${skill}/`);
  }
  if (changed.length === 0 && extra.length === 0 && stale.length === 0) {
    console.log("Already in sync.");
  }
}
