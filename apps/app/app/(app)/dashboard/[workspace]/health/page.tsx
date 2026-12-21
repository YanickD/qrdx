import type { Metadata } from "next";
import { requireDashboardScope } from "@/app/(app)/dashboard/codes/_lib/qr-codes";
import { HealthView } from "@/app/(app)/dashboard/health/_components/health-view";
import { parseHealthFilters } from "@/app/(app)/dashboard/health/_lib/filters";
import { loadWorkspaceHealth } from "@/lib/health/report";
import { getAppTranslations } from "@/lib/i18n/app-locale";
import { can } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getAppTranslations("app.pageTitles");
  return {
    title: t("health"),
    robots: { index: false, follow: false },
  };
}

/**
 * Which live codes won't work for someone scanning them, on every plan.
 * Whoever can see the workspace's codes sees it; Check now is for members
 * who can edit them.
 */
export default async function HealthPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const scope = await requireDashboardScope();
  const [{ workspace }, query] = await Promise.all([params, searchParams]);
  const health = await loadWorkspaceHealth(scope);
  return (
    <HealthView
      data={{
        health,
        filters: parseHealthFilters(query),
        slug: workspace,
        canCheck: can(scope.role, "content.write"),
      }}
    />
  );
}
