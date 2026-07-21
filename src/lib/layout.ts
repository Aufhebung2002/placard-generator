import type {
  BlockCutLineOverrides,
  CutLineSides,
  LayoutPage,
  LayoutResult,
  NameItem,
  PlacardBlock,
  PlacardFlow,
  PlacardSettings
} from "../types";
import { allCutLineSides, cloneCutLineSides, getGlobalCutLineSides } from "./cutLines";

const A4_PORTRAIT = { width: 210, height: 297 } as const;
const EPSILON = 0.001;

type Orientation = "portrait" | "landscape";

interface Candidate {
  orientation: Orientation;
  blockWidth: number;
  blockHeight: number;
  columns: number;
  rows: number;
  perPage: number;
  pageCount: number;
  utilization: number;
  flow: Exclude<PlacardFlow, "auto">;
}

interface Placement {
  item: NameItem;
  blockId: string;
  foldFace?: "back" | "front";
}

export const defaultNames: NameItem[] = [
  "张伟",
  "李明轩",
  "王芳",
  "陈子涵",
  "李娜",
  "欧阳娜娜",
  "刘洋",
  "周雨桐",
  "陈晨",
  "赵磊",
  "何思远",
  "孙悦"
].map((name, index) => ({
  id: `sample-${index + 1}`,
  name
}));

export const defaultSettings: PlacardSettings = {
  pageOrientation: "auto",
  placardFlow: "auto",
  placardWidthMm: 90,
  placardHeightMm: 45,
  marginMm: 8,
  gapMm: 4,
  fontFamily: "Microsoft YaHei, SimHei, PingFang SC, sans-serif",
  fontBold: false,
  fontSizePt: 72,
  nameSlotCount: "auto",
  nameSpacingScale: 1,
  textAlign: "center",
  autoFit: true,
  showCutLines: true,
  cutLineSides: cloneCutLineSides(allCutLineSides),
  showFoldLine: true,
  duplexMode: "fold-inverted",
  foldLayoutMode: "paired"
};

export function countDuplicates(names: NameItem[]): number {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const item of names) {
    const key = item.name.trim();
    if (!key) {
      continue;
    }
    if (seen.has(key)) {
      duplicates.add(key);
    } else {
      seen.add(key);
    }
  }

  return duplicates.size;
}

export function getPageSize(orientation: Orientation) {
  return orientation === "portrait"
    ? A4_PORTRAIT
    : { width: A4_PORTRAIT.height, height: A4_PORTRAIT.width };
}

export function getBlockSize(settings: PlacardSettings, flow: Exclude<PlacardFlow, "auto">) {
  const cutWidth = Math.max(1, settings.placardWidthMm);
  const cutHeight = Math.max(1, settings.placardHeightMm);
  const width = flow === "horizontal" ? cutWidth : cutHeight;
  const height = flow === "horizontal" ? cutHeight : cutWidth;

  if (settings.duplexMode === "fold-inverted") {
    return {
      width,
      height: settings.foldLayoutMode === "dense" ? height : height * 2,
      slotWidth: width,
      slotHeight: height
    };
  }

  return {
    width,
    height,
    slotWidth: width,
    slotHeight: height
  };
}

export function computeLayout(
  settings: PlacardSettings,
  names: NameItem[],
  blockCutLineOverrides: BlockCutLineOverrides = {}
): LayoutResult {
  const validNames = names.filter((item) => item.name.trim().length > 0);
  const warnings: string[] = [];

  if (validNames.length === 0) {
    warnings.push("名单为空，预览使用示例姓名。");
  }

  if (settings.placardWidthMm <= 0 || settings.placardHeightMm <= 0) {
    warnings.push("座签尺寸必须大于 0。");
  }

  const effectiveNames = validNames.length > 0 ? validNames : defaultNames.slice(0, 4);
  const candidates = buildCandidates(settings, effectiveNames.length);
  const best = candidates[0];

  if (!best) {
    const orientation = settings.pageOrientation === "landscape" ? "landscape" : "portrait";
    const pageSize = getPageSize(orientation);
    warnings.push("当前座签尺寸或页边距超出 A4 可用区域，请减小尺寸或页边距。");

    return {
      pages: [
        {
          index: 0,
          width: pageSize.width,
          height: pageSize.height,
          orientation,
          blocks: []
        }
      ],
      pageWidth: pageSize.width,
      pageHeight: pageSize.height,
      orientation,
      blockWidth: 0,
      blockHeight: 0,
      columns: 0,
      rows: 0,
      perPage: 0,
      totalPlacards: validNames.length * 2,
      utilization: 0,
      warnings
    };
  }

  const pages = buildPages(settings, effectiveNames, best, blockCutLineOverrides);

  if (hasSplitFoldPairs(settings, effectiveNames.length, best.perPage)) {
    warnings.push("最密排布可能把同一座签的两面排到不同 A4 页；已继续排版，裁剪后可配对。");
  }

  if (best.pageCount > 1) {
    warnings.push(`将生成 ${best.pageCount} 页 A4。`);
  }

  return {
    pages,
    pageWidth: getPageSize(best.orientation).width,
    pageHeight: getPageSize(best.orientation).height,
    orientation: best.orientation,
    blockWidth: best.blockWidth,
    blockHeight: best.blockHeight,
    columns: best.columns,
    rows: best.rows,
    perPage: best.perPage,
    totalPlacards: effectiveNames.length * 2,
    utilization: best.utilization,
    warnings
  };
}

