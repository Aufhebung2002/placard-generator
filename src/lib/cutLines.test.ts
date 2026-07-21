import { describe, expect, it } from "vitest";
import { allCutLineSides, cloneCutLineSides, getGlobalCutLineSides, hasAnyCutLineSide, noCutLineSides } from "./cutLines";
import { defaultSettings } from "./layout";

describe("cut line helpers", () => {
  it("detects whether any cut line side is enabled", () => {
    expect(hasAnyCutLineSide(noCutLineSides)).toBe(false);
    expect(hasAnyCutLineSide({ ...noCutLineSides, left: true })).toBe(true);
  });

  it("clones cut line sides without sharing the original object", () => {
    const clone = cloneCutLineSides(allCutLineSides);

    clone.top = false;

    expect(clone).not.toEqual(allCutLineSides);
    expect(allCutLineSides.top).toBe(true);
  });

  it("returns no visible sides when global cut lines are disabled", () => {
    expect(getGlobalCutLineSides({ ...defaultSettings, showCutLines: false })).toEqual(noCutLineSides);
  });
});
