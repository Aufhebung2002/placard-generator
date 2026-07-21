import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import type { PlacardBlock, TextSlot } from "../types";
import { noCutLineSides } from "./cutLines";
import { computeLayout, defaultNames, defaultSettings } from "./layout";
import { buildBlockGuideLines, buildNameCharacterDraws, createVectorPdfBytes, resolveVectorPdfFontSource } from "./exportVectorPdf";
import { placardFontOptions } from "./fontOptions";

const fontBytes = readFileSync(new URL("../../public/fonts/msyh.ttc", import.meta.url));
const fzXiaoBiaoSongBytes = readFileSync(new URL("../../public/fonts/private/fz-xiaobiaosong.ttf", import.meta.url));
const POINTS_PER_MM = 72 / 25.4;

const fakeFont = {
  widthOfTextAtSize: (_text: string, size: number) => size * 0.8,
  heightAtSize: (size: number) => size
};

const metricFont = {
  ...fakeFont,
  verticalMetricsAtSize: (size: number) => ({
    ascent: size * 0.8,
    descent: -size * 0.2,
    lineGap: 0
  })
};

function createSlot(overrides: Partial<TextSlot> = {}): TextSlot {
  return {
    id: "slot-1",
    name: "张伟",
    x: 10,
    y: 20,
    width: 90,
    height: 45,
    rotation: 0,
    ...overrides
  };
}

