import { auth } from "@repo/auth/server";
import { SUPPORT_EMAIL } from "@repo/config";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/design-system/components/ui/table";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ExportSquare,
  MouseCircle,
  PercentageCircle,
  TickCircle,
  Timer1,
  Wallet,
} from "iconsax-reactjs";
import { type ReactNode, use } from "react";
import {
  SettingsPill,
  SettingsRow,
  SettingsSection,
} from "@/app/(app)/settings/account/_components/settings-section";
import { CodeQr } from "@/app/(app)/dashboard/codes/_components/code-qr";
import { ScansChart } from "@/app/(app)/dashboard/codes/_components/scans-chart";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { loadSignUpWeeks } from "@/lib/affiliates/activity-server";
import { referralLink } from "@/lib/affiliates/links";
import {
  type AffiliateDashboard,
  type ByCurrency,
  loadAffiliateDashboard,
} from "@/lib/affiliates/program";
import { currencyEntries } from "@/lib/affiliates/rules";
import {
  AFFILIATE_COMMISSION_MONTHS,
  AFFILIATE_COMMISSION_PERCENT,
  AFFILIATE_HOLD_DAYS,
  AFFILIATE_MIN_PAYOUT_LABEL,
  AFFILIATE_PAYOUT_METHOD,
  formatMinorAmount,
} from "@/lib/affiliates/terms";
import { isFeatureAvailable } from "@/lib/feature-availability";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { clampPage, pageCountOf, parsePage } from "@/lib/paging";
import { signInPath } from "@/lib/safe-redirect";
import { SettingsHeader } from "../components/settings-header";
import {
  ChooseCodeForm,
  CopyLinkButton,
  DownloadQrButton,
  PaypalEmailForm,
  ReferralLinkField,
  ReferralQrDownload,
  TermHint,
} from "./_components/affiliate-client";
import { GetPaidFigure, PrintFigure, ShareFigure } from "./_components/figures";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("affiliateProgram"),
    robots: { index: false, follow: false },
  };
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function Amounts({ totals }: { totals: ByCurrency }) {
  const t = use(getAppTranslations("app.settings.affiliate.page"));
  const entries = currencyEntries(totals).filter(([, amount]) => amount > 0);
  if (entries.length === 0) {
    return <span className="text-muted-foreground">{t("none")}</span>;
  }
  return (
    <span className="tabular-nums">
      {entries
        .map(([currency, amount]) => formatMinorAmount(amount, currency))
        .join(" · ")}
    </span>
  );
}

