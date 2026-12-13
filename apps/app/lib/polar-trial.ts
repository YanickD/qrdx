// Pro's free trial through Polar (actions/checkout.ts): what Polar answers
// when it refuses one. Pure, no server code, so it's tested directly.

const TRIAL_ALREADY_REDEEMED = "TrialAlreadyRedeemed";

const namesRefusal = (body: unknown): boolean => {
  if (typeof body === "string") {
    try {
      return namesRefusal(JSON.parse(body));
    } catch {
      return false;
    }
  }
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { error?: unknown }).error === TRIAL_ALREADY_REDEEMED
  );
};

/**
 * Whether Polar refused a trial because this customer already had one: its
 * "Prevent trial abuse" setting matches the email, the card and the
 * customer. The SDK throws a client error whose `error` is the answer's
 * body, parsed ({ error: "TrialAlreadyRedeemed", detail }) or, for a
 * status it has no type for, the raw JSON text.
 */
export function isTrialAlreadyRedeemed(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return namesRefusal((error as { error?: unknown }).error);
}
