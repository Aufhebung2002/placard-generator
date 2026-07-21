import { describe, expect, it } from "vitest";
import { applyRedPaperPrintEnhancement, normalizeRedPaperPrintPixel } from "./exportPdf";

describe("red paper PDF print enhancement", () => {
  it("converts transparent and near-white pixels to pure white", () => {
    expect(normalizeRedPaperPrintPixel(20, 20, 20, 0)).toEqual([255, 255, 255, 255]);
    expect(normalizeRedPaperPrintPixel(250, 250, 250, 255)).toEqual([255, 255, 255, 255]);
  });

  it("converts dark text, gray antialiasing, and colored cut lines to pure black", () => {
    expect(normalizeRedPaperPrintPixel(0, 0, 0, 255)).toEqual([0, 0, 0, 255]);
    expect(normalizeRedPaperPrintPixel(180, 180, 180, 255)).toEqual([0, 0, 0, 255]);
    expect(normalizeRedPaperPrintPixel(227, 155, 65, 255)).toEqual([0, 0, 0, 255]);
  });

  it("normalizes image data in place for monochrome red-paper printing", () => {
    const data = new Uint8ClampedArray([
      255, 255, 255, 255,
      40, 40, 40, 255,
      230, 230, 230, 255,
      0, 0, 0, 40
    ]);

    applyRedPaperPrintEnhancement(data);

    expect(Array.from(data)).toEqual([
      255, 255, 255, 255,
      0, 0, 0, 255,
      0, 0, 0, 255,
      255, 255, 255, 255
    ]);
  });
});