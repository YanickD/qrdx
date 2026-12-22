import { describe, expect, it } from "vitest";
import {
  computeCollateralLayout,
  computeLabelSheetLayout,
  getCollateralPDFBuffer,
  getLabelSheetPDFBuffer,
  LABEL_SHEET_PRESETS,
  PRINT_COLLATERAL_TEMPLATES,
  validatePrintPreflight,
} from "../src/index";

function decodePdf(buffer: ArrayBuffer): string {
  return new TextDecoder("latin1").decode(buffer);
}

describe("print collateral templates", () => {
  it("exposes all 5 required starter templates with valid physical dimensions", () => {
    const ids = PRINT_COLLATERAL_TEMPLATES.map((t) => t.id);
    expect(ids).toEqual([
      "table-tent",
      "counter-sign",
      "window-sticker",
      "business-card",
      "hang-tag",
    ]);

    for (const template of PRINT_COLLATERAL_TEMPLATES) {
      expect(template.sizes.length).toBeGreaterThanOrEqual(2);
      for (const size of template.sizes) {
        const layout = computeCollateralLayout({
          templateId: template.id,
          sizeId: size.id,
          bleed: 3,
          cropMarks: true,
        });
        expect(layout.trimWidth).toBe(size.widthMm);
        expect(layout.trimHeight).toBe(size.heightMm);
        expect(layout.pageWidth).toBeGreaterThan(layout.trimWidth);
        expect(layout.pageHeight).toBeGreaterThan(layout.trimHeight);
        expect(layout.qrWidthMm).toBeGreaterThan(15);
        expect(layout.qrBoxes.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("places fold guide and two opposing faces on the bi-fold table tent", () => {
    const layout = computeCollateralLayout({
      templateId: "table-tent",
      sizeId: "tent-a6",
      bleed: 3,
      cropMarks: true,
    });
    expect(layout.foldLines).toHaveLength(1);
    expect(layout.qrBoxes).toHaveLength(2);
    expect(layout.qrBoxes[0]?.rotated).toBe(false);
    expect(layout.qrBoxes[1]?.rotated).toBe(true);
    // Fold line bisects the trimmed height
    expect(layout.foldLines[0]?.y1).toBeCloseTo(
      layout.trimY + layout.trimHeight / 2,
      3
    );
  });

  it("adds die-cut rounded rect on window sticker and punch hole on hang tag", () => {
    const sticker = computeCollateralLayout({ templateId: "window-sticker" });
    expect(sticker.cutRect).toBeDefined();
    expect(sticker.cutRect?.radius).toBeGreaterThan(0);

    const tag = computeCollateralLayout({ templateId: "hang-tag" });
    expect(tag.punchHole).toBeDefined();
    expect(tag.punchHole?.r).toBeGreaterThan(0);
  });

  it("generates a valid multi-page CMYK PDF for variable-data collateral", async () => {
    const buffer = await getCollateralPDFBuffer({
      templateId: "table-tent",
      sizeId: "tent-a6",
      bleed: 3,
      cropMarks: true,
      showGuides: true,
      colorMode: "cmyk",
      accentColor: "#0f766e",
      items: [
        {
          qrProps: { value: "https://qrdx.dev/table/1", level: "M" },
          copy: {
            brand: "CAFE",
            headline: "Table 1",
            subheadline: "Scan for menu",
            cta: "ORDER NOW",
            footer: "qrdx.dev",
          },
        },
        {
          qrProps: { value: "https://qrdx.dev/table/2", level: "M" },
          copy: {
            brand: "CAFE",
            headline: "Table 2",
            subheadline: "Scan for menu",
            cta: "ORDER NOW",
            footer: "qrdx.dev",
          },
        },
      ],
    });

    expect(buffer.byteLength).toBeGreaterThan(1500);
    const pdfText = decodePdf(buffer);
    expect(pdfText.startsWith("%PDF-")).toBe(true);
    // 2 pages in the generated PDF
    expect(pdfText).toContain("/Count 2");
  });
});

describe("multi-up label sheet exporter", () => {
  it("computes exact slot counts and geometry for all Avery and A4 presets", () => {
    const expectedCounts: Record<string, number> = {
      "avery-5160": 30,
      "avery-5163": 10,
      "avery-22806": 12,
      "a4-24": 24,
      "a4-12": 12,
    };

    for (const preset of LABEL_SHEET_PRESETS) {
      const layout = computeLabelSheetLayout(preset.id, { showCaptions: true });
      expect(layout.slotsPerPage).toBe(expectedCounts[preset.id]);
      expect(layout.slots).toHaveLength(expectedCounts[preset.id]);
      expect(layout.qrWidthMm).toBeGreaterThan(12);

      // Every slot stays within the physical page bounds
      for (const slot of layout.slots) {
        expect(slot.x).toBeGreaterThanOrEqual(0);
        expect(slot.y).toBeGreaterThanOrEqual(0);
        expect(slot.x + slot.width).toBeLessThanOrEqual(layout.pageWidth + 0.5);
        expect(slot.y + slot.height).toBeLessThanOrEqual(
          layout.pageHeight + 0.5
        );
      }
    }
  });

  it("flows variable CSV items across multiple pages on Avery 5160 in CMYK", async () => {
    const items = Array.from({ length: 35 }, (_, i) => ({
      qrProps: { value: `https://qrdx.dev/item/${i + 1}`, level: "M" as const },
      title: `Product ${i + 1}`,
      sku: `SKU-${String(i + 1).padStart(4, "0")}`,
    }));

    const buffer = await getLabelSheetPDFBuffer({
      presetId: "avery-5160",
      items,
      showCaptions: true,
      showCutGrid: true,
      colorMode: "cmyk",
    });

    expect(buffer.byteLength).toBeGreaterThan(3000);
    const pdfText = decodePdf(buffer);
    expect(pdfText.startsWith("%PDF-")).toBe(true);
    // 35 items on a 30-up sheet = 2 pages
    expect(pdfText).toContain("/Count 2");
  });
});

describe("validatePrintPreflight", () => {
  it("passes for a high-contrast code sized adequately for scan distance", async () => {
    const result = await validatePrintPreflight({
      qrProps: {
        value: "https://qrdx.dev",
        level: "M",
        fgColor: "#000000",
        bgColor: "#ffffff",
      },
      qrWidthMm: 60,
      expectedScanDistanceMm: 450,
      scoreFn: async () => ({
        score: 96,
        grade: "great",
        checks: [{ id: "contrast", passed: true, message: "High contrast" }],
      }),
    });

    expect(result.status).toBe("pass");
    expect(result.issues).toHaveLength(0);
    expect(result.moduleSizeMm).toBeGreaterThan(0.4);
    expect(result.scanScore).not.toBeNull();
    expect(result.scanScore?.score).toBeGreaterThanOrEqual(80);
  });

  it("fails when modules fall below the 0.4 mm print floor", async () => {
    const result = await validatePrintPreflight({
      qrProps: {
        value:
          "https://qrdx.dev/very/long/url/with/many/query/parameters?a=1&b=2&c=3&d=4&e=5&f=6&g=7&h=8",
        level: "H",
        fgColor: "#000000",
        bgColor: "#ffffff",
      },
      qrWidthMm: 10,
      expectedScanDistanceMm: 300,
    });

    expect(result.status).toBe("fail");
    expect(result.issues.some((i) => i.code === "module-too-small")).toBe(true);
  });

  it("warns when printed size is smaller than recommended for scan distance", async () => {
    const result = await validatePrintPreflight({
      qrProps: {
        value: "https://qrdx.dev",
        level: "M",
        fgColor: "#000000",
        bgColor: "#ffffff",
      },
      qrWidthMm: 20,
      expectedScanDistanceMm: 2000,
    });

    expect(result.status).toBe("warn");
    expect(result.issues.some((i) => i.code === "below-scan-distance")).toBe(
      true
    );
  });

  it("flags low-contrast designs via getScanScore", async () => {
    const result = await validatePrintPreflight({
      qrProps: {
        value: "https://qrdx.dev",
        level: "M",
        fgColor: "#e5e5e5",
        bgColor: "#ffffff",
      },
      qrWidthMm: 60,
      expectedScanDistanceMm: 300,
    });

    expect(result.status).toBe("fail");
    expect(result.issues.some((i) => i.code === "scan-score-low")).toBe(true);
  });
});
