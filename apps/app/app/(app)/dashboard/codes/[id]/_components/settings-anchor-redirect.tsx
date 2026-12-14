"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CODE_OPTION_ANCHORS } from "@/app/(app)/dashboard/codes/_lib/code-options";

const OPTION_ANCHORS = new Set(Object.values(CODE_OPTION_ANCHORS));

/**
 * The options moved from the Settings tab to chips on the code's form:
 * an old link to one (?tab=settings#utm, #routing, #access, #tracking)
 * goes on to the form, where the anchor opens that option's panel.
 */
export function SettingsAnchorRedirect({
  overviewHref,
}: {
  overviewHref: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const anchor = window.location.hash.replace(/^#/, "");
    if (OPTION_ANCHORS.has(anchor)) {
      router.replace(`${overviewHref}#${anchor}`, { scroll: false });
    }
  }, [overviewHref, router]);
  return null;
}
