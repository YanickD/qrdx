import type { Readable, Writable } from "node:stream";
import * as p from "@clack/prompts";
import { outputExtension } from "../render/output";
import { inferFormat, saveCode, styleFromArgs } from "./generate";

// `qrdx wifi --ssid "Home" -o wifi.png`: a code that joins a Wi-Fi network.
// The password never comes from the command line, where it would stay in the
// shell's history, show in the process list, and be seen by an AI agent that
// writes the command. The command asks for it in the terminal with nothing
// shown as it's typed, and never prints it, or the payload that holds it.

const RESET = "\x1b[0m";
const TEXT = "\x1b[38;5;145m";
const DIM = "\x1b[38;5;102m";

export const WIFI_SECURITY = ["WPA", "WEP", "nopass"] as const;
export type WifiSecurity = (typeof WIFI_SECURITY)[number];

export interface WifiNetwork {
  ssid: string;
  security: WifiSecurity;
  hidden: boolean;
  password?: string;
}

/** A backslash before each character the WIFI: format reserves: \ ; , : " */
export const escapeWifi = (value: string) =>
  value.replace(/([\\;,":])/g, "\\$1");

/**
 * The WIFI: payload phones join a network from, with the fields in the order
 * the QRdx MCP server's qr_payload_wifi writes them.
 */
export function buildWifiPayload(network: WifiNetwork): string {
  const fields = [`T:${network.security}`, `S:${escapeWifi(network.ssid)}`];
  if (network.hidden) fields.push("H:true");
  if (network.security !== "nopass" && network.password) {
    fields.push(`P:${escapeWifi(network.password)}`);
  }
  return `WIFI:${fields.join(";")};;`;
}

/** Why `password` can't be the password of a `security` network, if it can't. */
export function wifiPasswordIssue(
  security: WifiSecurity,
  password: string
): string | undefined {
  if (security === "WPA") {
    const fits =
      (password.length >= 8 && password.length <= 63) ||
      /^[0-9a-f]{64}$/i.test(password);
    return fits
      ? undefined
      : "WPA passwords are 8 to 63 characters (or 64 hex digits).";
  }
  if (security === "WEP" && password.length === 0) {
    return "A WEP network needs a password.";
  }
}

/** `message` with every secret in it replaced by [hidden]. */
export function hideSecrets(message: string, secrets: string[]): string {
  let shown = message;
  for (const secret of [...secrets].sort((a, b) => b.length - a.length)) {
    if (secret) shown = shown.split(secret).join("[hidden]");
  }
  return shown;
}

/** Options that would carry a password: refused, and their value never shown. */
const PASSWORD_OPTION =
  /^--?(p|pw|pass|passwd|password|passphrase|psk|key|wifi-password)(=|$)/i;

export const PASSWORD_OPTION_REFUSED =
  "qrdx wifi never takes the password on the command line, where it stays in your shell history and other programs can read it. Leave it out: the command asks for it, without showing it.";

export const STRAY_ARGUMENT =
  'qrdx wifi takes the network name with --ssid, and nothing else without an option. Leave out the password: the command asks for it. Example: qrdx wifi --ssid "Home" -o wifi.png';

export const NEEDS_TERMINAL =
  "qrdx wifi asks for the Wi-Fi password in your own terminal, without showing it as you type, and never reads it from an option, a pipe or a file. This isn't a terminal, so nothing was saved. Run the same command in a terminal window yourself. (For an open network, add --security nopass.)";

/** Generate's options that take no value (wifi passes the rest on with theirs). */
const SWITCHES = new Set(["--no-logo", "--hidden"]);

interface WifiOptions {
  ssid?: string;
  security: WifiSecurity;
  hidden: boolean;
  /** Style and output options, passed on to generate's parser. */
  style: string[];
  help?: boolean;
  version?: boolean;
}

function parseSecurity(value: string): WifiSecurity {
  const found = WIFI_SECURITY.find(
    (name) => name.toLowerCase() === value.toLowerCase()
  );
  if (!found) {
    throw new Error(
      `Invalid --security "${value}". Expected one of: ${WIFI_SECURITY.join(", ")}`
    );
  }
  return found;
}

function parseWifiArgs(args: string[]): WifiOptions {
  const options: WifiOptions = { security: "WPA", hidden: false, style: [] };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    const next = args[i + 1];
    if (PASSWORD_OPTION.test(arg)) {
      throw new Error(PASSWORD_OPTION_REFUSED);
    }
    if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "-v" || arg === "--version") {
      options.version = true;
    } else if (arg === "--hidden") {
      options.hidden = true;
    } else if (arg === "--ssid" || arg === "--security") {
      if (next === undefined || /^--?[a-z]/i.test(next)) {
        throw new Error(
          `${arg} needs a value, e.g. ${arg === "--ssid" ? '--ssid "Home"' : "--security WPA"}.`
        );
      }
      i++;
      if (arg === "--ssid") options.ssid = next;
      else options.security = parseSecurity(next);
    } else if (arg.startsWith("-")) {
      // A style or output option and its value: generate's parser checks them.
      options.style.push(arg);
      if (
        next !== undefined &&
        !/^--?[a-z]/i.test(next) &&
        !SWITCHES.has(arg)
      ) {
        options.style.push(next);
        i++;
      }
    } else {
      // Not shown back: it could be the password typed on the line.
      throw new Error(STRAY_ARGUMENT);
    }
  }
  return options;
}

export interface WifiMeta {
  help: () => void;
  version: () => void;
  /** Runs once the arguments parsed and the password will be asked (the logo). */
  start?: () => void;
}

/** Where the password is typed and the prompts are drawn. */
export interface WifiTerminal {
  input: Readable & { isTTY?: boolean };
  output: Writable;
}

/** The password, typed twice with nothing shown; undefined when cancelled. */
async function askPassword(
  security: WifiSecurity,
  { input, output }: WifiTerminal
): Promise<string | undefined> {
  while (true) {
    const first = await p.password({
      message: "Wi-Fi password (not shown)",
      mask: "",
      validate: (value) => wifiPasswordIssue(security, value ?? ""),
      // Nothing is shown, so a rejected password must not stay to be typed onto
      clearOnError: true,
      input,
      output,
    });
    if (p.isCancel(first)) return;
    const again = await p.password({
      message: "Type it again",
      mask: "",
      input,
      output,
    });
    if (p.isCancel(again)) return;
    if (again === first) return first;
    p.log.warn("The two didn't match. Type the password again.", { output });
  }
}

export async function runWifi(
  args: string[],
  meta: WifiMeta,
  terminal: WifiTerminal = { input: process.stdin, output: process.stdout }
): Promise<void> {
  const options = parseWifiArgs(args);
  if (options.help) return meta.help();
  if (options.version) return meta.version();
  const { ssid, security, hidden } = options;
  if (ssid === undefined) {
    throw new Error(
      'Give the network name: qrdx wifi --ssid "Home" -o wifi.png (run qrdx --help).'
    );
  }
  if (ssid.length === 0) {
    throw new Error("--ssid can't be empty: give the network's name.");
  }
  if (new TextEncoder().encode(ssid).length > 32) {
    throw new Error(
      "A Wi-Fi network name is at most 32 bytes; check the --ssid value."
    );
  }
  const { flags, settings } = styleFromArgs(options.style);
  const outputPath =
    flags.output ?? `wifi.${outputExtension(flags.format ?? "svg")}`;
  const format = inferFormat(outputPath, flags.format);
  const needsPassword = security !== "nopass";
  if (needsPassword && terminal.input.isTTY !== true) {
    throw new Error(NEEDS_TERMINAL);
  }

  meta.start?.();
  const { output } = terminal;
  p.intro(`${TEXT}qrdx wifi${RESET} ${DIM}— ${ssid}${RESET}`, { output });

  let password: string | undefined;
  if (needsPassword) {
    password = await askPassword(security, terminal);
    if (password === undefined) {
      throw new Error("Cancelled. Nothing was saved.");
    }
  }

  const payload = buildWifiPayload({ ssid, security, hidden, password });
  try {
    await saveCode(payload, settings, outputPath, format, output);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // The payload holds the password: nothing that quotes it is shown.
    throw new Error(
      hideSecrets(message, [
        payload,
        password ?? "",
        escapeWifi(password ?? ""),
      ])
    );
  }
  if (needsPassword) {
    p.log.info(
      "The code holds the password: anyone who scans it can join. Test it with a phone before you print it.",
      { output }
    );
  }
  p.outro(`${DIM}Done!${RESET}`, { output });
}
