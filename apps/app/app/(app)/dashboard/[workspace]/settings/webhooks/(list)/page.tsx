import { Button } from "@repo/design-system/components/ui/button";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/app/(app)/dashboard/_components/page-header";
import {
  SettingsNotice,
  SettingsStack,
  SettingsTag,
} from "@/app/(app)/dashboard/[workspace]/settings/_components/settings-ui";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { UpgradePlanButton } from "@/app/(app)/dashboard/webhooks/_components/upgrade-plan-button";
import { WebhooksManager } from "@/app/(app)/dashboard/webhooks/_components/webhooks-manager";
import { WebhooksSample } from "@/app/(app)/dashboard/webhooks/_components/webhooks-sample";
import { ConfirmIdentityProvider } from "@/components/confirm-identity/provider";
import { InfoHint } from "@/components/help/info-hint";
import { UpgradeGate } from "@/components/limits/upgrade-gate";
import { getCheckoutOpen } from "@/lib/checkout-availability";
import {
  canManageWebhooks,
  listEndpoints,
  webhookPlan,
} from "@/lib/events/endpoints";
import { MAX_WEBHOOK_ENDPOINTS } from "@/lib/events/types";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { isOwnWorkspaceScope } from "@/lib/own-workspace";
import { cheapestPlanWith } from "@/lib/plans";
import { type PaidPlan, PLAN_NAMES } from "@/lib/pricing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("webhooks"),
    robots: { index: false, follow: false },
  };
}

const DOCS_HREF = "/docs/webhooks";

export default async function WebhooksPage() {
  const [t, tList, tGate] = await Promise.all([
    getAppTranslations("app.dashboard.settings.webhooks.page"),
    getAppTranslations("app.dashboard.webhooks.webhooksManager"),
    getAppTranslations("limits.upgradeGate"),
  ]);
  const scope = await requireDashboardScope();
  const [{ plan, allowed }, endpoints] = await Promise.all([
    webhookPlan(scope),
    listEndpoints(scope),
  ]);
  const isTeam = !isOwnWorkspaceScope(scope);
  const canManage = canManageWebhooks(scope);

  const header = (
    <PageHeader
      description={t("sendScansNewAndChanged")}
      title={
        <>
          {t("webhooks")} <InfoHint align="start" id="webhooks" side="bottom" />
        </>
      }
    >
      {allowed && (
        <SettingsTag>
          {t("lengthMaxWebhookEndpointsEndpoints", {
            length: endpoints.length,
            MAX_WEBHOOK_ENDPOINTS,
          })}
        </SettingsTag>
      )}
      <SettingsTag tone={plan === "business" ? "blue" : undefined}>
        {PLAN_NAMES[plan]}
      </SettingsTag>
      <Button asChild size="sm" variant="outline">
        <Link href={DOCS_HREF}>{t("docs")}</Link>
      </Button>
    </PageHeader>
  );

  // Nothing to keep yet: a faded sample of the list under the gate. A team's
  // plan is its owners', so only an own workspace is offered the upgrade.
  if (!allowed && endpoints.length === 0) {
    const gatePlan = (cheapestPlanWith((limits) => limits.webhooks) ??
      "business") as PaidPlan;
    return (
      <>
        {header}
        <UpgradeGate
          action={tGate("upgradeTo", { plan: PLAN_NAMES[gatePlan] })}
          body={
            <>
              {t("gateBody", { plan: PLAN_NAMES[gatePlan] })}
              {isTeam && <> {t("teamFeaturesFollowThePlan")}</>}
            </>
          }
          canUpgrade={!isTeam && getCheckoutOpen()[gatePlan]}
          figure="Webhook"
          learnMoreHref={DOCS_HREF}
          plan={gatePlan}
          preview={
            <WebhooksSample
              addEndpoint={tList("addEndpoint")}
              lede={tList("eventsFromThisWorkspaceAre")}
            />
          }
          surface="webhooks_gate"
          title={t("gateTitle")}
        />
      </>
    );
  }

  return (
    <>
      {header}
      <SettingsStack>
        {!allowed && (
          <SettingsNotice
            action={!isTeam && <UpgradePlanButton plan="business" size="sm" />}
          >
            {isTeam
              ? t("thisTeamsPlanNoLonger")
              : t("yourPlanNoLongerIncludes")}{" "}
            {t("yourEndpointsAreKeptBut")}
          </SettingsNotice>
        )}

        {!canManage && (
          <SettingsNotice tone="info">
            {t("onlyTeamOwnersAndAdmins")}
          </SettingsNotice>
        )}

        {/* Showing a signing secret asks "Confirm it's you". */}
        <div className="qs-block" data-flush="">
          <ConfirmIdentityProvider>
            <WebhooksManager
              allowed={allowed}
              canAdd={allowed && endpoints.length < MAX_WEBHOOK_ENDPOINTS}
              canManage={canManage}
              canUpgrade={!isTeam}
              endpoints={endpoints}
            />
          </ConfirmIdentityProvider>
        </div>
      </SettingsStack>
    </>
  );
}