function Stat({
  label,
  value,
  money,
}: {
  label: string;
  value: React.ReactNode;
  /** Amounts: Funnel Display, not Doto (Doto is for counts) */
  money?: boolean;
}) {
  return (
    // One cell of a strip that shares its hairlines (styles/clean-account-settings.css
    // .qs-stat), the label right before the value.
    <div className="qs-stat" data-kind={money ? "words" : undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Previous / next under the commissions, once there's more than one page. */
function CommissionsPager({ page, total }: { page: number; total: number }) {
  const t = use(getAppTranslations("app.settings.affiliate.page"));
  const pageCount = pageCountOf(total);
  if (pageCount <= 1) return null;
  const current = clampPage(page, total);
  // The Commissions tab, back at the table, not the top of the page.
  const hrefFor = (target: number) =>
    `/settings/affiliate?tab=commissions${target > 1 ? `&page=${target}` : ""}#commissions`;
  return (
    <div className="flex items-center justify-between gap-2 pt-3 text-sm">
      <span className="text-muted-foreground">
        {t("pagePageOfPagecount", { page: current, pageCount })}
      </span>
      <div className="flex gap-2">
        {current > 1 ? (
          <Button asChild size="sm" variant="outline">
            <Link href={hrefFor(current - 1)}>{t("previous")}</Link>
          </Button>
        ) : (
          <Button disabled size="sm" variant="outline">
            {t("previous")}
          </Button>
        )}
        {current < pageCount ? (
          <Button asChild size="sm" variant="outline">
            <Link href={hrefFor(current + 1)}>{t("next")}</Link>
          </Button>
        ) : (
          <Button disabled size="sm" variant="outline">
            {t("next")}
          </Button>
        )}
      </div>
    </div>
  );
}

const STATUS_LABELS = {
  pending: "On hold",
  payable: "Payable",
  paid: "Paid",
  void: "Cancelled",
} as const;

const VOID_LABELS: Record<string, string> = {
  refund: "Refunded",
  chargeback: "Chargeback",
  self_referral: "Own account",
  admin: "Cancelled",
};

type SignUpWeek = { date: string; count: number };

/** The tabs under the summary, each its own URL (?tab=), rendered on the server. */
const TABS = ["overview", "commissions", "payouts", "settings"] as const;
type Tab = (typeof TABS)[number];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** ?tab=, else the Commissions tab for an older pager link (?page= alone), else Overview. */
function tabOf(tab: string | undefined, page: string | undefined): Tab {
  if (TABS.includes(tab as Tab)) return tab as Tab;
  return page ? "commissions" : "overview";
}

const tabHref = (tab: Tab) =>
  tab === "overview" ? "/settings/affiliate" : `/settings/affiliate?tab=${tab}`;

export default async function AffiliateSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isFeatureAvailable("affiliates")) notFound();
  const t = await getAppTranslations("app.settings.affiliate.page");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(signInPath("/settings/affiliate"));

  // ?page= pages the commissions table; the totals cover every commission.
  const params = await searchParams;
  const page = first(params.page);
  const now = new Date();
  const loaded = await loadAffiliateDashboard(session.user.id, now, {
    page: parsePage(page),
  });
  // The Activity chart: only for an affiliate with a link.
  const row = loaded.ready ? loaded.value.affiliate : null;
  const signUpWeeks =
    row && (row.status === "approved" || row.status === "suspended")
      ? await loadSignUpWeeks(row.id, now)
      : [];

  return (
    <ConfirmIdentityProvider>
      <div className="qs qa-ref space-y-6">
        <SettingsHeader
          description={t("earnAffiliateCommissionPercentOf", {
            AFFILIATE_COMMISSION_PERCENT,
            AFFILIATE_COMMISSION_MONTHS,
          })}
          title={t("affiliateProgram")}
        />
        {!loaded.ready ? (
          <p className="qs-note">{t("theAffiliateProgramIsntAvailable")}</p>
        ) : (
          <Dashboard
            dashboard={loaded.value}
            signUpWeeks={signUpWeeks}
            tab={tabOf(first(params.tab), page)}
          />
        )}
      </div>
    </ConfirmIdentityProvider>
  );
}

function Dashboard({
  dashboard,
  signUpWeeks,
  tab,
}: {
  dashboard: AffiliateDashboard;
  signUpWeeks: SignUpWeek[];
  tab: Tab;
}) {
  const t = use(getAppTranslations("app.settings.affiliate.page"));
  const row = dashboard.affiliate;
  if (!row) {
    return (
      <SettingsSection
        description={t("shareQrdxAndEarnA")}
        footer={
          <Button asChild>
            <Link href="/affiliates#apply">{t("readTheTermsAndApply")}</Link>
          </Button>
        }
        id="apply"
        title={t("youreNotAnAffiliateYet")}
      >
        <p className="text-muted-foreground py-5 text-sm text-pretty">
          {t("readHowItWorksAnd")}
        </p>
      </SettingsSection>
    );
  }

  if (row.status === "pending" || row.status === "rejected") {
    return (
      <SettingsSection
        description={
          row.status === "pending"
            ? t("thanksForApplyingWeReview")
            : t("yourApplicationWasntAcceptedSo")
        }
        id="status"
        title={
          row.status === "pending"
            ? t("yourApplicationIsBeingReviewed")
            : t("applicationNotAccepted")
        }
      >
        <SettingsRow label={t("applied")}>
          <p className="text-sm">{dateFormat.format(row.createdAt)}</p>
        </SettingsRow>
      </SettingsSection>
    );
  }

  const suspended = row.status === "suspended";
  const link = referralLink(row.code);
  return (
    <>
      {/* The link and its terms at the left, the link as a QR code at the right. */}
      <section
        aria-labelledby="link-title"
        className="qa-ref-top scroll-mt-24"
        id="link"
      >
        <div className="qa-ref-main">
          <div className="qa-ref-head">
            <h2 id="link-title">{t("yourReferralLink")}</h2>
            <SettingsPill on={!suspended}>
              {suspended ? t("suspended") : t("approved")}
            </SettingsPill>
            <a className="qa-more" href="/legal/affiliate-terms">
              {t("viewTerms")}
              <ExportSquare aria-hidden />
            </a>
          </div>
          <p className="qa-ref-lede">
            {suspended
              ? t("yourAccountIsSuspendedNew")
              : t("shareThisLinkPeopleWho")}
          </p>
          <ReferralLinkField link={link} />
          <p className="qs-help">{t("aSignUpCountsWhen")}</p>
          <ul className="qa-ref-terms">
            <li>
              <PercentageCircle aria-hidden />
              {t("commissionTerm", {
                percent: AFFILIATE_COMMISSION_PERCENT,
                months: AFFILIATE_COMMISSION_MONTHS,
              })}
            </li>
            <li>
              <Wallet aria-hidden />
              {t("payoutTerm", {
                method: AFFILIATE_PAYOUT_METHOD,
                minimum: AFFILIATE_MIN_PAYOUT_LABEL,
              })}
            </li>
            <li className="qa-ref-terms-foot">
              <Timer1 aria-hidden />
              <TermHint
                hint={t("eachCommissionWaitsAffiliateHold", {
                  AFFILIATE_HOLD_DAYS,
                })}
              >
                {t("holdTerm", { days: AFFILIATE_HOLD_DAYS })}
              </TermHint>
            </li>
          </ul>
        </div>
        <div className="qa-ref-side">
          <div
            aria-label={t("qrForYourLink")}
            className="qa-ref-qr"
            role="img"
          >
            <CodeQr style={null} value={link} />
          </div>
          <ReferralQrDownload code={row.code} link={link} />
        </div>
      </section>

      <div className="qa-ref-row">
        <Activity dashboard={dashboard} weeks={signUpWeeks} />
        <SettingsSection
          footer={
            <Button asChild size="sm" variant="outline">
              <Link href={`${tabHref("settings")}#paypal`}>
                {t("payoutSettings")}
              </Link>
            </Button>
          }
          id="earnings"
          title={t("earnings")}
        >
          <dl className="qa-ref-money">
            <div>
              <dt>{t("onHold")}</dt>
              <dd>
                <Amounts totals={dashboard.totals.pending} />
              </dd>
            </div>
            <div>
              <dt>{t("payable")}</dt>
              <dd>
                <Amounts totals={dashboard.totals.payable} />
              </dd>
            </div>
            <div>
              <dt>{t("paid")}</dt>
              <dd>
                <Amounts totals={dashboard.totals.paid} />
              </dd>
            </div>
          </dl>
        </SettingsSection>
      </div>

      <nav aria-label={t("affiliateProgram")} className="qx-tabnav">
        <ul>
          {TABS.map((item) => (
            <li key={item}>
              <Link
                aria-current={item === tab ? "page" : undefined}
                href={tabHref(item)}
                scroll={false}
              >
                {t(`tabs.${item}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "overview" && (
        <div className="qa-ref-steps">
          <Step
            action={<CopyLinkButton link={link} />}
            body={t("shareYourLinkBody")}
            figure={<ShareFigure />}
            title={t("shareYourLink")}
          />
          <Step
            action={<DownloadQrButton code={row.code} link={link} />}
            body={t("printYourCodeBody")}
            figure={<PrintFigure link={link} />}
            title={t("printYourCode")}
          />
          <Step
            action={
              row.paypalEmail ? (
                <Button disabled size="sm" variant="outline">
                  <TickCircle aria-hidden className="text-muted-foreground" />
                  {t("paypalEmailAdded")}
                </Button>
              ) : suspended ? null : (
                <Button asChild size="sm" variant="outline">
                  <Link href={`${tabHref("settings")}#paypal`}>
                    {t("addPaypalEmail")}
                  </Link>
                </Button>
              )
            }
            body={t("getPaidBody", {
              method: AFFILIATE_PAYOUT_METHOD,
              minimum: AFFILIATE_MIN_PAYOUT_LABEL,
            })}
            figure={<GetPaidFigure />}
            title={t("getPaid")}
          />
        </div>
      )}

      {tab === "commissions" && <Commissions dashboard={dashboard} />}
      {tab === "payouts" && <Payouts dashboard={dashboard} />}
      {tab === "settings" && (
        <div className="space-y-6">
          {suspended ? (
            <SettingsSection id="paypal" title={t("paypalEmail")}>
              <p className="py-5 text-sm">{row.paypalEmail ?? t("notSet")}</p>
            </SettingsSection>
          ) : (
            <PaypalEmailForm
              current={row.paypalEmail}
              description={t("payoutsGoOutByHand", {
                AFFILIATE_MIN_PAYOUT_LABEL,
              })}
            />
          )}
          {suspended || row.previousCode ? (
            <SettingsSection
              description={
                row.previousCode
                  ? t("youChoseThisCodeLinks", {
                      previousCode: row.previousCode,
                    })
                  : undefined
              }
              id="code"
              title={t("code")}
            >
              <p className="py-5 font-mono text-sm">{row.code}</p>
            </SettingsSection>
          ) : (
            <ChooseCodeForm
              current={row.code}
              description={t("yourCodeIsRandomYou")}
              title={t("code")}
            />
          )}
        </div>
      )}

      <p className="text-muted-foreground text-sm">
        {t.rich("questionsReadHowItWorks", {
          link: (chunks) => (
            <Link className="underline underline-offset-4" href="/affiliates">
              {chunks}
            </Link>
          ),
        })}{" "}
        {t.rich("theFullTermsAreIn", {
          link: (chunks) => (
            <a
              className="underline underline-offset-4"
              href="/legal/affiliate-terms"
            >
              {chunks}
            </a>
          ),
          link2: (chunks) => (
            <a
              className="underline underline-offset-4"
              href={`mailto:${SUPPORT_EMAIL}`}
            >
              {chunks}
            </a>
          ),
        })}
      </p>
    </>
  );
}

/**
 * Sign-ups week by week (lib/affiliates/activity.ts) over the totals. Visits
 * have no dates (a running count), so they're a total only.
 */
function Activity({
  dashboard,
  weeks,
}: {
  dashboard: AffiliateDashboard;
  weeks: SignUpWeek[];
}) {
  const t = use(getAppTranslations("app.settings.affiliate.page"));
  const empty = dashboard.signUps === 0;
  return (
    <SettingsSection
      description={t("activityDescription")}
      id="activity"
      title={t("activity")}
    >
      <div className="qa-ref-chart">
        {empty ? (
          <div className="qa-ref-empty">
            {/* A faded sample line behind the pointer: what will draw here. */}
            <svg aria-hidden preserveAspectRatio="none" viewBox="0 0 300 80">
              <path d="M0 70 C40 66 60 52 100 56 S160 30 200 36 S260 14 300 10" />
            </svg>
            <span className="qs-tile">
              <MouseCircle aria-hidden />
            </span>
            <b>
              {dashboard.clicks === 0 ? t("noVisitsYet") : t("noSignUpsYet")}
            </b>
            <p>
              {dashboard.clicks === 0
                ? t("noVisitsYetBody")
                : t("noSignUpsYetBody")}
            </p>
          </div>
        ) : (
          <ScansChart
            data={weeks}
            interval="week"
            label={t("signUps")}
            tickInterval="day"
          />
        )}
      </div>
      <dl className="qs-stats qs-bleed">
        <Stat
          label={t("linkVisits")}
          value={dashboard.clicks.toLocaleString("en-US")}
        />
        <Stat
          label={t("signUps")}
          value={dashboard.signUps.toLocaleString("en-US")}
        />
        <Stat
          label={t("payingCustomers")}
          value={dashboard.payingCustomers.toLocaleString("en-US")}
        />
      </dl>
    </SettingsSection>
  );
}

/** One of the Overview's three cards: a line figure, a title, two lines, one button. */
function Step({
  figure,
  title,
  body,
  action,
}: {
  figure: ReactNode;
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <div className="qa-ref-step">
      <div aria-hidden className="qa-ref-fig">
        {figure}
      </div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action && <div className="qa-ref-step-act">{action}</div>}
    </div>
  );
}

function Payouts({ dashboard }: { dashboard: AffiliateDashboard }) {
  const t = use(getAppTranslations("app.settings.affiliate.page"));
  return (
    <SettingsSection id="payouts" title={t("payouts")}>
      {dashboard.payouts.length === 0 ? (
        <p className="text-muted-foreground py-5 text-sm">
          {t("noPayoutsYet")}
        </p>
      ) : (
        <div className="py-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("date")}</TableHead>
                <TableHead>{t("amount")}</TableHead>
                <TableHead>{t("paypalTransaction")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dashboard.payouts.map((payout) => (
                <TableRow key={payout.id}>
                  <TableCell>{dateFormat.format(payout.paidAt)}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatMinorAmount(payout.amount, payout.currency)}
                    {payout.fxRates && payout.fxDate && (
                      <span className="text-muted-foreground block text-xs">
                        {t("valueEcbFxdate", {
                          value: Object.entries(payout.fxRates)
                            .map(
                              ([currency, rate]) =>
                                `${currency.toUpperCase()} at ${rate} US$ each`,
                            )
                            .join(", "),
                          fxDate: payout.fxDate,
                        })}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {payout.paypalReference}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </SettingsSection>
  );
}

function Commissions({ dashboard }: { dashboard: AffiliateDashboard }) {
  const t = use(getAppTranslations("app.settings.affiliate.page"));
  return (
    <SettingsSection
      description={t("onePerPaymentByA")}
      id="commissions"
      title={t("commissions")}
    >
      {dashboard.commissions.total === 0 ? (
        <p className="text-muted-foreground py-5 text-sm">
          {t("noCommissionsYetTheyAppear")}
        </p>
      ) : (
        <div className="py-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("payment")}</TableHead>
                <TableHead>{t("commission")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("payableFrom")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dashboard.commissions.rows.map((commission) => (
                <TableRow key={commission.id}>
                  <TableCell>
                    {dateFormat.format(commission.orderPaidAt)}
                    <span className="text-muted-foreground block text-xs tabular-nums">
                      {formatMinorAmount(
                        commission.orderAmount,
                        commission.currency,
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatMinorAmount(commission.amount, commission.currency)}
                  </TableCell>
                  <TableCell>
                    {commission.status === "void"
                      ? (VOID_LABELS[commission.voidReason ?? ""] ??
                        STATUS_LABELS.void)
                      : STATUS_LABELS[commission.status]}
                  </TableCell>
                  <TableCell>
                    {commission.status === "void"
                      ? "—"
                      : dateFormat.format(commission.availableAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <CommissionsPager
            page={dashboard.commissions.page}
            total={dashboard.commissions.total}
          />
        </div>
      )}
    </SettingsSection>
  );
}
