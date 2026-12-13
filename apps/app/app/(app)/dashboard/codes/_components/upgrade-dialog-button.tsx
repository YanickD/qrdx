"use client";

import { Button } from "@repo/design-system/components/ui/button";
import type { ComponentProps, ReactNode } from "react";
import type { KnownCheckoutSurface } from "@/lib/checkout-surface";
import { useGetProDialogStore } from "@/store/get-pro-dialog-store";

/**
 * Opens the Get Pro dialog from a lock on scans (a frozen code's analytics,
 * history past the plan's window): checkout from there, or the plans page,
 * recording `surface` with a checkout started from it
 * (lib/checkout-surface.ts). The dialog tells someone who can't upgrade the
 * workspace who can.
 */
export function UpgradeDialogButton({
  surface,
  ...props
}: { surface: KnownCheckoutSurface } & Omit<
  ComponentProps<typeof Button>,
  "onClick" | "type"
>) {
  const openUpgradeDialog = useGetProDialogStore((s) => s.openUpgradeDialog);
  return (
    <Button
      onClick={() => openUpgradeDialog("pro", { surface })}
      type="button"
      {...props}
    />
  );
}

/**
 * The same as a plain button: a link inside a sentence ("…: upgrade to
 * view") by default, or styled by its container (`className`), like a
 * locked range in the Analytics page's segmented control.
 */
export function UpgradeDialogLink({
  surface,
  children,
  className = "text-foreground underline underline-offset-4",
  title,
}: {
  surface: KnownCheckoutSurface;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const openUpgradeDialog = useGetProDialogStore((s) => s.openUpgradeDialog);
  return (
    <button
      className={className}
      onClick={() => openUpgradeDialog("pro", { surface })}
      title={title}
      type="button"
    >
      {children}
    </button>
  );
}
