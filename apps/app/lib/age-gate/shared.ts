// A dynamic code's age gate (qr_code.age_gate): one screen before the code
// opens, with an age question, a notice the visitor accepts, or both on the
// same screen. Client-safe and pure: the code page's panel, the server
// actions, the REST API and the short link (app/q/[slug]/resolve.ts) all
// read these rules. The MCP tools don't take an age gate yet: their
// definitions stay as reviewed until the listing review clears (#1180).

import { z } from "zod";

/** The youngest and oldest minimum age an owner can ask for. */
export const AGE_GATE_MIN_AGE = 13;
export const AGE_GATE_MAX_AGE = 99;
/** The ages the editor offers as one tap; any whole number in range works. */
export const AGE_GATE_PRESETS = [18, 21] as const;

/**
 * Lengths that still read well on a phone: a title on two lines, a message
 * on one screen, buttons on one line.
 */
export const AGE_GATE_TITLE_MAX = 80;
export const AGE_GATE_MESSAGE_MAX = 600;
export const AGE_GATE_CHECKBOX_MAX = 120;
export const AGE_GATE_BUTTON_MAX = 30;
export const AGE_GATE_URL_MAX = 2048;

export const AGE_GATE_ANSWERS = ["yes-no", "birth-date"] as const;
export type AgeGateAnswer = (typeof AGE_GATE_ANSWERS)[number];

export interface AgeGateAge {
  minimum: number;
  /** "yes-no": "Are you 18 or older?"; "birth-date": worked out in the browser */
  answer: AgeGateAnswer;
  /** Where an under-age visitor goes; null = "This content isn't available" */
  underAgeUrl: string | null;
}

export interface AgeGateNotice {
  /** null = the default title, in the scanner's language */
  title: string | null;
  /** Plain text, line breaks kept */
  message: string;
  /** A box the visitor must tick; label null = the default, in their language */
  checkbox: { label: string | null } | null;
  /** null = "Continue", in the scanner's language */
  continueLabel: string | null;
  /** A second button that leaves; label null = "Leave" */
  leave: { label: string | null; url: string } | null;
}

export interface AgeGate {
  age: AgeGateAge | null;
  notice: AgeGateNotice | null;
  /** An https image shown at the top (an uploaded file's link, or any public image) */
  logo: string | null;
}

// `next dev` serves uploads from http://localhost: allowed there only, for
// the logo (an uploaded file's link).
const allowsHttp = process.env.NODE_ENV === "development";

/** An absolute https link without a username or password. */
export function isAgeGateUrl(value: string, { image = false } = {}): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" ||
        (image && allowsHttp && url.protocol === "http:")) &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      url.href.length <= AGE_GATE_URL_MAX
    );
  } catch {
    return false;
  }
}

/** Trimmed; empty and null clear it. Line breaks read as spaces. */
const line = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be up to ${max} characters`)
    .nullish()
    .transform((value) => value?.replace(/\s+/g, " ") || null);

const link = (label: string, { image = false } = {}) =>
  z
    .string()
    .trim()
    .max(
      AGE_GATE_URL_MAX,
      `${label} can be up to ${AGE_GATE_URL_MAX} characters`,
    )
    .refine((value) => !value || isAgeGateUrl(value, { image }), {
      message: `${label} needs a full https:// link`,
    })
    .transform((value) => (value ? new URL(value).href : null));

const ageSchema = z
  .object({
    minimum: z
      .number()
      .int("The minimum age is a whole number")
      .min(
        AGE_GATE_MIN_AGE,
        `The minimum age is between ${AGE_GATE_MIN_AGE} and ${AGE_GATE_MAX_AGE}`,
      )
      .max(
        AGE_GATE_MAX_AGE,
        `The minimum age is between ${AGE_GATE_MIN_AGE} and ${AGE_GATE_MAX_AGE}`,
      )
      .describe(
        `The youngest age that may continue: 18, 21 or any whole number from ${AGE_GATE_MIN_AGE} to ${AGE_GATE_MAX_AGE}`,
      ),
    answer: z
      .enum(AGE_GATE_ANSWERS)
      .default("yes-no")
      .describe(
        "How visitors answer: yes-no (Yes and No buttons) or birth-date (a date of birth, worked out in their browser and never sent; browsers without JavaScript get the Yes and No buttons)",
      ),
    underAgeUrl: link("The under-age link")
      .nullish()
      .transform((value) => value ?? null)
      .describe(
        "Where an under-age visitor goes: a full https:// link. Empty or null: a plain \"This content isn't available\" screen",
      ),
  })
  .strict();

