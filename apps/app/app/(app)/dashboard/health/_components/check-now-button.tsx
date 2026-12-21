"use client";

import { toast } from "@repo/design-system";
import { Button } from "@repo/design-system/components/ui/button";
import { Refresh2 } from "iconsax-reactjs";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { checkHealthNow } from "@/actions/code-health";

/**
 * Check now: re-checks the workspace's destinations (actions/code-health.ts,
 * rate-limited per workspace), then reloads the page's report. Shown only
 * to members who can edit codes; the action refuses the others too.
 */
export function CheckNowButton() {
  const t = useTranslations("app.dashboard.health.checkNow");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const result = await checkHealthNow();
      if (!result.ok) {
        toast.error(
          result.code === "RATE_LIMITED"
            ? t("rateLimited")
            : result.code === "FORBIDDEN"
              ? t("forbidden")
              : t("failed"),
        );
        return;
      }
      toast.success(
        result.queued > 0
          ? t("doneQueued", { checked: result.checked })
          : t("done", { checked: result.checked }),
      );
      router.refresh();
    });

  return (
    <Button disabled={pending} onClick={run} variant="outline">
      <Refresh2
        aria-hidden
        className={pending ? "motion-safe:animate-spin" : undefined}
      />
      {pending ? t("checking") : t("button")}
    </Button>
  );
}
