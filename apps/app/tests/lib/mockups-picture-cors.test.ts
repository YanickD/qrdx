import { describe, expect, it } from "vitest";
import { needsCors } from "@/lib/mockups/render";

// "See it on…" reads the code picture's pixels back from a canvas. A picture
// from the assets host taints the canvas unless it was asked for with CORS,
// and the view then says it couldn't place the code.
describe("needsCors", () => {
  const page = "https://qrdx.dev";

  it("asks for CORS for a picture on another origin", () => {
    expect(
      needsCors("https://assets.qrdx.dev/ready-art/x/display.webp", page),
    ).toBe(true);
    expect(needsCors("//assets.qrdx.dev/a.png", page)).toBe(true);
    expect(needsCors("http://qrdx.dev/a.png", page)).toBe(true);
  });

  it("leaves same-origin, data: and blob: pictures alone", () => {
    expect(needsCors("/images/mockups/photo/table-tent.webp", page)).toBe(
      false,
    );
    expect(needsCors("https://qrdx.dev/images/a.webp", page)).toBe(false);
    expect(needsCors("data:image/png;base64,AAAA", page)).toBe(false);
    expect(needsCors("blob:https://qrdx.dev/1234", page)).toBe(false);
  });
});
