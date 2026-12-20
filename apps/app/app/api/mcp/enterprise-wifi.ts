import {
  ENTERPRISE_WIFI_ENCRYPTION,
  ENTERPRISE_WIFI_FIELDS,
} from "@/lib/qr-design/content";

/**
 * WPA2/WPA3-Enterprise Wi-Fi codes, which the MCP tools don't make. Such a
 * code holds one person's own sign-in (their identity, the username, and
 * their password), and app directories don't allow tools to collect it:
 * OpenAI rejected QRdx 0.1.8 for it on 16 Dec 2026 (guideline 4.2b–c). So
 * qr_payload_wifi has no enterprise choice (./payloads.ts), design_qr's
 * schema has no enterprise fields (mcpContentInputSchema), and design_qr,
 * generate_qr_code and generate_ai_art refuse an enterprise network's payload
 * passed as text. The editor and the in-app AI designer still make them.
 */
export const ENTERPRISE_WIFI_REFUSAL =
  "QRdx's MCP tools don't make WPA2/WPA3-Enterprise (802.1X) Wi-Fi codes, because those hold one person's own sign-in. They make codes for networks with one shared password (security WPA, SAE or WEP) and for open networks (nopass).";

/**
 * True for an enterprise network's Wi-Fi payload: `WIFI:` with T:WPA2-EAP
 * (or any EAP type), or with the EAP fields ZXing reads (E:, PH2:, A:, I:).
 * Fields are split on unescaped semicolons; `\;` is part of a value.
 */
export function isEnterpriseWifiPayload(payload: string): boolean {
  const trimmed = payload.trimStart();
  if (!/^WIFI:/i.test(trimmed)) return false;
  return trimmed
    .slice("WIFI:".length)
    .split(/(?<!\\);/)
    .some((field) => /^\s*(?:T:[^;]*EAP|E:|PH2:|A:|I:)/i.test(field));
}

/**
 * Why design_qr won't make this content, or null when it can: an enterprise
 * Wi-Fi network (encryption WPA2-EAP, or any enterprise field sent anyway).
 */
export function refusedEnterpriseWifi(content: {
  type?: unknown;
  encryption?: unknown;
  [field: string]: unknown;
}): string | null {
  if (content.type !== "wifi") return null;
  const enterprise =
    content.encryption === ENTERPRISE_WIFI_ENCRYPTION ||
    [...ENTERPRISE_WIFI_FIELDS].some((field) => {
      const value = content[field];
      return typeof value === "string" && value.trim() !== "";
    });
  return enterprise ? ENTERPRISE_WIFI_REFUSAL : null;
}
