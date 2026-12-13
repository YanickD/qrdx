"use client";

import { SkeletonProvider } from "@/components/clean/skeleton";
import { KeyboardShortcutsTrigger } from "@/components/keyboard-shortcuts-trigger";
import { KeyboardShortcutProvider } from "@/lib/hooks/use-keyboard-shortcuts";
import { UserSettingsProvider } from "@/lib/hooks/user-settings-provider";

export const Providers = ({ children }: { children: React.ReactNode }) => {
  // The loading bars the editor's shared parts draw (the logo gallery, the
  // community sheet, the content forms' pickers, the code while it loads),
  // set up as the app shell sets them up for the dashboard.
  return (
    <SkeletonProvider>
      <UserSettingsProvider>
        <KeyboardShortcutProvider>
          <KeyboardShortcutsTrigger>{children}</KeyboardShortcutsTrigger>
        </KeyboardShortcutProvider>
      </UserSettingsProvider>
    </SkeletonProvider>
  );
};