describe("vector PDF export", () => {
  it("creates a PDF with one page per layout page", async () => {
    const layout = computeLayout(defaultSettings, defaultNames);
    const bytes = await createVectorPdfBytes(layout, defaultSettings, { bytes: fontBytes, postscriptName: "MicrosoftYaHei" });
    const pdf = await PDFDocument.load(bytes);

    expect(pdf.getPageCount()).toBe(layout.pages.length);
    expect(bytes.length).toBeGreaterThan(1000);
  }, 30000);

  it("embeds every selectable font from the same option list used by the UI", async () => {
    for (const fontOption of placardFontOptions) {
      const settings = { ...defaultSettings, fontFamily: fontOption.value };
      const source = resolveVectorPdfFontSource(settings);
      const layout = computeLayout(settings, defaultNames.slice(0, 1));
      const bytes = await createVectorPdfBytes(layout, settings, {
        bytes: readPublicFontBytes(source.url),
        postscriptName: source.postscriptName,
        usesBoldFace: source.usesBoldFace
      });
      const pdf = await PDFDocument.load(bytes);

      expect(source.url).toBe(fontOption.fontUrl);
      expect(pdf.getPageCount()).toBe(layout.pages.length);
      expect(bytes.length).toBeGreaterThan(1000);
    }
  }, 60000);

  it("resolves configured vector fonts to real local font files", () => {
    const xiaoBiaoSong = resolveVectorPdfFontSource({
      ...defaultSettings,
      fontFamily: "FZXiaoBiaoSong-B05S, '方正小标宋简体', STZhongsong, SimSun, serif"
    });
    const fzFangSong = resolveVectorPdfFontSource({
      ...defaultSettings,
      fontFamily: "FZFangSong-Z02S, '方正仿宋简体', FangSong, STFangsong, serif"
    });
    const fangSongGb2312 = resolveVectorPdfFontSource({
      ...defaultSettings,
      fontFamily: "FangSong_GB2312, '仿宋_GB2312', FangSong, STFangsong, serif"
    });
    const fzHei = resolveVectorPdfFontSource({
      ...defaultSettings,
      fontFamily: "FZHei-B01S, '方正黑体简体', SimHei, Microsoft YaHei, sans-serif"
    });
    const huaWenZhongSong = resolveVectorPdfFontSource({
      ...defaultSettings,
      fontFamily: "STZhongsong, '华文中宋', SimSun, serif"
    });
    const simsun = resolveVectorPdfFontSource({
      ...defaultSettings,
      fontFamily: "SimSun, STSong, serif"
    });

    expect(xiaoBiaoSong.url).toBe("/fonts/private/fz-xiaobiaosong.ttf");
    expect(fzFangSong.url).toBe("/fonts/private/fz-fangsong.ttf");
    expect(fangSongGb2312.url).toBe("/fonts/private/fangsong-gb2312.ttf");
    expect(fzHei.url).toBe("/fonts/private/fz-heiti.ttf");
    expect(huaWenZhongSong.url).toBe("/fonts/stzhongs.ttf");
    expect(simsun.url).toBe("/fonts/simsun.ttc");
  });

  it("creates a PDF with the real Fangzheng Xiaobiao Song font file", async () => {
    const settings = {
      ...defaultSettings,
      fontFamily: "FZXiaoBiaoSong-B05S, '方正小标宋简体', STZhongsong, SimSun, serif"
    };
    const layout = computeLayout(settings, defaultNames);
    const bytes = await createVectorPdfBytes(layout, settings, { bytes: fzXiaoBiaoSongBytes });
    const pdf = await PDFDocument.load(bytes);

    expect(pdf.getPageCount()).toBe(layout.pages.length);
    expect(bytes.length).toBeGreaterThan(1000);
  });

  it("builds one draw command per name character with preview-style tracking", () => {
    const draws = buildNameCharacterDraws(createSlot(), defaultSettings, fakeFont, 297);

    expect(draws.map((draw) => draw.character)).toEqual(["张", "伟"]);
    expect(draws[0].rotation).toBe(0);
    expect(draws[1].x - draws[0].x).toBeCloseTo(draws[0].fontSizePt * 2, 2);
  });

  it("centers vector text by PDF baseline when vertical font metrics are available", () => {
    const settings = { ...defaultSettings, autoFit: false };
    const slot = createSlot();
    const slotBottom = (297 - slot.y - slot.height) * POINTS_PER_MM;
    const slotCenterY = slotBottom + (slot.height * POINTS_PER_MM) / 2;
    const expectedBaselineY = slotCenterY - (settings.fontSizePt * 0.8 - settings.fontSizePt * 0.2) / 2;
    const normal = buildNameCharacterDraws(slot, settings, metricFont, 297);
    const rotated = buildNameCharacterDraws({ ...slot, rotation: 180 }, settings, metricFont, 297);

    expect(normal[0].y).toBeCloseTo(expectedBaselineY, 2);
    expect(rotated[0].y).toBeCloseTo(slotCenterY * 2 - expectedBaselineY, 2);
  });

  it("marks every character draw as inverted when the text slot is rotated", () => {
    const normal = buildNameCharacterDraws(createSlot(), defaultSettings, fakeFont, 297);
    const rotated = buildNameCharacterDraws(createSlot({ rotation: 180 }), defaultSettings, fakeFont, 297);

    expect(rotated).toHaveLength(normal.length);
    expect(rotated.every((draw) => draw.rotation === 180)).toBe(true);
    expect(rotated[0].x).not.toBeCloseTo(normal[0].x);
    expect(rotated[0].y).not.toBeCloseTo(normal[0].y);
  });

  it("uses block cut-line sides and optional fold line as explicit guide lines", () => {
    const block: PlacardBlock = {
      id: "block-1",
      itemId: "name-1",
      name: "张伟",
      x: 8,
      y: 12,
      width: 90,
      height: 90,
      cutLineSides: {
        top: true,
        right: false,
        bottom: true,
        left: true
      },
      textSlots: [],
      foldLine: { x1: 8, y1: 57, x2: 98, y2: 57 }
    };

    expect(buildBlockGuideLines(block, true)).toEqual([
      { x1: 8, y1: 12, x2: 98, y2: 12 },
      { x1: 8, y1: 102, x2: 98, y2: 102 },
      { x1: 8, y1: 12, x2: 8, y2: 102 },
      { x1: 8, y1: 57, x2: 98, y2: 57 }
    ]);
    expect(buildBlockGuideLines({ ...block, cutLineSides: noCutLineSides }, false)).toEqual([]);
  });
});

function readPublicFontBytes(fontUrl: string) {
  return readFileSync(new URL(`../../public${fontUrl}`, import.meta.url));
}
