// GET /v1/health's query and the MCP tool check_code_health's input.
// Client-safe (no server-only import), so the OpenAPI generator
// (lib/openapi) documents exactly what the route validates.

import { z } from "zod";
import { HEALTH_ISSUE_TYPES, HEALTH_SEVERITIES } from "./types";

/** GET /v1/health query, and the MCP tool's input. */
export const healthQuerySchema = z.object({
  type: z
    .enum(HEALTH_ISSUE_TYPES)
    .optional()
    .describe("Only issues of this type"),
  severity: z
    .enum(HEALTH_SEVERITIES)
    .optional()
    .describe("Only issues of this severity"),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .default(100)
    .describe("Most issues to return, the worst first"),
});
export type HealthQuery = z.infer<typeof healthQuerySchema>;
