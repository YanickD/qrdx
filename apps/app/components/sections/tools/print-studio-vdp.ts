import Papa from "papaparse";
import type {
  CollateralCopy,
  CollateralItem,
  LabelSheetItem,
  QRProps,
} from "qrdx";

export interface VdpCsvTable {
  columns: string[];
  rows: string[][];
}

export const SAMPLE_LABEL_CSV = [
  "url,title,sku",
  "https://qrdx.dev/p/roast-01,Ethiopia Yirgacheffe,SKU-1001",
  "https://qrdx.dev/p/roast-02,Colombia Huila,SKU-1002",
  "https://qrdx.dev/p/roast-03,Guatemala Antigua,SKU-1003",
  "https://qrdx.dev/p/roast-04,Kenya Nyeri,SKU-1004",
  "https://qrdx.dev/p/roast-05,Sumatra Mandheling,SKU-1005",
  "https://qrdx.dev/p/roast-06,Costa Rica Tarrazu,SKU-1006",
].join("\n");

export const SAMPLE_COLLATERAL_CSV = [
  "url,headline,subheadline,cta",
  "https://qrdx.dev/table/1,Table 1 · Scan for Menu,Order and pay from your seat,TABLE 01",
  "https://qrdx.dev/table/2,Table 2 · Scan for Menu,Order and pay from your seat,TABLE 02",
  "https://qrdx.dev/table/3,Table 3 · Scan for Menu,Order and pay from your seat,TABLE 03",
  "https://qrdx.dev/table/4,Table 4 · Scan for Menu,Order and pay from your seat,TABLE 04",
].join("\n");

export function parseVdpCsv(text: string): VdpCsvTable {
  const trimmed = text.trim();
  if (!trimmed) return { columns: [], rows: [] };
  const parsed = Papa.parse<string[]>(trimmed, {
    skipEmptyLines: "greedy",
  });
  const allRows = parsed.data.filter(
    (row) => Array.isArray(row) && row.some((cell) => cell.trim() !== ""),
  );
  if (allRows.length === 0) return { columns: [], rows: [] };

  const header = allRows[0].map((cell, i) => cell.trim() || `Column ${i + 1}`);
  const body = allRows.slice(1);
  return {
    columns: header,
    rows: body,
  };
}

export function guessColumnIndex(
  columns: string[],
  patterns: readonly string[],
  fallback = -1,
): number {
  const lower = columns.map((c) => c.toLowerCase());
  for (const pattern of patterns) {
    const idx = lower.findIndex((c) => c.includes(pattern));
    if (idx >= 0) return idx;
  }
  return fallback;
}

export function buildLabelSheetItemsFromCsv(
  table: VdpCsvTable,
  baseQrProps: Omit<QRProps, "value">,
  mapping: {
    valueCol: number;
    titleCol: number;
    skuCol: number;
  },
): LabelSheetItem[] {
  const items: LabelSheetItem[] = [];
  for (const row of table.rows) {
    const value = row[mapping.valueCol]?.trim() ?? "";
    if (!value) continue;
    items.push({
      qrProps: { ...baseQrProps, value },
      title: mapping.titleCol >= 0 ? row[mapping.titleCol]?.trim() : undefined,
      sku: mapping.skuCol >= 0 ? row[mapping.skuCol]?.trim() : undefined,
    });
  }
  return items;
}

export function buildCollateralItemsFromCsv(
  table: VdpCsvTable,
  baseQrProps: Omit<QRProps, "value">,
  baseCopy: CollateralCopy,
  mapping: {
    valueCol: number;
    headlineCol: number;
    subheadlineCol: number;
    ctaCol: number;
  },
): CollateralItem[] {
  const items: CollateralItem[] = [];
  for (const row of table.rows) {
    const value = row[mapping.valueCol]?.trim() ?? "";
    if (!value) continue;
    items.push({
      qrProps: { ...baseQrProps, value },
      copy: {
        ...baseCopy,
        headline:
          (mapping.headlineCol >= 0
            ? row[mapping.headlineCol]?.trim()
            : undefined) || baseCopy.headline,
        subheadline:
          mapping.subheadlineCol >= 0
            ? (row[mapping.subheadlineCol]?.trim() ?? baseCopy.subheadline)
            : baseCopy.subheadline,
        cta:
          mapping.ctaCol >= 0
            ? (row[mapping.ctaCol]?.trim() ?? baseCopy.cta)
            : baseCopy.cta,
      },
    });
  }
  return items;
}
