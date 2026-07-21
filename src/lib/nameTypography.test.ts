import { describe, expect, it } from "vitest";
import { defaultSettings } from "./layout";
import {
  getFittedNameFontSizePt,
  getNameCharacterSpacingTwip,
  getNameTrackWidthEm,
  resolveNameSlotCount
} from "./nameTypography";
import type { PlacardSettings } from "../types";

describe("name typography", () => {
  it("uses balanced automatic character slots for common Chinese name lengths", () => {
    expect(resolveNameSlotCount("\u5f20\u4e09", defaultSettings)).toBe(3);
    expect(resolveNameSlotCount("\u5f20\u4e09\u4e30", defaultSettings)).toBe(3);
    expect(resolveNameSlotCount("\u6b27\u9633\u5a1c\u5a1c", defaultSettings)).toBe(4);
  });

  it("does not squeeze names into fewer slots than their character count", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      nameSlotCount: 3
    };

    expect(resolveNameSlotCount("\u6b27\u9633\u5a1c\u5a1c", settings)).toBe(4);
  });

  it("converts character slots into predictable export spacing", () => {
    expect(getNameCharacterSpacingTwip("\u5f20\u4e09", defaultSettings, 28)).toBe(560);
    expect(getNameCharacterSpacingTwip("\u5f20\u4e09\u4e30", defaultSettings, 28)).toBe(0);
  });

  it("scales the extra spacing between characters without changing the slot target", () => {
    const tighter: PlacardSettings = {
      ...defaultSettings,
      nameSlotCount: 4,
      nameSpacingScale: 0.7
    };
    const wider: PlacardSettings = {
      ...defaultSettings,
      nameSlotCount: 4,
      nameSpacingScale: 1.3
    };

    expect(getNameTrackWidthEm("\u5f20\u4e09", tighter)).toBeCloseTo(3.4);
    expect(getNameTrackWidthEm("\u5f20\u4e09", wider)).toBeCloseTo(4.6);
    expect(getNameCharacterSpacingTwip("\u5f20\u4e09", tighter, 28)).toBe(784);
    expect(getNameCharacterSpacingTwip("\u5f20\u4e09", wider, 28)).toBe(1456);
  });

  it("fits automatic font size to the text slot before applying the requested cap", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      fontSizePt: 72,
      autoFit: true
    };

    expect(getFittedNameFontSizePt("AB", settings, 90, 45)).toBeCloseTo(66.32, 2);
    expect(getFittedNameFontSizePt("ABCD", settings, 90, 45)).toBeCloseTo(49.74, 2);
    expect(getFittedNameFontSizePt("AB", settings, 30, 10)).toBeCloseTo(18.95, 2);
  });

  it("keeps manual font size unchanged when automatic fitting is off", () => {
    const settings: PlacardSettings = {
      ...defaultSettings,
      autoFit: false,
      fontSizePt: 28
    };

    expect(getFittedNameFontSizePt("ABCD", settings, 20, 8)).toBe(28);
  });
});
