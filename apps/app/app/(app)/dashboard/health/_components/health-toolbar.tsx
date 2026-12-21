"use client";

// The Health page's filters, as the codes list has them: one Filter menu
// (issue type, severity, folder, tag) at the end of the Issues heading row
// (its children), the filters in use as removable chips under it. They live in the URL (healthHref), so a filtered view can
// be linked and reloaded.

import { Close as X } from "@repo/design-system/components/icons";
import { Button } from "@repo/design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { Category, Danger, Filter, Folder2, Tag2 } from "iconsax-reactjs";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useTransition } from "react";
import { TagDot } from "@/app/(app)/dashboard/codes/_components/tag-chip";
import {
  countHealthFilters,
  type HealthFilters,
  healthHref,
  NO_FOLDER,
  NO_HEALTH_FILTERS,
} from "@/app/(app)/dashboard/health/_lib/filters";
import {
  HEALTH_ISSUE_TYPES,
  HEALTH_SEVERITIES,
  type HealthIssueType,
  type HealthSeverity,
} from "@/lib/health/types";

const ANY = "any";

export function HealthToolbar({
  children,
  filters,
  folders,
  showFilter,
  tags,
}: {
  /** The heading and its count, at the start of the row. */
  children: ReactNode;
  filters: HealthFilters;
  folders: { id: string; name: string }[];
  /** False while the workspace has no issues: nothing to filter. */
  showFilter: boolean;
  tags: { id: string; name: string; color: string | null }[];
}) {
  const t = useTranslations("app.dashboard.health");
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const go = (patch: Partial<HealthFilters>) =>
    startTransition(() => {
      router.push(healthHref(pathname, filters, patch), { scroll: false });
    });
  const active = countHealthFilters(filters);
  const folderName = (id: string) =>
    id === NO_FOLDER
      ? t("filters.noFolder")
      : (folders.find((item) => item.id === id)?.name ?? id);
  const tag = tags.find((item) => item.id === filters.tag);

  const chip = (
    key: string,
    label: ReactNode,
    clear: Partial<HealthFilters>,
  ) => (
    <Button
      className="h-7 rounded-full"
      key={key}
      onClick={() => go(clear)}
      size="sm"
      variant="secondary"
    >
      {label}
      <X aria-hidden />
      <span className="sr-only">{t("filters.removeFilter")}</span>
    </Button>
  );

  return (
    <div className="qc-bar space-y-2">
      <div className="flex min-h-9 items-center gap-3">
        <div className="flex min-w-0 items-baseline gap-3">{children}</div>
        {showFilter && (
          <div className="ms-auto flex gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Filter aria-hidden />
                  {t("filters.filter")}
                  {active > 0 && (
                    <span className="bg-foreground text-background rounded-full px-1.5 text-[11px] leading-4 font-medium tabular-nums">
                      {active}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Category aria-hidden />
                    {t("filters.issue")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      onValueChange={(value) =>
                        go({
                          type:
                            value === ANY ? null : (value as HealthIssueType),
                        })
                      }
                      value={filters.type ?? ANY}
                    >
                      <DropdownMenuRadioItem value={ANY}>
                        {t("filters.anyIssue")}
                      </DropdownMenuRadioItem>
                      {HEALTH_ISSUE_TYPES.map((type) => (
                        <DropdownMenuRadioItem key={type} value={type}>
                          {t(`types.${type}`)}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Danger aria-hidden />
                    {t("filters.severity")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      onValueChange={(value) =>
                        go({
                          severity:
                            value === ANY ? null : (value as HealthSeverity),
                        })
                      }
                      value={filters.severity ?? ANY}
                    >
                      <DropdownMenuRadioItem value={ANY}>
                        {t("filters.anySeverity")}
                      </DropdownMenuRadioItem>
                      {HEALTH_SEVERITIES.map((severity) => (
                        <DropdownMenuRadioItem key={severity} value={severity}>
                          {t(`summary.severities.${severity}`)}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Folder2 aria-hidden />
                    {t("filters.folder")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-80 w-56 overflow-y-auto">
                    <DropdownMenuRadioGroup
                      onValueChange={(value) =>
                        go({ folder: value === ANY ? null : value })
                      }
                      value={filters.folder ?? ANY}
                    >
                      <DropdownMenuRadioItem value={ANY}>
                        {t("filters.anyFolder")}
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value={NO_FOLDER}>
                        {t("filters.noFolder")}
                      </DropdownMenuRadioItem>
                      {folders.map((folder) => (
                        <DropdownMenuRadioItem
                          key={folder.id}
                          value={folder.id}
                        >
                          <span className="truncate">{folder.name}</span>
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Tag2 aria-hidden />
                    {t("filters.tag")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-80 w-56 overflow-y-auto">
                    {tags.length === 0 ? (
                      <p className="text-muted-foreground px-2 py-1.5 text-xs">
                        {t("filters.noTagsYet")}
                      </p>
                    ) : (
                      <DropdownMenuRadioGroup
                        onValueChange={(value) =>
                          go({ tag: value === ANY ? null : value })
                        }
                        value={filters.tag ?? ANY}
                      >
                        <DropdownMenuRadioItem value={ANY}>
                          {t("filters.anyTag")}
                        </DropdownMenuRadioItem>
                        {tags.map((item) => (
                          <DropdownMenuRadioItem key={item.id} value={item.id}>
                            <TagDot color={item.color} />
                            <span className="truncate">{item.name}</span>
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {active > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          {filters.type &&
            chip("type", t(`types.${filters.type}`), { type: null })}
          {filters.severity &&
            chip("severity", t(`summary.severities.${filters.severity}`), {
              severity: null,
            })}
          {filters.folder &&
            chip("folder", folderName(filters.folder), { folder: null })}
          {filters.tag &&
            chip(
              "tag",
              <>
                <TagDot color={tag?.color} />
                {tag?.name ?? filters.tag}
              </>,
              { tag: null },
            )}
          {active > 1 && (
            <Button
              className="text-muted-foreground h-7"
              onClick={() => go(NO_HEALTH_FILTERS)}
              size="sm"
              variant="ghost"
            >
              {t("filters.clearAll")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
