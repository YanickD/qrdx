import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import sharp from "sharp";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import {
  buildWifiPayload,
  escapeWifi,
  hideSecrets,
  NEEDS_TERMINAL,
  PASSWORD_OPTION_REFUSED,
  runWifi,
  STRAY_ARGUMENT,
  wifiPasswordIssue,
} from "../src/commands/wifi";
import { runCli, stripAnsi } from "./test-utils.js";

// jsqr ships with qrdx, so resolve it from there.
const require = createRequire(import.meta.url);
const jsQR = createRequire(require.resolve("qrdx/package.json"))(
  "jsqr"
) as typeof import("jsqr").default;

const dirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "qrdx-wifi-"));
  dirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

async function decode(file: string): Promise<string | null> {
  const { data, info } = await sharp(file)
    .extend({ top: 24, bottom: 24, left: 24, right: 24, background: "#fff" })
    .flatten({ background: "#ffffff" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return (
    jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null
  );
}

/** Typed when the next prompt opens, or (`after`) once that text is drawn. */
type Answer = string | { after: string; text: string };

/**
 * A terminal for runWifi that types `answers` in order. A prompt opens when
 * clack starts listening for its keys. Everything drawn is kept.
 */
function fakeTerminal(answers: Answer[]) {
  const input = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode: () => input,
  });
  const output = new PassThrough();
  const queue = [...answers];
  let shown = "";
  const next = (trigger: "prompt" | "drawn") => {
    const head = queue[0];
    if (head === undefined) return;
    const ready =
      typeof head === "string"
        ? trigger === "prompt"
        : trigger === "drawn" && stripAnsi(shown).includes(head.after);
    if (!ready) return;
    queue.shift();
    const text = typeof head === "string" ? head : head.text;
    setTimeout(() => input.write(text), 5);
  };
  input.on("newListener", (event, listener: (...args: unknown[]) => void) => {
    if (event === "keypress" && listener.name.includes("onKeypress")) {
      next("prompt");
    }
  });
  output.on("data", (chunk: Buffer) => {
    shown += chunk.toString();
    next("drawn");
  });
  return { input, output, shown: () => stripAnsi(shown) };
}

const meta = { help: () => undefined, version: () => undefined };

/** What runWifi writes to the real stdout and stderr while `run` runs. */
async function captureProcessOutput(run: () => Promise<void>) {
  let written = "";
  const keep = (chunk: unknown) => {
    written += String(chunk);
    return true;
  };
  const out = vi.spyOn(process.stdout, "write").mockImplementation(keep);
  const err = vi.spyOn(process.stderr, "write").mockImplementation(keep);
  try {
    await run();
  } finally {
    out.mockRestore();
    err.mockRestore();
  }
  return stripAnsi(written);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Wi-Fi payload", () => {
  it('escapes \\ ; , : and " in the name and the password', () => {
    expect(escapeWifi(String.raw`a\b;c,d:e"f`)).toBe(
      String.raw`a\\b\;c\,d\:e\"f`
    );
    expect(
      buildWifiPayload({
        ssid: 'Cafe "Blue";1,2:3',
        security: "WPA",
        hidden: false,
        password: String.raw`p;a,s:s"w\rd`,
      })
    ).toBe(
      String.raw`WIFI:T:WPA;S:Cafe \"Blue\"\;1\,2\:3;P:p\;a\,s\:s\"w\\rd;;`
    );
  });

  it("marks a hidden network and leaves the password out of an open one", () => {
    expect(
      buildWifiPayload({
        ssid: "Lab",
        security: "WEP",
        hidden: true,
        password: "abcde",
      })
    ).toBe("WIFI:T:WEP;S:Lab;H:true;P:abcde;;");
    expect(
      buildWifiPayload({
        ssid: "Lobby",
        security: "nopass",
        hidden: false,
        password: "ignored",
      })
    ).toBe("WIFI:T:nopass;S:Lobby;;");
  });

  it("takes WPA passwords of 8 to 63 characters or 64 hex digits", () => {
    expect(wifiPasswordIssue("WPA", "1234567")).toMatch(/8 to 63/);
    expect(wifiPasswordIssue("WPA", "12345678")).toBeUndefined();
    expect(wifiPasswordIssue("WPA", "x".repeat(63))).toBeUndefined();
    expect(wifiPasswordIssue("WPA", "x".repeat(64))).toMatch(/8 to 63/);
    expect(wifiPasswordIssue("WPA", "ab".repeat(32))).toBeUndefined();
    expect(wifiPasswordIssue("WEP", "")).toMatch(/needs a password/);
    expect(wifiPasswordIssue("WEP", "abcde")).toBeUndefined();
  });

  it("hides every secret in a message, the longest first", () => {
    expect(
      hideSecrets("could not draw WIFI:T:WPA;S:x;P:pa\\;ss;; (pa;ss)", [
        "WIFI:T:WPA;S:x;P:pa\\;ss;;",
        "pa;ss",
        "pa\\;ss",
      ])
    ).toBe("could not draw [hidden] ([hidden])");
  });
});

