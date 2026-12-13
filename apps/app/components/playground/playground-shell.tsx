import { JsonLd } from "@repo/design-system/components/seo/json-ld";
import { cleanFonts } from "@repo/design-system/lib/clean-fonts";
import { cn } from "@repo/design-system/lib/utils";
import type { ReactNode } from "react";
import { InviteNote } from "@/components/invites/invite-note";
import { SeasonalPlayground } from "@/components/seasonal/playground-layer";
import { organizationSchema } from "@/lib/seo-schema";
import { Providers } from "./playground-providers";

/**
 * The playground's page frame: the full-height editor, which carries its
 * own top bar (components/editor/action-bar.tsx: the brand as the way back
 * to the site, the actions, Download and the account) instead of the site
 * header, so the preview and the controls get the height. Shared by
 * /playground in every language (app/[lang]/playground) and the shared
 * theme links (app/(app)/playground/[...qrId]).
 *
 * The 9 Dec layout in the signed-in app's look (owner, 13 Dec 2026): the
 * root carries the dashboard's scope (.qx-clean, .qx-app and .qa-calm, as
 * components/app-shell/app-frame.tsx; the tokens, faces, square corners and
 * the design system's parts) and .qx-play, the editor's own finishing rules
 * in styles/clean-playground.css. Both themes, dark the default.
 */
export function PlaygroundShell({
  heading,
  children,
}: {
  /** The page's (visually hidden) h1, in the page's language. */
  heading: string;
  children: ReactNode;
}) {
  return (
    <Providers>
      <JsonLd data={organizationSchema} />
      <div
        className={cn(
          cleanFonts,
          "qx-clean qx-app qa-calm qx-play relative isolate flex h-svh flex-col overflow-hidden",
        )}
      >
        {/* A visit through a friend's invite link (/i/<code>), signed out. */}
        <InviteNote />
        <SeasonalPlayground />
        <main className="isolate flex flex-1 flex-col overflow-hidden">
          <h1 className="sr-only">{heading}</h1>
          {children}
        </main>
      </div>
    </Providers>
  );
}
