import fontkit from "@pdf-lib/fontkit";
import { degrees, PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { LayoutResult, PlacardBlock, PlacardSettings, TextSlot } from "../types";
import { buildDatedFileName } from "./downloadFileName";
import { findPlacardFontOption } from "./fontOptions";
import { getFittedNameFontSizePt, getNameTrackWidthEm, splitNameCharacters } from "./nameTypography";

const POINTS_PER_MM = 72 / 25.4;
const SLOT_HORIZONTAL_PADDING_RATIO = 0.07;
const GUIDE_LINE_THICKNESS_PT = 0.35;
const GUIDE_LINE_DASH_PT = [1.4, 1.2] as const;
const PDF_BLACK = rgb(0, 0, 0);

interface NameFontVerticalMetrics {
  ascent: number;
  descent: number;
  lineGap: number;
}

interface NameTextMeasurer {
  widthOfTextAtSize(text: string, size: number): number;
  heightAtSize(size: number, options?: { descender?: boolean }): number;
  verticalMetricsAtSize?: (size: number) => NameFontVerticalMetrics;
}

interface BundledVectorFontSource {
  url: string;
  label: string;
  postscriptName?: string;
  usesBoldFace?: boolean;
}

interface RawFontVerticalMetrics {
  ascent: number;
  descent: number;
  lineGap: number;
  unitsPerEm: number;
}

export interface VectorPdfFontSource {
  bytes: ArrayBuffer | Uint8Array;
  label?: string;
  postscriptName?: string;
  usesBoldFace?: boolean;
  metrics?: RawFontVerticalMetrics;
}

type VectorPdfFontInput = ArrayBuffer | Uint8Array | VectorPdfFontSource;
type PdfLibFontkit = Parameters<PDFDocument["registerFontkit"]>[0];
type FontkitWithCreate = { create: (fontBytes: Uint8Array, postscriptName?: string) => unknown };
type FontkitMetricFont = {
  ascent?: number;
  descent?: number;
  lineGap?: number;
  unitsPerEm?: number;
};

const VECTOR_FONT_SOURCES = {
  yahei: {
    url: "/fonts/msyh.ttc",
    label: "微软雅黑",
    postscriptName: "MicrosoftYaHei"
  },
  yaheiBold: {
    url: "/fonts/msyhbd.ttc",
    label: "微软雅黑 Bold",
    postscriptName: "MicrosoftYaHei-Bold",
    usesBoldFace: true
  },
  simhei: {
    url: "/fonts/simhei.ttf",
    label: "黑体"
  },
  simsun: {
    url: "/fonts/simsun.ttc",
    label: "宋体",
    postscriptName: "SimSun"
  },
  simfang: {
    url: "/fonts/simfang.ttf",
    label: "仿宋"
  },
  simkai: {
    url: "/fonts/simkai.ttf",
    label: "楷体"
  },
  fzXiaoBiaoSong: {
    url: "/fonts/private/fz-xiaobiaosong.ttf",
    label: "方正小标宋简体"
  },
  fzFangSong: {
    url: "/fonts/private/fz-fangsong.ttf",
    label: "方正仿宋简体"
  },
  fangSongGb2312: {
    url: "/fonts/private/fangsong-gb2312.ttf",
    label: "仿宋_GB2312"
  },
  fzHei: {
    url: "/fonts/private/fz-heiti.ttf",
    label: "方正黑体简体"
  },
  stzhongs: {
    url: "/fonts/stzhongs.ttf",
    label: "华文中宋"
  },
  notoFallback: {
    url: "/fonts/NotoSansSC-VF.ttf",
    label: "Noto Sans SC"
  }
} satisfies Record<string, BundledVectorFontSource>;

export interface NameCharacterDraw {
  character: string;
  x: number;
  y: number;
  fontSizePt: number;
  rotation: 0 | 180;
}

export interface PdfGuideLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface VectorPdfBlobResult {
  blob: Blob;
  fileName: string;
}

export async function exportVectorPdf(layout: LayoutResult, settings: PlacardSettings) {
  const { blob, fileName } = await createVectorPdfBlob(layout, settings);
  const url = URL.createObjectURL(blob);
  triggerPdfDownload(url, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function createVectorPdfBlob(
  layout: LayoutResult,
  settings: PlacardSettings
): Promise<VectorPdfBlobResult> {
  const fontSource = await loadBundledFontSource(settings);
  const bytes = await createVectorPdfBytes(layout, settings, fontSource);
  const arrayBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(arrayBuffer).set(bytes);

  return {
    blob: new Blob([arrayBuffer], { type: "application/pdf" }),
    fileName: buildDatedFileName("pdf")
  };
}

export async function createVectorPdfBytes(
  layout: LayoutResult,
  settings: PlacardSettings,
  fontInput: VectorPdfFontInput
) {
  const fontSource = normalizeFontInput(fontInput);
  const rawFontMetrics = fontSource.metrics ?? readFontVerticalMetrics(fontSource.bytes, fontSource.postscriptName);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(createScopedFontkit(fontSource.postscriptName));
  const font = await pdf.embedFont(asUint8Array(fontSource.bytes), { subset: false });
  const textMeasurer = createPdfNameTextMeasurer(font, rawFontMetrics);
  const useSyntheticBold = settings.fontBold && !fontSource.usesBoldFace;

  for (const layoutPage of layout.pages) {
    const page = pdf.addPage([mmToPt(layoutPage.width), mmToPt(layoutPage.height)]);

    for (const block of layoutPage.blocks) {
      drawBlockGuideLines(page, layoutPage.height, block, settings.showFoldLine);
      for (const slot of block.textSlots) {
        drawNameSlot(page, layoutPage.height, slot, settings, font, textMeasurer, useSyntheticBold);
      }
    }
  }

  return pdf.save();
}

export function resolveVectorPdfFontSource(settings: PlacardSettings): BundledVectorFontSource {
  const configuredFont = findPlacardFontOption(settings.fontFamily);
  if (configuredFont) {
    return {
      url: configuredFont.fontUrl,
      label: configuredFont.label,
      postscriptName: configuredFont.postscriptName,
      usesBoldFace: configuredFont.usesBoldFace
    };
  }

  for (const family of getFontFamilies(settings.fontFamily)) {
    const source = resolveVectorPdfFontSourceForFamily(family, settings.fontBold);
    if (source) {
      return source;
    }
  }

  return VECTOR_FONT_SOURCES.notoFallback;
}

function resolveVectorPdfFontSourceForFamily(family: string, fontBold: boolean): BundledVectorFontSource | undefined {
  if (!family || isGenericFontFamily(family)) {
    return undefined;
  }
  if (matchesYahei(family)) {
    return fontBold ? VECTOR_FONT_SOURCES.yaheiBold : VECTOR_FONT_SOURCES.yahei;
  }
  if (matchesXiaoBiaoSong(family)) {
    return VECTOR_FONT_SOURCES.fzXiaoBiaoSong;
  }
  if (matchesZhongsong(family)) {
    return VECTOR_FONT_SOURCES.stzhongs;
  }
  if (matchesFzHei(family)) {
    return VECTOR_FONT_SOURCES.fzHei;
  }
  if (matchesHei(family)) {
    return VECTOR_FONT_SOURCES.simhei;
  }
  if (matchesKai(family)) {
    return VECTOR_FONT_SOURCES.simkai;
  }
  if (matchesFzFangSong(family)) {
    return VECTOR_FONT_SOURCES.fzFangSong;
  }
  if (matchesFangSongGb2312(family)) {
    return VECTOR_FONT_SOURCES.fangSongGb2312;
  }
  if (matchesFangSong(family)) {
    return VECTOR_FONT_SOURCES.simfang;
  }
  if (matchesSong(family)) {
    return VECTOR_FONT_SOURCES.simsun;
  }

  return undefined;
}

export function buildNameCharacterDraws(
  slot: TextSlot,
  settings: PlacardSettings,
  font: NameTextMeasurer,
  pageHeightMm: number
): NameCharacterDraw[] {
  const characters = splitNameCharacters(slot.name);

  if (characters.length === 0) {
    return [];
  }

  const fontSizePt = getFittedNameFontSizePt(slot.name, settings, slot.width, slot.height);
  const slotX = mmToPt(slot.x);
  const slotTop = mmToPt(pageHeightMm - slot.y);
  const slotWidth = mmToPt(slot.width);
  const slotHeight = mmToPt(slot.height);
  const slotBottom = slotTop - slotHeight;
  const contentPadding = slotWidth * SLOT_HORIZONTAL_PADDING_RATIO;
  const contentX = slotX + contentPadding;
  const contentWidth = Math.max(0, slotWidth - contentPadding * 2);
  const rawTrackWidth = getNameTrackWidthEm(slot.name, settings) * fontSizePt;
  const trackWidth = Math.min(rawTrackWidth, contentWidth || rawTrackWidth);
  const trackStartX = getAlignedTrackStart(contentX, contentWidth || trackWidth, trackWidth, settings.textAlign);
  const gap =
    characters.length > 1
      ? Math.max(0, (trackWidth - characters.length * fontSizePt) / (characters.length - 1))
      : 0;
  const baselineY = getCenteredBaselineY(font, fontSizePt, slotBottom, slotHeight);
  const centerX = slotX + slotWidth / 2;
  const centerY = slotBottom + slotHeight / 2;

  return characters.map((character, index) => {
    const characterWidth = font.widthOfTextAtSize(character, fontSizePt);
    const cellX = trackStartX + index * (fontSizePt + gap);
    const visualX = cellX + (fontSizePt - characterWidth) / 2;
    const visualY = baselineY;

    if (slot.rotation === 180) {
      const rotatedLowerX = centerX * 2 - (visualX + characterWidth);
      return {
        character,
        x: rotatedLowerX + characterWidth,
        y: centerY * 2 - visualY,
        fontSizePt,
        rotation: 180
      };
    }

    return {
      character,
      x: visualX,
      y: visualY,
      fontSizePt,
      rotation: 0
    };
  });
}

export function buildBlockGuideLines(block: PlacardBlock, showFoldLine: boolean): PdfGuideLine[] {
  const lines: PdfGuideLine[] = [];
  const { x, y, width, height } = block;

  if (block.cutLineSides.top) {
    lines.push({ x1: x, y1: y, x2: x + width, y2: y });
  }
  if (block.cutLineSides.right) {
    lines.push({ x1: x + width, y1: y, x2: x + width, y2: y + height });
  }
  if (block.cutLineSides.bottom) {
    lines.push({ x1: x, y1: y + height, x2: x + width, y2: y + height });
  }
  if (block.cutLineSides.left) {
    lines.push({ x1: x, y1: y, x2: x, y2: y + height });
  }
  if (showFoldLine && block.foldLine) {
    lines.push(block.foldLine);
  }

  return lines;
}

export function triggerPdfDownload(url: string, fileName: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => anchor.remove(), 1000);
}

function drawNameSlot(
  page: PDFPage,
  pageHeightMm: number,
  slot: TextSlot,
  settings: PlacardSettings,
  font: PDFFont,
  textMeasurer: NameTextMeasurer,
  useSyntheticBold: boolean
) {
  const syntheticBoldOffsets = useSyntheticBold ? [0, 0.16] : [0];

  for (const draw of buildNameCharacterDraws(slot, settings, textMeasurer, pageHeightMm)) {
    for (const offset of syntheticBoldOffsets) {
      page.drawText(draw.character, {
        x: draw.x + (draw.rotation === 180 ? -offset : offset),
        y: draw.y,
        size: draw.fontSizePt,
        font,
        color: PDF_BLACK,
        rotate: degrees(draw.rotation)
      });
    }
  }
}

function createPdfNameTextMeasurer(font: PDFFont, metrics?: RawFontVerticalMetrics): NameTextMeasurer {
  return {
    widthOfTextAtSize: (text, size) => font.widthOfTextAtSize(text, size),
    heightAtSize: (size, options) => font.heightAtSize(size, options),
    verticalMetricsAtSize: metrics
      ? (size) => ({
          ascent: (metrics.ascent / metrics.unitsPerEm) * size,
          descent: (metrics.descent / metrics.unitsPerEm) * size,
          lineGap: (metrics.lineGap / metrics.unitsPerEm) * size
        })
      : undefined
  };
}

function getCenteredBaselineY(
  font: NameTextMeasurer,
  fontSizePt: number,
  slotBottom: number,
  slotHeight: number
) {
  const metrics = font.verticalMetricsAtSize?.(fontSizePt);
  const slotCenterY = slotBottom + slotHeight / 2;

  if (metrics) {
    return slotCenterY - (metrics.ascent + metrics.descent) / 2;
  }

  const textHeight = Math.min(font.heightAtSize(fontSizePt, { descender: false }), slotHeight);
  return slotBottom + (slotHeight - textHeight) / 2;
}

function drawBlockGuideLines(page: PDFPage, pageHeightMm: number, block: PlacardBlock, showFoldLine: boolean) {
  for (const line of buildBlockGuideLines(block, showFoldLine)) {
    page.drawLine({
      start: toPdfPoint(line.x1, line.y1, pageHeightMm),
      end: toPdfPoint(line.x2, line.y2, pageHeightMm),
      thickness: GUIDE_LINE_THICKNESS_PT,
      color: PDF_BLACK,
      dashArray: [...GUIDE_LINE_DASH_PT]
    });
  }
}

function getAlignedTrackStart(x: number, width: number, trackWidth: number, align: PlacardSettings["textAlign"]) {
  if (align === "left") {
    return x;
  }
  if (align === "right") {
    return x + width - trackWidth;
  }
  return x + (width - trackWidth) / 2;
}

function toPdfPoint(xMm: number, yMm: number, pageHeightMm: number) {
  return {
    x: mmToPt(xMm),
    y: mmToPt(pageHeightMm - yMm)
  };
}

function mmToPt(value: number) {
  return value * POINTS_PER_MM;
}

async function loadBundledFontSource(settings: PlacardSettings): Promise<VectorPdfFontSource> {
  const source = resolveVectorPdfFontSource(settings);
  const response = await fetch(source.url);

  if (!response.ok) {
    throw new Error(`矢量 PDF 字体加载失败，请确认 ${source.url} 存在。`);
  }

  return {
    bytes: await response.arrayBuffer(),
    label: source.label,
    postscriptName: source.postscriptName,
    usesBoldFace: source.usesBoldFace
  };
}

function readFontVerticalMetrics(
  bytes: ArrayBuffer | Uint8Array,
  postscriptName?: string
): RawFontVerticalMetrics | undefined {
  try {
    const parsedFont = (fontkit as unknown as FontkitWithCreate).create(asUint8Array(bytes), postscriptName) as FontkitMetricFont;
    const ascent = parsedFont.ascent;
    const descent = parsedFont.descent;
    const lineGap = parsedFont.lineGap ?? 0;
    const unitsPerEm = parsedFont.unitsPerEm;

    if (
      typeof ascent === "number" &&
      typeof descent === "number" &&
      typeof lineGap === "number" &&
      typeof unitsPerEm === "number" &&
      Number.isFinite(ascent) &&
      Number.isFinite(descent) &&
      Number.isFinite(lineGap) &&
      Number.isFinite(unitsPerEm) &&
      unitsPerEm > 0
    ) {
      return { ascent, descent, lineGap, unitsPerEm };
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function normalizeFontInput(fontInput: VectorPdfFontInput): VectorPdfFontSource {
  if (fontInput instanceof Uint8Array || fontInput instanceof ArrayBuffer) {
    return { bytes: fontInput };
  }

  return fontInput;
}

function createScopedFontkit(postscriptName?: string): PdfLibFontkit {
  if (!postscriptName) {
    return fontkit as unknown as PdfLibFontkit;
  }

  const baseFontkit = fontkit as unknown as FontkitWithCreate;
  return {
    create: (fontBytes: Uint8Array) => baseFontkit.create(fontBytes, postscriptName)
  } as unknown as PdfLibFontkit;
}

function asUint8Array(bytes: ArrayBuffer | Uint8Array) {
  return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
}

function getFontFamilies(fontFamily: string) {
  return fontFamily
    .split(",")
    .map((family) => stripFontQuotes(family).toLowerCase())
    .filter(Boolean);
}

function stripFontQuotes(value: string) {
  return value.trim().replace(/^["']|["']$/g, "");
}

function isGenericFontFamily(value: string) {
  return ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui"].includes(value);
}

function matchesYahei(value: string) {
  return value.includes("microsoft yahei") || value.includes("yahei") || value.includes("微软雅黑");
}

function matchesXiaoBiaoSong(value: string) {
  return value.includes("小标宋") || value.includes("xiaobiaosong");
}

function matchesZhongsong(value: string) {
  return value.includes("stzhongsong") || value.includes("stzhongs") || value.includes("华文中宋");
}

function matchesFzHei(value: string) {
  return value.includes("fzhei") || value.includes("fzhei-b01s") || value.includes("方正黑体");
}

function matchesHei(value: string) {
  return value.includes("simhei") || value.includes("黑体");
}

function matchesKai(value: string) {
  return value.includes("kaiti") || value.includes("stkaiti") || value.includes("楷体");
}

function matchesFzFangSong(value: string) {
  return value.includes("fzfangsong") || value.includes("fzfangsong-z02s") || value.includes("方正仿宋");
}

function matchesFangSongGb2312(value: string) {
  return value.includes("fangsong_gb2312") || value.includes("仿宋_gb2312") || value.includes("仿宋gb2312") || value.includes("仿宋gb2313");
}

function matchesFangSong(value: string) {
  return value.includes("fangsong") || value.includes("仿宋");
}

function matchesSong(value: string) {
  return value.includes("simsun") || value.includes("stsong") || value.includes("宋");
}