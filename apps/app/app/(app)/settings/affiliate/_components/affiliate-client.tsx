"use client";

import { toast } from "@repo/design-system";
import { Tick } from "@repo/design-system/components/icons";
import { ModuleOrbit } from "@repo/design-system/components/loaders";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { Input } from "@repo/design-system/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { Copy, Import as Download } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState, useTransition } from "react";
import {
  type CodeImageFormat,
  downloadStyledQr,
} from "@/app/(app)/dashboard/codes/_components/code-qr";
import { SettingsSection } from "@/app/(app)/settings/account/_components/settings-section";
import { useConfirmation } from "@/components/confirm-identity/provider";
import { soundEvent } from "@/lib/sound/emit";
import {
  chooseReferralCodeAction,
  savePaypalEmailAction,
} from "../_lib/actions";

/** Copies the link, with a toast and "Copied" for 2 seconds. */
function useCopyLink(link: string) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success(t("linkCopied"));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("couldntCopySelectTheLink"));
    }
  };
  return { copied, copy };
}

/** The referral link, read-only, with an ink Copy button at its end. */
export function ReferralLinkField({ link }: { link: string }) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  const { copied, copy } = useCopyLink(link);
  // Text that wraps rather than an input, so the code at the end is never
  // cut off on a phone.
  return (
    <div className="qa-ref-link">
      <code className="select-all">
        <span className="sr-only">Your referral link: </span>
        {link}
      </code>
      <Button className="qa-ink" onClick={copy} type="button">
        {copied ? <Tick aria-hidden /> : <Copy aria-hidden />}
        {copied ? t("copied") : t("copy")}
      </Button>
    </div>
  );
}

/** The Overview's "Copy link". */
export function CopyLinkButton({ link }: { link: string }) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  const { copied, copy } = useCopyLink(link);
  return (
    <Button onClick={copy} size="sm" type="button" variant="outline">
      {copied ? <Tick aria-hidden /> : <Copy aria-hidden />}
      {copied ? t("copied") : t("copyLink")}
    </Button>
  );
}

const QR_FORMATS: { format: CodeImageFormat; label: string }[] = [
  { format: "png", label: "PNG" },
  { format: "svg", label: "SVG" },
];

/** The referral link's code as a file, in the default look, the way saved codes download. */
async function downloadReferralQr(
  link: string,
  code: string,
  format: CodeImageFormat,
  failed: string,
) {
  try {
    await downloadStyledQr(link, null, format, `qrdx-referral-${code}`);
    soundEvent("download");
  } catch {
    toast.error(failed);
  }
}

/** "Download" beside the referral code: PNG or SVG. */
export function ReferralQrDownload({
  link,
  code,
}: {
  link: string;
  code: string;
}) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" type="button" variant="outline">
          <Download aria-hidden />
          {t("download")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center">
        {QR_FORMATS.map(({ format, label }) => (
          <DropdownMenuItem
            key={format}
            onSelect={() =>
              void downloadReferralQr(link, code, format, t("downloadFailed"))
            }
          >
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The Overview's "Download QR code": a PNG for print. */
export function DownloadQrButton({
  link,
  code,
}: {
  link: string;
  code: string;
}) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  const [busy, setBusy] = useState(false);
  return (
    <Button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await downloadReferralQr(link, code, "png", t("downloadFailed"));
        setBusy(false);
      }}
      size="sm"
      type="button"
      variant="outline"
    >
      {busy ? <ModuleOrbit aria-hidden /> : <Download aria-hidden />}
      {t("downloadQrCode")}
    </Button>
  );
}

/** A term with its explanation on hover and keyboard focus (a dotted underline). */
export function TermHint({
  hint,
  children,
}: {
  hint: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button className="qa-ref-hint" type="button">
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-pretty" side="top">
        {hint}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Where payouts go, as a settings card with Save in its footer: asks
 * "Confirm it's you" before it changes.
 */
export function PaypalEmailForm({
  current,
  description,
}: {
  current: string | null;
  description: ReactNode;
}) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  const id = useId();
  const router = useRouter();
  const [email, setEmail] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { withConfirmation } = useConfirmation();
  const unchanged = email.trim().toLowerCase() === (current ?? "");

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await withConfirmation(
        () => savePaypalEmailAction({ email }),
        "set-payout-email",
      );
      // Cancelled "Confirm it's you": nothing changed.
      if (result === null) return;
      if (result.ok) {
        toast.success(t("paypalEmailSaved"));
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <SettingsSection
      description={description}
      footer={
        <Button
          disabled={isPending || unchanged}
          form={`${id}-form`}
          type="submit"
        >
          {isPending && <ModuleOrbit aria-hidden />}
          {t("save")}
        </Button>
      }
      id="paypal"
      note={
        error && (
          <span className="text-destructive" role="alert">
            {error}
          </span>
        )
      }
      title={t("paypalEmail")}
    >
      <form
        className="py-5"
        id={`${id}-form`}
        onSubmit={(event) => {
          event.preventDefault();
          if (!(isPending || unchanged)) save();
        }}
      >
        <label className="sr-only" htmlFor={id}>
          {t("paypalEmail")}
        </label>
        <Input
          autoComplete="email"
          className="max-w-md"
          id={id}
          maxLength={254}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t("youExampleCom")}
          required
          type="email"
          value={email}
        />
      </form>
    </SettingsSection>
  );
}

/**
 * Swaps the random referral code for one the affiliate chooses, once, as a
 * settings card with "Change once" in its footer. The random one keeps
 * working. No "Confirm it's you": it doesn't change where money goes.
 */
export function ChooseCodeForm({
  current,
  title,
  description,
}: {
  current: string;
  title: ReactNode;
  description: ReactNode;
}) {
  const t = useTranslations("app.settings.affiliate.affiliateClient");
  const id = useId();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const wanted = code.trim().toLowerCase();

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await chooseReferralCodeAction({ code: wanted });
      if (result.ok) {
        toast.success(t("codeSaved"));
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <SettingsSection
      description={description}
      footer={
        <Button
          disabled={isPending || !wanted || wanted === current}
          form={`${id}-form`}
          type="submit"
          variant="outline"
        >
          {isPending && <ModuleOrbit aria-hidden />}
          {t("changeOnce")}
        </Button>
      }
      id="code"
      note={
        error && (
          <span className="text-destructive" role="alert">
            {error}
          </span>
        )
      }
      title={title}
    >
      <form
        className="space-y-2 py-5"
        id={`${id}-form`}
        onSubmit={(event) => {
          event.preventDefault();
          if (!isPending && wanted && wanted !== current) save();
        }}
      >
        <label className="sr-only" htmlFor={id}>
          {t("newCode")}
        </label>
        <Input
          autoCapitalize="none"
          autoComplete="off"
          className="max-w-md font-mono"
          id={id}
          maxLength={32}
          onChange={(event) => setCode(event.target.value)}
          placeholder={current}
          spellCheck={false}
          value={code}
        />
        <p className="text-muted-foreground text-xs">{t("n3To32LowerCase")}</p>
      </form>
    </SettingsSection>
  );
}
