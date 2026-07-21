import { describe, expect, it } from "vitest";
import { computeLayout, defaultSettings } from "./layout";
import { noCutLineSides } from "./cutLines";
import type { NameItem, PlacardSettings } from "../types";

const names: NameItem[] = Array.from({ length: 12 }, (_, index) => ({
  id: `name-${index}`,
  name: `Person ${index + 1}`
}));

describe("computeLayout", () => {
  it("keeps every block inside the A4 page", () => {
    const layout = computeLayout(defaultSettings, names);

    for (const page of layout.pages) {
      for (const block of page.blocks) {
        expect(block.x).toBeGreaterThanOrEqual(defaultSettings.marginMm);
        expect(block.y).toBeGreaterThanOrEqual(defaultSettings.marginMm);
        expect(block.x + block.width).toBeLessThanOrEqual(page.width - defaultSettings.marginMm + 0.01);
        expect(block.y + block.height).toBeLessThanOrEqual(page.height - defaultSettings.marginMm + 0.01);
      }
    }
  });

  it("prints a paired folded name twice and rotates one side", () => {
    const layout = computeLayout(defaultSettings, names.slice(0, 1));
    const block = layout.pages[0].blocks[0];

    expect(block.textSlots).toHaveLength(2);
    expect(block.textSlots.map((slot) => slot.rotation)).toEqual([180, 0]);
    expect(block.textSlots.map((slot) => slot.name)).toEqual([names[0].name, names[0].name]);
    expect(block.foldLine).toBeDefined();
  });

  it("keeps both folded faces on the same A4 in paired mode", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      pageOrientation: "auto",
      placardFlow: "auto",
      duplexMode: "fold-inverted",
      foldLayoutMode: "paired",
      placardWidthMm: 200,
      placardHeightMm: 99,
      marginMm: 0,
      gapMm: 0
    };
    const layout = computeLayout(settings, names.slice(0, 3));
    const firstBlock = layout.pages[0].blocks[0];

    expect(layout.orientation).toBe("portrait");
    expect(layout.columns).toBe(1);
    expect(layout.rows).toBe(1);
    expect(layout.perPage).toBe(1);
    expect(layout.pages).toHaveLength(3);
    expect(firstBlock.height).toBe(198);
    expect(firstBlock.textSlots.map((slot) => slot.height)).toEqual([99, 99]);
    expect(firstBlock.foldLine?.y1).toBeCloseTo(99);
  });

  it("densely lays out folded faces and allows a pair to split across A4 pages", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      pageOrientation: "auto",
      placardFlow: "auto",
      duplexMode: "fold-inverted",
      foldLayoutMode: "dense",
      placardWidthMm: 200,
      placardHeightMm: 99,
      marginMm: 0,
      gapMm: 0
    };
    const layout = computeLayout(settings, names.slice(0, 3));
    const firstPage = layout.pages[0];

    expect(layout.orientation).toBe("portrait");
    expect(layout.columns).toBe(1);
    expect(layout.rows).toBe(3);
    expect(layout.perPage).toBe(3);
    expect(layout.pages).toHaveLength(2);
    expect(firstPage.blocks).toHaveLength(3);
    expect(firstPage.blocks.map((block) => block.y)).toEqual([0, 99, 198]);
    expect(firstPage.blocks.map((block) => block.height)).toEqual([99, 99, 99]);
    expect(firstPage.blocks.flatMap((block) => block.textSlots.map((slot) => slot.rotation))).toEqual([180, 0, 180]);
    expect(layout.warnings.length).toBeGreaterThan(0);
  });

  it("duplicates each name as two independent blocks in same-direction mode", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      duplexMode: "same-direction"
    };
    const layout = computeLayout(settings, names.slice(0, 2));
    const renderedNames = layout.pages.flatMap((page) => page.blocks.map((block) => block.name));

    expect(renderedNames).toEqual([names[0].name, names[0].name, names[1].name, names[1].name]);
    expect(layout.pages[0].blocks[0].textSlots).toHaveLength(1);
    expect(layout.totalPlacards).toBe(4);
  });

  it("starts at the top-left paper edge when margin and gap are zero", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      pageOrientation: "landscape",
      placardFlow: "horizontal",
      duplexMode: "same-direction",
      placardWidthMm: 120,
      placardHeightMm: 55,
      marginMm: 0,
      gapMm: 0
    };
    const layout = computeLayout(settings, names.slice(0, 2));
    const firstPage = layout.pages[0];

    expect(firstPage.blocks[0]).toMatchObject({ x: 0, y: 0 });
    expect(firstPage.blocks[1]).toMatchObject({ x: 120, y: 0 });
    expect(firstPage.blocks[2]).toMatchObject({ x: 0, y: 55 });
  });

  it("returns a warning instead of overflowing when the placard is too large", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      placardWidthMm: 300,
      placardHeightMm: 300
    };
    const layout = computeLayout(settings, names.slice(0, 1));

    expect(layout.pages[0].blocks).toHaveLength(0);
    expect(layout.warnings.length).toBeGreaterThan(0);
  });

  it("applies global cut line sides to each block", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      cutLineSides: {
        top: true,
        right: false,
        bottom: true,
        left: false
      }
    };
    const layout = computeLayout(settings, names.slice(0, 1));

    expect(layout.pages[0].blocks[0].cutLineSides).toEqual(settings.cutLineSides);
  });

  it("allows one rendered block to override the global cut line sides", () => {
    const overrides = {
      "name-0-0": noCutLineSides
    };
    const layout = computeLayout(defaultSettings, names.slice(0, 2), overrides);

    expect(layout.pages[0].blocks[0].cutLineSides).toEqual(noCutLineSides);
    expect(layout.pages[0].blocks[1].cutLineSides).toEqual(defaultSettings.cutLineSides);
  });
});