describe("qrdx wifi, run without a terminal", () => {
  it("refuses to run and saves nothing, as an agent's shell would see it", () => {
    const out = join(tempDir(), "wifi.svg");
    const { exitCode, stdout, stderr } = runCli([
      "wifi",
      "--ssid",
      "Home",
      "-o",
      out,
    ]);
    expect(exitCode).toBe(1);
    expect(stdout + stderr).toContain(NEEDS_TERMINAL);
    expect(existsSync(out)).toBe(false);
  });

  it("never takes the password as an option, and never shows it back", () => {
    for (const args of [
      ["--password", "hunter2-secret"],
      ["--password=hunter2-secret"],
      ["-p", "hunter2-secret"],
      ["--psk", "hunter2-secret"],
    ]) {
      const { exitCode, stdout, stderr } = runCli([
        "wifi",
        "--ssid",
        "Home",
        ...args,
      ]);
      expect(exitCode, args.join(" ")).toBe(1);
      expect(stdout + stderr).toContain(PASSWORD_OPTION_REFUSED);
      expect(stdout + stderr).not.toContain("hunter2");
    }
  });

  it("refuses a bare argument without showing it", () => {
    const { exitCode, stdout, stderr } = runCli([
      "wifi",
      "--ssid",
      "Home",
      "hunter2-secret",
    ]);
    expect(exitCode).toBe(1);
    expect(stdout + stderr).toContain(STRAY_ARGUMENT);
    expect(stdout + stderr).not.toContain("hunter2");
  });

  it("needs the network name and checks its length and the security type", () => {
    expect(runCli(["wifi", "-o", "wifi.svg"]).stderr).toContain(
      "Give the network name"
    );
    expect(runCli(["wifi", "--ssid", "x".repeat(33)]).stderr).toContain(
      "at most 32 bytes"
    );
    const bad = runCli(["wifi", "--ssid", "Home", "--security", "WPA9"]);
    expect(bad.exitCode).toBe(1);
    expect(bad.stderr).toContain("Expected one of: WPA, WEP, nopass");
  });

  it("makes an open network's code without asking anything", async () => {
    const out = join(tempDir(), "open.svg");
    const { exitCode, stdout } = runCli([
      "wifi",
      "--ssid",
      "Lobby",
      "--security",
      "nopass",
      "--hidden",
      "-o",
      out,
      "--body",
      "rounded",
    ]);
    expect(exitCode).toBe(0);
    expect(stdout).toContain(`Saved to ${out} (512×512)`);
    expect(await decode(out)).toBe("WIFI:T:nopass;S:Lobby;H:true;;");
  });

  it("checks the style options as generate does", () => {
    const { exitCode, stderr } = runCli([
      "wifi",
      "--ssid",
      "Lobby",
      "--security",
      "nopass",
      "--body",
      "nope",
    ]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Invalid --body "nope"');
  });
});

describe("qrdx wifi, in a terminal", () => {
  const PASSWORD = String.raw`Corr;ect,horse:"battery"\9`;
  const PAYLOAD = String.raw`WIFI:T:WPA;S:Cafe \;Blue;P:Corr\;ect\,horse\:\"battery\"\\9;;`;

  it("asks for the password twice, saves a code that joins, and never shows it", async () => {
    const out = join(tempDir(), "wifi.svg");
    const terminal = fakeTerminal([`${PASSWORD}\r`, `${PASSWORD}\r`]);
    const elsewhere = await captureProcessOutput(() =>
      runWifi(["--ssid", "Cafe ;Blue", "-o", out], meta, terminal)
    );
    expect(await decode(out)).toBe(PAYLOAD);
    const shown = terminal.shown();
    expect(shown).toContain("Wi-Fi password (not shown)");
    expect(shown).toContain(`Saved to ${out} (512×512)`);
    for (const secret of [PASSWORD, escapeWifi(PASSWORD), PAYLOAD, "horse"]) {
      expect(shown).not.toContain(secret);
      expect(elsewhere).not.toContain(secret);
    }
  });

  it("asks again after a password that can't be WPA, starting from empty", async () => {
    const out = join(tempDir(), "retry.svg");
    const terminal = fakeTerminal([
      "short\r",
      { after: "WPA passwords are 8 to 63", text: "longer-password\r" },
      "longer-password\r",
    ]);
    await runWifi(["--ssid", "Home", "-o", out], meta, terminal);
    expect(terminal.shown()).toContain("WPA passwords are 8 to 63 characters");
    expect(await decode(out)).toBe("WIFI:T:WPA;S:Home;P:longer-password;;");
  });

  it("asks again when the two don't match", async () => {
    const out = join(tempDir(), "match.svg");
    const terminal = fakeTerminal([
      "first-password\r",
      "first-passw0rd\r",
      "second-password\r",
      "second-password\r",
    ]);
    await runWifi(["--ssid", "Home", "-o", out], meta, terminal);
    expect(terminal.shown()).toContain("The two didn't match");
    expect(await decode(out)).toBe("WIFI:T:WPA;S:Home;P:second-password;;");
  });

  it("saves nothing when the person cancels", async () => {
    const out = join(tempDir(), "cancel.svg");
    const terminal = fakeTerminal(["\x03"]);
    await expect(
      runWifi(["--ssid", "Home", "-o", out], meta, terminal)
    ).rejects.toThrow("Cancelled. Nothing was saved.");
    expect(existsSync(out)).toBe(false);
  });

  it("keeps the password out of a rendering error", async () => {
    const out = join(tempDir(), "missing-folder", "wifi.svg");
    const terminal = fakeTerminal([`${PASSWORD}\r`, `${PASSWORD}\r`]);
    let message = "";
    const elsewhere = await captureProcessOutput(async () => {
      try {
        await runWifi(["--ssid", "Cafe ;Blue", "-o", out], meta, terminal);
      } catch (error) {
        message = (error as Error).message;
      }
    });
    expect(message).toContain("ENOENT");
    for (const text of [message, terminal.shown(), elsewhere]) {
      expect(text).not.toContain("horse");
    }
  });
});