function buildCandidates(settings: PlacardSettings, nameCount: number): Candidate[] {
  const orientations: Orientation[] =
    settings.pageOrientation === "auto"
      ? ["portrait", "landscape"]
      : [settings.pageOrientation];
  const flows: Exclude<PlacardFlow, "auto">[] =
    settings.placardFlow === "auto" ? ["horizontal", "vertical"] : [settings.placardFlow];
  const candidates: Candidate[] = [];

  for (const orientation of orientations) {
    const page = getPageSize(orientation);
    const usableWidth = page.width - settings.marginMm * 2;
    const usableHeight = page.height - settings.marginMm * 2;

    for (const flow of flows) {
      const blockSize = getBlockSize(settings, flow);
      const itemCount = getPlacementCount(settings, nameCount);
      const columns = fitCount(usableWidth, blockSize.width, settings.gapMm);
      const rows = fitCount(usableHeight, blockSize.height, settings.gapMm);
      const perPage = columns * rows;

      if (perPage < 1) {
        continue;
      }

      const pageCount = Math.ceil(itemCount / perPage);
      const usedArea = Math.min(itemCount, perPage) * blockSize.width * blockSize.height;
      const usableArea = usableWidth * usableHeight;

      candidates.push({
        orientation,
        blockWidth: blockSize.width,
        blockHeight: blockSize.height,
        columns,
        rows,
        perPage,
        pageCount,
        utilization: usableArea > 0 ? usedArea / usableArea : 0,
        flow
      });
    }
  }

  return candidates.sort((a, b) => {
    if (a.pageCount !== b.pageCount) {
      return a.pageCount - b.pageCount;
    }
    if (a.perPage !== b.perPage) {
      return b.perPage - a.perPage;
    }
    if (Math.abs(a.utilization - b.utilization) > EPSILON) {
      return b.utilization - a.utilization;
    }
    if (a.orientation !== b.orientation) {
      return a.orientation === "portrait" ? -1 : 1;
    }
    return a.flow === "horizontal" ? -1 : 1;
  });
}

function getPlacementCount(settings: PlacardSettings, nameCount: number): number {
  if (settings.duplexMode === "same-direction") {
    return nameCount * 2;
  }
  if (settings.duplexMode === "fold-inverted" && settings.foldLayoutMode === "dense") {
    return nameCount * 2;
  }
  return nameCount;
}

function hasSplitFoldPairs(settings: PlacardSettings, nameCount: number, perPage: number): boolean {
  if (settings.duplexMode !== "fold-inverted" || settings.foldLayoutMode !== "dense" || perPage <= 0) {
    return false;
  }

  for (let nameIndex = 0; nameIndex < nameCount; nameIndex += 1) {
    const backPage = Math.floor((nameIndex * 2) / perPage);
    const frontPage = Math.floor((nameIndex * 2 + 1) / perPage);
    if (backPage !== frontPage) {
      return true;
    }
  }

  return false;
}

function fitCount(usable: number, item: number, gap: number): number {
  if (usable < item) {
    return 0;
  }
  return Math.floor((usable + gap) / (item + gap));
}

