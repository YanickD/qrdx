import {
  Global,
  Link21,
  MessageText,
  People,
  Scan,
  Send2,
  Share,
  Sms,
  Speaker,
} from "iconsax-reactjs";
import { CodeQr } from "@/app/(app)/dashboard/codes/_components/code-qr";

/*
 * The Overview's line figures (Settings → Affiliate program), drawn flat in
 * the hairline style: hairlines on the card's grey, one blue thing in each.
 * Decorative (the cards' words carry the meaning). The print figure shows
 * the person's own link as its code; the payout card carries no company's
 * mark. Styles: styles/clean-settings-cards.css, .qa-fig-*.
 */

const CHANNELS = [
  ["message", MessageText],
  ["sms", Sms],
  ["send", Send2],
  ["people", People],
  ["link", Link21],
  ["speaker", Speaker],
  ["web", Global],
  ["scan", Scan],
  ["share", Share],
] as const;

/** Where a link goes: generic channels in a grid, the link in blue at the centre. */
export function ShareFigure() {
  return (
    <div className="qa-fig-share">
      {CHANNELS.map(([name, Icon]) => (
        <span data-on={name === "link" ? "" : undefined} key={name}>
          <Icon />
        </span>
      ))}
    </div>
  );
}

/** A table tent with the person's referral link printed on it. */
export function PrintFigure({ link }: { link: string }) {
  return (
    <div className="qa-fig-print">
      <div className="qa-fig-tent">
        <div className="qa-fig-qr">
          <CodeQr style={null} value={link} />
        </div>
        <i />
        <i />
      </div>
      <span className="qa-fig-table" />
    </div>
  );
}

/** A payout on its way: a card with a tick, no company's mark. */
export function GetPaidFigure() {
  return (
    <svg className="qa-fig-paid" focusable="false" viewBox="0 0 200 120">
      <rect className="f" height="74" width="128" x="36" y="26" />
      <rect className="b" height="10" width="16" x="50" y="40" />
      <path className="t" d="M50 66H118M50 78H96" />
      <path className="t2" d="M126 86H150" />
      <circle className="ok" cx="164" cy="28" r="13" />
      <path className="tick" d="M158 28l4.2 4.2L170.5 24" />
      <path className="m" d="M14 58h12M8 66h18M16 74h10" />
    </svg>
  );
}
