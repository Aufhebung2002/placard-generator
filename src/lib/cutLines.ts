import type { CutLineSides, PlacardSettings } from "../types";

export const cutLineSideOptions = [
  { key: "top", label: "上" },
  { key: "right", label: "右" },
  { key: "bottom", label: "下" },
  { key: "left", label: "左" }
] as const;

export const allCutLineSides: CutLineSides = {
  top: true,
  right: true,
  bottom: true,
  left: true
};

export const noCutLineSides: CutLineSides = {
  top: false,
  right: false,
  bottom: false,
  left: false
};

export function cloneCutLineSides(sides: CutLineSides): CutLineSides {
  return {
    top: sides.top,
    right: sides.right,
    bottom: sides.bottom,
    left: sides.left
  };
}

export function hasAnyCutLineSide(sides: CutLineSides): boolean {
  return sides.top || sides.right || sides.bottom || sides.left;
}

export function getGlobalCutLineSides(settings: PlacardSettings): CutLineSides {
  return settings.showCutLines ? cloneCutLineSides(settings.cutLineSides) : cloneCutLineSides(noCutLineSides);
}
