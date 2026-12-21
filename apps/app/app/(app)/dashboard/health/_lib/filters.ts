// The Health page's filters, kept in the URL (?type=&severity=&folder=&tag=).
// Pure and client-safe: the server page filters with it and the toolbar
// builds its links with it.

import {
  HEALTH_ISSUE_TYPES,
  HEALTH_SEVERITIES,
  type HealthIssueType,
  type HealthSeverity,
} from "@/lib/health/types";

/** ?folder= for codes that aren't in any folder. */
export const NO_FOLDER = "none";

export interface HealthFilters {
  type: HealthIssueType | null;
  severity: HealthSeverity | null;
  /** A folder id, NO_FOLDER, or null for every folder */
  folder: string | null;
  /** A tag id, or null for every tag */
  tag: string | null;
}

export const NO_HEALTH_FILTERS: HealthFilters = {
  type: null,
  severity: null,
  folder: null,
  tag: null,
};

type SearchParams = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function pick<T extends string>(list: readonly T[], value: string): T | null {
  return (list as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseHealthFilters(params: SearchParams): HealthFilters {
  const folder = one(params.folder);
  const tag = one(params.tag);
  return {
    type: pick(HEALTH_ISSUE_TYPES, one(params.type)),
    severity: pick(HEALTH_SEVERITIES, one(params.severity)),
    folder: ID_PATTERN.test(folder) ? folder : null,
    tag: ID_PATTERN.test(tag) ? tag : null,
  };
}

/** The Health page's URL with `patch` applied. */
export function healthHref(
  basePath: string,
  filters: HealthFilters,
  patch: Partial<HealthFilters>,
): string {
  const next = { ...filters, ...patch };
  const search = new URLSearchParams();
  if (next.type) search.set("type", next.type);
  if (next.severity) search.set("severity", next.severity);
  if (next.folder) search.set("folder", next.folder);
  if (next.tag) search.set("tag", next.tag);
  const query = search.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function countHealthFilters(filters: HealthFilters): number {
  return Object.values(filters).filter((value) => value !== null).length;
}

/** What a code needs for the folder and tag filters. */
interface FilterableCode {
  folderId: string | null;
  tagIds: readonly string[];
}

/** The folder and tag filters, which also apply to paused codes. */
export function matchesPlace(
  code: FilterableCode,
  filters: Pick<HealthFilters, "folder" | "tag">,
): boolean {
  if (filters.folder === NO_FOLDER && code.folderId !== null) return false;
  if (
    filters.folder &&
    filters.folder !== NO_FOLDER &&
    code.folderId !== filters.folder
  ) {
    return false;
  }
  return !filters.tag || code.tagIds.includes(filters.tag);
}

/** The rows the filters keep, in their order. */
export function filterHealthRows<
  R extends {
    code: FilterableCode;
    issue: { type: HealthIssueType; severity: HealthSeverity };
  },
>(rows: readonly R[], filters: HealthFilters): R[] {
  return rows.filter(
    (row) =>
      (!filters.type || row.issue.type === filters.type) &&
      (!filters.severity || row.issue.severity === filters.severity) &&
      matchesPlace(row.code, filters),
  );
}
