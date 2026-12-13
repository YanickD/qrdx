"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { MessageQuestion } from "iconsax-reactjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { HELP_LINKS } from "./help-links";

/** Docs, help and support. */
export function HelpMenu() {
  const t = useTranslations("app.shell.helpMenu");
  const links = useTranslations("app.shell.helpLinks");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={t("help")}
          className="qa-ib"
          size="icon"
          variant="ghost"
        >
          <MessageQuestion aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {HELP_LINKS.map(({ id, href, icon: LinkIcon }) => (
          <DropdownMenuItem asChild key={id}>
            <Link href={href}>
              <LinkIcon aria-hidden />
              {links(id)}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
