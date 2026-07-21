import type { PlacardSettings } from "../types";

const PT_TO_MM = 0.38;
const TWIPS_PER_PT = 20;
const DEFAULT_SPACING_SCALE = 1;
const FITTED_WIDTH_RATIO = 0.84;
const FITTED_HEIGHT_RATIO = 0.72;
const MIN_FONT_SIZE_PT = 8;

export function splitNameCharacters(name: string): string[] {
  return Array.from(name.trim()).filter(Boolean);
}

export function resolveNameSlotCount(name: string, settings: PlacardSettings): number {
  const characterCount = Math.max(1, splitNameCharacters(name).length);

  if (settings.nameSlotCount === "auto") {
    if (characterCount <= 3) {
      return 3;
    }
    if (characterCount <= 4) {
      return 4;
    }
    return characterCount;
  }

  return Math.max(settings.nameSlotCount, characterCount);
}

export function getNameTrackWidthEm(name: string, settings: PlacardSettings): number {
  const characterCount = Math.max(1, splitNameCharacters(name).length);

  if (characterCount <= 1) {
    return 1;
  }

  return characterCount + getNameExtraSpacingEm(name, settings) * (characterCount - 1);
}

export function getFittedNameFontSizePt(
  name: string,
  settings: PlacardSettings,
  slotWidthMm: number,
  slotHeightMm = Number.POSITIVE_INFINITY
): number {
  const requestedFontSizePt = Math.max(MIN_FONT_SIZE_PT, settings.fontSizePt);

  if (!settings.autoFit) {
    return requestedFontSizePt;
  }

  const trackWidthEm = getNameTrackWidthEm(name, settings);
  const widthFitPt = (slotWidthMm * FITTED_WIDTH_RATIO) / (trackWidthEm * PT_TO_MM);
  const heightFitPt = Number.isFinite(slotHeightMm)
    ? (slotHeightMm * FITTED_HEIGHT_RATIO) / PT_TO_MM
    : requestedFontSizePt;
  const fittedFontSizePt = Math.min(requestedFontSizePt, widthFitPt, heightFitPt);

  return Math.max(MIN_FONT_SIZE_PT, fittedFontSizePt);
}

export function getNameCharacterSpacingTwip(
  name: string,
  settings: PlacardSettings,
  fontSizePt = settings.fontSizePt
): number {
  return Math.max(0, Math.round(getNameExtraSpacingEm(name, settings) * fontSizePt * TWIPS_PER_PT));
}

function getNameExtraSpacingEm(name: string, settings: PlacardSettings): number {
  const characterCount = splitNameCharacters(name).length;

  if (characterCount <= 1) {
    return 0;
  }

  const slotCount = resolveNameSlotCount(name, settings);
  const extraEmPerGap = (slotCount - characterCount) / (characterCount - 1);
  const spacingScale = settings.nameSpacingScale ?? DEFAULT_SPACING_SCALE;

  return Math.max(0, extraEmPerGap * spacingScale);
}