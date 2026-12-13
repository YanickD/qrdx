// The faded samples under the upgrade gates (components/limits/upgrade-gate.tsx),
// each drawn with the English its page passes: the real headings and labels
// show, and nothing in them could read as the workspace's own data, so no
// digit anywhere (no counts, dates, addresses or times).
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PreciseLocationsSample } from "@/app/(app)/dashboard/codes/[id]/_components/precise-locations-sample";
import { DomainsSample } from "@/app/(app)/dashboard/domains/_components/domains-sample";
import { InviteSample } from "@/app/(app)/dashboard/team/_components/invite-sample";
import { WebhooksSample } from "@/app/(app)/dashboard/webhooks/_components/webhooks-sample";
import { AuditLogSample } from "@/ee/audit-log/audit-log-sample";
import { ClientPortalSample } from "@/ee/client-portal/client-portal-sample";
import { SsoSample } from "@/ee/sso/sso-sample";
import en from "@/messages/en.json";

const codes = en.app.dashboard.codes;
const settings = en.app.dashboard.settings;

/** The words a sample shows, tags and entities left out. */
const words = (node: ReactElement) =>
  renderToStaticMarkup(node)
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const SAMPLES: [name: string, node: ReactElement, shows: string[]][] = [
  [
    "a code's precise locations",
    <PreciseLocationsSample
      columns={[
        codes.preciseLocationsTable.location,
        codes.preciseLocationsTable.columns.count,
        codes.preciseLocationsTable.columns.accuracy,
        codes.preciseLocationsTable.columns.last,
      ]}
      key="precise"
      stats={[
        codes.preciseLocationsCard.asked,
        codes.preciseLocationsCard.shared,
        codes.preciseLocationsCard.allowed,
      ]}
    />,
    ["Asked", "Location", "Last scan"],
  ],
  [
    "webhooks",
    <WebhooksSample
      addEndpoint={en.app.dashboard.webhooks.webhooksManager.addEndpoint}
      key="webhooks"
      lede={
        en.app.dashboard.webhooks.webhooksManager.eventsFromThisWorkspaceAre
      }
    />,
    ["Add endpoint"],
  ],
  [
    "custom domains",
    <DomainsSample
      addDomain={en.app.dashboard.domains.domainsManager.addDomain}
      addHint={en.app.dashboard.domains.domainsManager.aSubdomainSuchAsGo}
      addTitle={en.app.dashboard.domains.domainsManager.addADomain}
      checkDns={en.app.dashboard.domains.domainsManager.checkDns}
      key="domains"
      verified={en.app.dashboard.domains.domainsManager.verified}
    />,
    ["Add a domain", "go.yourbrand.com", "Check DNS"],
  ],
  [
    "inviting people",
    <InviteSample
      createInviteLink={en.app.dashboard.team.inviteForm.createInviteLink}
      email={en.app.dashboard.team.inviteForm.email}
      emailPlaceholder={en.app.dashboard.team.inviteForm.teammateCompanyCom}
      key="invite"
      pendingInvitations={settings.team.page.pendingInvitations}
      role={en.app.dashboard.team.inviteForm.role}
    />,
    ["Email", "Role", "Create invite link", "Pending invitations"],
  ],
  ["the audit log", <AuditLogSample key="audit" />, ["Codes", "Team"]],
  [
    "single sign-on",
    <SsoSample key="sso" />,
    ["OIDC", "SAML", "Issuer URL", "Save connection"],
  ],
  [
    "the client portal",
    <ClientPortalSample
      clients={settings.clients.page.clients}
      key="portal"
      portalAddress={settings.clients.page.portalAddress}
    />,
    ["Portal address", "Clients"],
  ],
];

describe("the upgrade gates' samples", () => {
  it.each(SAMPLES)(
    "%s: the real labels, and no digit anywhere",
    (_, node, shows) => {
      const text = words(node);
      for (const label of shows) expect(text).toContain(label);
      expect(text).not.toMatch(/\d/);
    },
  );

  it.each(SAMPLES)("%s: nothing to press or follow", (_, node) => {
    const html = renderToStaticMarkup(node);
    // The gate makes its preview inert; the samples hold no controls anyway.
    expect(html).not.toMatch(/<(a|button|input|select|textarea)\b/);
  });
});