function buildPages(
  settings: PlacardSettings,
  names: NameItem[],
  candidate: Candidate,
  blockCutLineOverrides: BlockCutLineOverrides
): LayoutPage[] {
  const page = getPageSize(candidate.orientation);
  const pages: LayoutPage[] = [];
  const placements = buildPlacements(settings, names);

  const startX = settings.marginMm;
  const startY = settings.marginMm;

  for (let itemIndex = 0; itemIndex < placements.length; itemIndex += 1) {
    const pageIndex = Math.floor(itemIndex / candidate.perPage);
    const indexOnPage = itemIndex % candidate.perPage;
    const row = Math.floor(indexOnPage / candidate.columns);
    const column = indexOnPage % candidate.columns;
    const x = startX + column * (candidate.blockWidth + settings.gapMm);
    const y = startY + row * (candidate.blockHeight + settings.gapMm);
    const placement = placements[itemIndex];
    const blockId = placement.blockId;
    const cutLineSides = blockCutLineOverrides[blockId] ?? getGlobalCutLineSides(settings);

    if (!pages[pageIndex]) {
      pages[pageIndex] = {
        index: pageIndex,
        width: page.width,
        height: page.height,
        orientation: candidate.orientation,
        blocks: []
      };
    }

    pages[pageIndex].blocks.push(
      createBlock(settings, placement, x, y, candidate, cloneCutLineSides(cutLineSides))
    );
  }

  return pages.length > 0
    ? pages
    : [
        {
          index: 0,
          width: page.width,
          height: page.height,
          orientation: candidate.orientation,
          blocks: []
        }
      ];
}

function buildPlacements(settings: PlacardSettings, names: NameItem[]): Placement[] {
  if (settings.duplexMode === "same-direction") {
    return names.flatMap((item, index) => [
      { item, blockId: `${item.id}-${index * 2}` },
      { item, blockId: `${item.id}-${index * 2 + 1}` }
    ]);
  }

  if (settings.duplexMode === "fold-inverted" && settings.foldLayoutMode === "dense") {
    return names.flatMap((item, index) => [
      { item, blockId: `${item.id}-${index * 2}`, foldFace: "back" as const },
      { item, blockId: `${item.id}-${index * 2 + 1}`, foldFace: "front" as const }
    ]);
  }

  return names.map((item, index) => ({ item, blockId: `${item.id}-${index}` }));
}

function createBlock(
  settings: PlacardSettings,
  placement: Placement,
  x: number,
  y: number,
  candidate: Candidate,
  cutLineSides: CutLineSides
): PlacardBlock {
  const { item } = placement;
  const id = placement.blockId;

  if (settings.duplexMode === "fold-inverted" && settings.foldLayoutMode === "paired") {
    const slotHeight = candidate.blockHeight / 2;

    return {
      id,
      itemId: item.id,
      name: item.name,
      x,
      y,
      width: candidate.blockWidth,
      height: candidate.blockHeight,
      cutLineSides,
      textSlots: [
        {
          id: `${id}-back`,
          name: item.name,
          x,
          y,
          width: candidate.blockWidth,
          height: slotHeight,
          rotation: 180
        },
        {
          id: `${id}-front`,
          name: item.name,
          x,
          y: y + slotHeight,
          width: candidate.blockWidth,
          height: slotHeight,
          rotation: 0
        }
      ],
      foldLine: {
        x1: x,
        y1: y + slotHeight,
        x2: x + candidate.blockWidth,
        y2: y + slotHeight
      }
    };
  }

  if (settings.duplexMode === "fold-inverted" && settings.foldLayoutMode === "dense") {
    return {
      id,
      itemId: item.id,
      name: item.name,
      x,
      y,
      width: candidate.blockWidth,
      height: candidate.blockHeight,
      cutLineSides,
      textSlots: [
        {
          id: `${id}-${placement.foldFace ?? "front"}`,
          name: item.name,
          x,
          y,
          width: candidate.blockWidth,
          height: candidate.blockHeight,
          rotation: placement.foldFace === "back" ? 180 : 0
        }
      ]
    };
  }

  return {
    id,
    itemId: item.id,
    name: item.name,
    x,
    y,
    width: candidate.blockWidth,
    height: candidate.blockHeight,
    cutLineSides,
    textSlots: [
      {
        id: `${id}-single`,
        name: item.name,
        x,
        y,
        width: candidate.blockWidth,
        height: candidate.blockHeight,
        rotation: 0
      }
    ]
  };
}