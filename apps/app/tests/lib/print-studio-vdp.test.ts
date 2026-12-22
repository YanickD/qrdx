import { describe, expect, it } from "vitest";
import {
  buildCollateralItemsFromCsv,
  buildLabelSheetItemsFromCsv,
  guessColumnIndex,
  parseVdpCsv,
  SAMPLE_COLLATERAL_CSV,
  SAMPLE_LABEL_CSV,
} from "@/components/sections/tools/print-studio-vdp";

describe("print-studio VDP CSV helpers", () => {
  it("parses the sample label CSV and builds label sheet items", () => {
    const table = parseVdpCsv(SAMPLE_LABEL_CSV);
    expect(table.columns).toEqual(["url", "title", "sku"]);
    expect(table.rows).toHaveLength(6);

    const valueCol = guessColumnIndex(table.columns, ["url", "value"], 0);
    const titleCol = guessColumnIndex(table.columns, ["title", "name"], -1);
    const skuCol = guessColumnIndex(table.columns, ["sku", "code"], -1);

    expect(valueCol).toBe(0);
    expect(titleCol).toBe(1);
    expect(skuCol).toBe(2);

    const items = buildLabelSheetItemsFromCsv(
      table,
      { level: "M", fgColor: "#111111", bgColor: "#ffffff" },
      { valueCol, titleCol, skuCol },
    );
    expect(items).toHaveLength(6);
    expect(items[0]).toMatchObject({
      qrProps: { value: "https://qrdx.dev/p/roast-01", level: "M" },
      title: "Ethiopia Yirgacheffe",
      sku: "SKU-1001",
    });
  });

  it("parses the sample collateral CSV and merges variable copy fields", () => {
    const table = parseVdpCsv(SAMPLE_COLLATERAL_CSV);
    expect(table.columns).toEqual(["url", "headline", "subheadline", "cta"]);
    expect(table.rows).toHaveLength(4);

    const items = buildCollateralItemsFromCsv(
      table,
      { level: "Q" },
      {
        brand: "ROASTERY",
        headline: "Default",
        subheadline: "Default sub",
        cta: "SCAN",
        footer: "qrdx.dev",
      },
      { valueCol: 0, headlineCol: 1, subheadlineCol: 2, ctaCol: 3 },
    );
    expect(items).toHaveLength(4);
    expect(items[1].copy).toEqual({
      brand: "ROASTERY",
      headline: "Table 2 · Scan for Menu",
      subheadline: "Order and pay from your seat",
      cta: "TABLE 02",
      footer: "qrdx.dev",
    });
  });

  it("skips empty rows safely", () => {
    const table = parseVdpCsv("url,title\n,Missing URL\nhttps://qrdx.dev,OK\n");
    const items = buildLabelSheetItemsFromCsv(
      table,
      { level: "M" },
      { valueCol: 0, titleCol: 1, skuCol: -1 },
    );
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("OK");
  });
});
