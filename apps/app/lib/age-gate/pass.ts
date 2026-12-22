import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/env";

// The age gate's pass for a hosted page (/p/<slug>): after the screen, a
// visitor who passed goes to `/p/<slug>?pass=<token>`. The page lets them in
// while the token is valid, and sends a visit without one back to the short
// link, which shows the screen. No cookie and nothing stored: the token is
// only in that one address, and a new scan always shows the screen again.

/** How long a pass opens the page (a reload while reading still works). */
export const AGE_GATE_PASS_TTL_SECONDS = 30 * 60;
/** The hosted page's query parameter that carries the pass. */
export const AGE_GATE_PASS_PARAM = "pass";

interface PassCode {
  id: string;
  slug: string;
}

let passKey: Buffer | null = null;

function getPassKey(): Buffer {
  passKey ??= createHash("sha256")
    .update(`qrdx:age-gate-pass:${env.BETTER_AUTH_SECRET}`)
    .digest();
  return passKey;
}

function sign(code: PassCode, expiresAt: number): Buffer {
  return createHmac("sha256", getPassKey())
    .update(`${code.id}\n${code.slug}\n${expiresAt}`)
    .digest();
}

/** `<expiry seconds>.<signature>` for one code. */
export function createAgeGatePass(
  code: PassCode,
  now: Date = new Date(),
): string {
  const expiresAt =
    Math.floor(now.getTime() / 1000) + AGE_GATE_PASS_TTL_SECONDS;
  return `${expiresAt}.${sign(code, expiresAt).toString("base64url")}`;
}

/** Whether `token` is this code's pass and hasn't expired. */
export function verifyAgeGatePass(
  code: PassCode,
  token: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!token) return false;
  const match = /^(\d{1,12})\.([\w-]{43})$/.exec(token);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  const nowSeconds = Math.floor(now.getTime() / 1000);
  if (
    expiresAt <= nowSeconds ||
    expiresAt > nowSeconds + AGE_GATE_PASS_TTL_SECONDS
  ) {
    return false;
  }
  const expected = sign(code, expiresAt);
  const actual = Buffer.from(match[2] as string, "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
