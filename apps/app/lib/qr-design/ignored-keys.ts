// What a tool call sent that the tool's input schema doesn't have. The MCP
// SDK validates a call against the schema and hands the tool the parsed
// input, from which unknown keys are gone: a style sent as `eyes` (the
// heading list_options uses) instead of `cornerEyePattern` changed nothing
// and nobody was told. This compares the arguments as sent with the input as
// parsed and names what was dropped, with the accepted key where it's clear.
// Pure: the tool's result reports it (app/api/mcp/tools.ts).

export interface IgnoredKey {
  /** The option as sent, with its path: "style.eyes" */
  key: string;
  /** The accepted option it most likely meant, with its path */
  use?: string;
}

/** At most this many are reported; a call with more has a different problem. */
export const MAX_IGNORED_KEYS = 12;
const MAX_KEY_LENGTH = 48;
const MAX_DEPTH = 6;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A key as it's safe to print back: one line, no control characters, short. */
function printable(key: string): string {
  const clean = [...key]
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code > 31 && code !== 127;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > MAX_KEY_LENGTH
    ? `${clean.slice(0, MAX_KEY_LENGTH)}…`
    : clean;
}

/**
 * Paths (as key lists) present in `sent` and absent from `parsed`. Arrays are
 * compared item by item. A key sent as undefined or null counts as not sent.
 */
function droppedPaths(
  sent: unknown,
  parsed: unknown,
  path: string[],
  out: string[][],
): void {
  if (out.length >= MAX_IGNORED_KEYS || path.length >= MAX_DEPTH) return;
  if (Array.isArray(sent) && Array.isArray(parsed)) {
    sent.forEach((item, index) => {
      droppedPaths(item, parsed[index], [...path, String(index)], out);
    });
    return;
  }
  if (!(isRecord(sent) && isRecord(parsed))) return;
  for (const [key, value] of Object.entries(sent)) {
    if (out.length >= MAX_IGNORED_KEYS) return;
    if (value === undefined || value === null) continue;
    if (Object.hasOwn(parsed, key)) {
      droppedPaths(value, parsed[key], [...path, key], out);
    } else {
      out.push([...path, key]);
    }
  }
}

/** A key for comparing: case, separators and colour/color apart. */
const normalized = (key: string) =>
  key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replaceAll("colour", "color");

/** Edit distance, for a mistyped key (small inputs only). */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0] as number;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j] as number;
      row[j] = Math.min(
        above + 1,
        (row[j - 1] as number) + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return row[b.length] as number;
}

/**
 * The accepted key `key` most likely meant: a known other name for it, the
 * same letters in another case or with separators (fgcolor, fg_color), or a
 * key one or two typos away. Undefined when none is clearly it.
 */
export function nearestKey(
  key: string,
  accepted: readonly string[],
  aliases: Readonly<Record<string, string>> = {},
): string | undefined {
  const wanted = normalized(key);
  if (!wanted) return;
  const alias = Object.entries(aliases).find(
    ([name]) => normalized(name) === wanted,
  )?.[1];
  if (alias) return alias;
  const same = accepted.find((name) => normalized(name) === wanted);
  if (same) return same;
  if (wanted.length < 5) return;
  const close = accepted
    .map((name) => ({ name, typos: distance(wanted, normalized(name)) }))
    .filter(({ typos }) => typos <= 2)
    .sort((a, b) => a.typos - b.typos);
  // Two keys equally near: not clear which was meant.
  if (close.length === 0 || close[0]?.typos === close[1]?.typos) return;
  return close[0]?.name;
}

export interface KeyHints {
  /** Accepted keys by the path of the object that holds them ("" is the top) */
  accepted: Readonly<Record<string, readonly string[]>>;
  /** Other names by the same paths; a value is the accepted option's full path */
  aliases?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/**
 * The keys of `sent` that `parsed` doesn't have, each with the accepted
 * option it most likely meant when `hints` make that clear.
 */
export function ignoredKeys(
  sent: unknown,
  parsed: unknown,
  hints: KeyHints = { accepted: {} },
): IgnoredKey[] {
  const paths: string[][] = [];
  droppedPaths(sent, parsed, [], paths);
  return paths.map((path) => {
    const key = path.at(-1) as string;
    const parent = path.slice(0, -1).join(".");
    const alias = nearestKey(key, [], hints.aliases?.[parent]);
    const sibling = alias
      ? undefined
      : nearestKey(key, hints.accepted[parent] ?? []);
    const use =
      alias ?? (sibling ? [parent, sibling].filter(Boolean).join(".") : null);
    return {
      key: [...path.slice(0, -1), printable(key)].join("."),
      ...(use ? { use } : {}),
    };
  });
}

/** One sentence for a tool's answer, or "" when nothing was ignored. */
export function ignoredKeysNote(ignored: readonly IgnoredKey[]): string {
  if (ignored.length === 0) return "";
  const list = ignored
    .map(({ key, use }) => (use ? `${key} (use ${use})` : key))
    .join(", ");
  const more =
    ignored.length >= MAX_IGNORED_KEYS ? " and possibly more" : "";
  return ignored.length === 1
    ? `Ignored: ${list}. It isn't an option of this tool, so it changed nothing; list_options lists the accepted ones.`
    : `Ignored: ${list}${more}. They aren't options of this tool, so they changed nothing; list_options lists the accepted ones.`;
}
