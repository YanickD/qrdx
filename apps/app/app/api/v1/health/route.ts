import type { NextRequest } from "next/server";
import { NO_STORE, resolveApiScope } from "@/app/api/v1/codes/_lib/api";
import { withApiUsage } from "@/lib/analytics/usage";
import { withApiQuotaHeaders } from "@/lib/api-quota";
import { handleError } from "@/lib/error-response";
import { healthReportForApi } from "@/lib/health/api";
import { healthQuerySchema } from "@/lib/health/query";
import { parseWithSchema } from "@/lib/request-guards";

/**
 * The workspace's live codes that won't work for someone scanning them,
 * worst and most scanned first: the dashboard's Health page as data
 * (lib/health). Read-only, codes:read; every plan. Destination checks are
 * the last stored ones (about once a day); this never requests a
 * destination.
 */
const handleGET = withApiQuotaHeaders(async (req: NextRequest) => {
  try {
    const scope = await resolveApiScope(req, "read");
    const query = parseWithSchema(
      healthQuerySchema,
      Object.fromEntries(req.nextUrl.searchParams),
    );
    return Response.json(
      { data: await healthReportForApi(scope, query) },
      { headers: NO_STORE },
    );
  } catch (error) {
    return handleError(error, { route: "GET /api/v1/health" });
  }
});

// Counted with the codes' requests (lib/analytics/usage.ts).
export const GET = withApiUsage("codes", handleGET);
