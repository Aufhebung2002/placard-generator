export type PageOrientation = "auto" | "portrait" | "landscape";

export type PlacardFlow = "auto" | "horizontal" | "vertical";

export type DuplexMode = "fold-inverted" | "same-direction";

export type FoldLayoutMode = "paired" | "dense";

export type TextAlign = "left" | "center" | "right";

export type NameSlotCount = "auto" | 3 | 4 | 5 | 6;

export type CutLineSide = "top" | "right" | "bottom" | "left";

export interface CutLineSides {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export type BlockCutLineOverrides = Record<string, CutLineSides>;

export interface PlacardSettings {
  pageOrientation: PageOrientation;
  placardFlow: PlacardFlow;
  placardWidthMm: number;
  placardHeightMm: number;
  marginMm: number;
  gapMm: number;
  fontFamily: string;
  fontBold: boolean;
  fontSizePt: number;
  nameSlotCount: NameSlotCount;
  nameSpacingScale: number;
  textAlign: TextAlign;
  autoFit: boolean;
  showCutLines: boolean;
  cutLineSides: CutLineSides;
  showFoldLine: boolean;
  duplexMode: DuplexMode;
  foldLayoutMode: FoldLayoutMode;
}

export interface NameItem {
  id: string;
  name: string;
}

export interface TextSlot {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: 0 | 180;
}

export interface PlacardBlock {
  id: string;
  itemId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  cutLineSides: CutLineSides;
  textSlots: TextSlot[];
  foldLine?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  };
}

export interface LayoutPage {
  index: number;
  width: number;
  height: number;
  orientation: Exclude<PageOrientation, "auto">;
  blocks: PlacardBlock[];
}

export interface LayoutResult {
  pages: LayoutPage[];
  pageWidth: number;
  pageHeight: number;
  orientation: Exclude<PageOrientation, "auto">;
  blockWidth: number;
  blockHeight: number;
  columns: number;
  rows: number;
  perPage: number;
  totalPlacards: number;
  utilization: number;
  warnings: string[];
}
