import { SampleButton } from "@/components/limits/gate-sample";

/** The setup card's fields, as the real card labels them (sso-manager.tsx). */
const FIELDS = ["Email domain", "Issuer URL", "Client ID", "Client secret"];

/**
 * What setting up single sign-on looks like, for the upgrade gate over it
 * (components/limits/upgrade-gate.tsx): the protocol switch and the setup
 * card's empty fields under their real labels.
 */
export function SsoSample() {
  return (
    <div className="space-y-5 border-t py-6">
      <div className="bg-muted inline-flex rounded-full p-1 text-sm">
        <span className="bg-background rounded-full px-3 py-1 font-medium shadow-xs">
          OIDC
        </span>
        <span className="text-muted-foreground px-3 py-1">SAML</span>
      </div>
      <div className="grid max-w-xl gap-4">
        {FIELDS.map((label) => (
          <div className="space-y-1.5" key={label}>
            <p className="text-sm font-medium">{label}</p>
            <span className="border-input block h-9 rounded-md border" />
          </div>
        ))}
      </div>
      <SampleButton>Save connection</SampleButton>
    </div>
  );
}