const noticeSchema = z
  .object({
    title: line(AGE_GATE_TITLE_MAX, "The title").describe(
      `The screen's title, up to ${AGE_GATE_TITLE_MAX} characters. Empty: "Before you continue" in the visitor's language`,
    ),
    message: z
      .string()
      .trim()
      .min(1, "Write the notice")
      .max(
        AGE_GATE_MESSAGE_MAX,
        `The notice can be up to ${AGE_GATE_MESSAGE_MAX} characters`,
      )
      // Plain text: line breaks are kept (at most one empty line in a row).
      .transform((value) =>
        value.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n"),
      )
      .describe(
        `The notice, as plain text (no HTML or Markdown; line breaks are kept), up to ${AGE_GATE_MESSAGE_MAX} characters`,
      ),
    checkbox: z
      .object({
        label: line(AGE_GATE_CHECKBOX_MAX, "The checkbox label").describe(
          `The box's label, up to ${AGE_GATE_CHECKBOX_MAX} characters. Empty: "I agree" in the visitor's language`,
        ),
      })
      .strict()
      .nullish()
      .transform((value) => (value ? { label: value.label ?? null } : null))
      .describe(
        "A box the visitor must tick before continuing; null for none",
      ),
    continueLabel: line(AGE_GATE_BUTTON_MAX, "The button label").describe(
      `The continue button's label, up to ${AGE_GATE_BUTTON_MAX} characters. Empty: "Continue" in the visitor's language`,
    ),
    leave: z
      .object({
        label: line(AGE_GATE_BUTTON_MAX, "The leave button label").describe(
          `Its label, up to ${AGE_GATE_BUTTON_MAX} characters. Empty: "Leave" in the visitor's language`,
        ),
        url: link("The leave link").pipe(
          z.string({ error: "Add the leave button's link" }),
        ),
      })
      .strict()
      .nullish()
      .transform((value) =>
        value ? { label: value.label ?? null, url: value.url } : null,
      )
      .describe("A second button that sends the visitor elsewhere; null for none"),
  })
  .strict();

/**
 * The gate as the API and the code page send it. `age` and `notice` are each
 * optional; with neither the gate is off (stored as null). The whole object
 * as null removes the gate.
 */
export const ageGateSchema = z
  .object({
    age: ageSchema
      .nullish()
      .transform((value) => value ?? null)
      .describe("The age question; null for none"),
    notice: noticeSchema
      .nullish()
      .transform((value) =>
        value
          ? {
              title: value.title ?? null,
              message: value.message,
              checkbox: value.checkbox ?? null,
              continueLabel: value.continueLabel ?? null,
              leave: value.leave ?? null,
            }
          : null,
      )
      .describe("A notice the visitor accepts; null for none"),
    logo: link("The logo", { image: true })
      .nullish()
      .transform((value) => value ?? null)
      .describe(
        "An image shown at the top of the screen: a full https:// link, such as an uploaded file's link",
      ),
  })
  .strict();

export type AgeGateInput = z.input<typeof ageGateSchema>;

/** Whether a gate asks anything; one with neither part is stored as null. */
export function hasAgeGate(
  gate: AgeGate | null | undefined,
): gate is AgeGate {
  return Boolean(gate && (gate.age || gate.notice));
}

/** A parsed gate, or null when it asks nothing. Throws on invalid input. */
export function normalizeAgeGate(
  input: AgeGateInput | null | undefined,
): AgeGate | null {
  if (!input) return null;
  const gate: AgeGate = ageGateSchema.parse(input);
  return hasAgeGate(gate) ? gate : null;
}

/**
 * The stored column as a gate: null when it's empty or doesn't pass the
 * rules any more (it is read on every scan, so it never throws).
 */
export function parseAgeGate(value: unknown): AgeGate | null {
  if (!value || typeof value !== "object") return null;
  const parsed = ageGateSchema.safeParse(value);
  if (!parsed.success) return null;
  return hasAgeGate(parsed.data) ? parsed.data : null;
}

/** Whole years between a birth date and `today` (both local calendar dates). */
export function ageOn(
  birth: { year: number; month: number; day: number },
  today: { year: number; month: number; day: number },
): number {
  let years = today.year - birth.year;
  if (
    today.month < birth.month ||
    (today.month === birth.month && today.day < birth.day)
  ) {
    years -= 1;
  }
  return years;
}
