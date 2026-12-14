import { Text } from "react-email";
import type { EmailIntl } from "../intl";
import {
  EmailButton,
  EmailHeading,
  EmailLayout,
  EmailLinkFallback,
  EmailText,
} from "./layout";

// Sent when someone replies to a person's comment on the QRdx blog, or in a
// thread they started (apps/app/lib/blog/reply-email.tsx): who replied, on
// which post, the start of the reply as plain text, and a button to the
// reply. At most one per person and thread an hour; the footer turns these
// emails off in one click.

export interface BlogReplyEmailProps {
  /** How the reply is signed: "@ana" or a first name */
  replierName: string;
  /** The post's title */
  postTitle: string;
  /** The reply's first 280 characters, plain text */
  excerpt: string;
  /** The reply on the post (absolute, with #comment-<id>) */
  replyUrl: string;
  /** Turns these emails off in one click */
  unsubscribeUrl: string;
  /** The address it's sent to (the footer names it) */
  recipient?: string;
  /** The recipient's language */
  intl: EmailIntl;
}

const quote = {
  margin: "0 0 16px",
  padding: "2px 0 2px 14px",
  borderLeft: "2px solid #d4d4d8",
  color: "#3f3f46",
  fontSize: "15px",
  lineHeight: "24px",
  whiteSpace: "pre-wrap" as const,
};

/** The subject line in the recipient's language. */
export const blogReplySubject = (intl: EmailIntl, replierName: string) =>
  intl.t("blogReply.subject", { name: replierName });

export function BlogReplyEmail({
  replierName,
  postTitle,
  excerpt,
  replyUrl,
  unsubscribeUrl,
  recipient,
  intl,
}: BlogReplyEmailProps) {
  const { t } = intl;
  return (
    <EmailLayout
      intl={intl}
      preview={t("blogReply.preview", { name: replierName, post: postTitle })}
      reason={t("blogReply.why")}
      recipient={recipient}
      unsubscribeUrl={unsubscribeUrl}
    >
      <EmailHeading>{t("blogReply.heading")}</EmailHeading>
      <EmailText>
        {t("blogReply.intro", { name: replierName, post: postTitle })}
      </EmailText>
      <Text style={quote}>{excerpt}</Text>
      <EmailButton href={replyUrl}>{t("blogReply.button")}</EmailButton>
      <EmailLinkFallback intl={intl} url={replyUrl} />
    </EmailLayout>
  );
}

/** What the preview app (apps/email) renders. */
BlogReplyEmail.PreviewProps = {
  replierName: "Ana",
  postTitle: "How big should a QR code be?",
  excerpt:
    "Same here: 2 cm worked on our table cards, but the menu on the door needed 4 cm to scan from the street.",
  replyUrl: "https://qrdx.dev/blog/how-big-should-a-qr-code-be#comment-preview",
  unsubscribeUrl: "https://qrdx.dev/api/email/unsubscribe?token=preview.token",
  recipient: "sam@example.com",
} satisfies Omit<BlogReplyEmailProps, "intl">;
