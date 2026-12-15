"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useSyncExternalStore } from "react";
import { NEW_CHIP } from "@/components/community/card-layout";
import { NewTag } from "@/components/new-tag";
import { isNewUntil, type NewUntil } from "@/config/navigation";

const subscribe = () => () => {};

/**
 * Whether a menu or footer link is still new (config/navigation.ts
 * `newUntil`). Most pages with the header are static, so it's decided in the
 * browser after hydration (the server and a build say no): a build that
 * outlives the date never shows a stale tag or mismatches. `now` is for tests.
 */
export function useIsNewUntil(
  newUntil: NewUntil | undefined,
  now?: Date,
): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isNewUntil(newUntil, now),
    () => false,
  );
}

/**
 * The "New" tag after a link's name in the header's menus, the mobile menu
 * and the footer: the community cards' tag (components/new-tag.tsx with the
 * clean kit's white tag and blue square, `qx-cm-new`), until `newUntil`.
 */
export function NavNewTag({
  newUntil,
  now,
  className,
}: {
  newUntil?: NewUntil;
  now?: Date;
  className?: string;
}) {
  const isNew = useIsNewUntil(newUntil, now);
  return isNew ? (
    <NewTag className={cn(NEW_CHIP, "shrink-0", className)} data-new-tag="" />
  ) : null;
}
