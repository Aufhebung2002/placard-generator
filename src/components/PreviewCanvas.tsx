import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState, type MutableRefObject } from "react";
import type { BlockCutLineOverrides, CutLineSides, LayoutResult, PlacardBlock, PlacardSettings, TextSlot } from "../types";
import { allCutLineSides, cutLineSideOptions, hasAnyCutLineSide, noCutLineSides } from "../lib/cutLines";
import { getFittedNameFontSizePt, getNameTrackWidthEm, splitNameCharacters } from "../lib/nameTypography";
import { CutLinePresetButton, CutLineStateIndicator, SideCutLineButton } from "./CutLineControls";

const PREVIEW_PX_PER_MM = 3.4;

interface PreviewCanvasProps {
  layout: LayoutResult;
  settings: PlacardSettings;
  pageRefs: MutableRefObject<(HTMLDivElement | null)[]>;
  cutLineOverrides: BlockCutLineOverrides;
  onNameEdit: (itemId: string, value: string) => void;
  onBlockCutLineChange: (blockId: string, sides: CutLineSides) => void;
  onBlockCutLineReset: (blockId: string) => void;
}

export function PreviewCanvas({
  layout,
  settings,
  pageRefs,
  cutLineOverrides,
  onNameEdit,
  onBlockCutLineChange,
  onBlockCutLineReset
}: PreviewCanvasProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const pageCount = layout.pages.length;
  const selected = useMemo(() => {
    if (!selectedId) {
      return undefined;
    }

    for (const layoutPage of layout.pages) {
      const block = layoutPage.blocks.find((item) => item.id === selectedId);
      if (block) {
        return block;
      }
    }

    return undefined;
  }, [layout.pages, selectedId]);
  const currentPageIndex = Math.min(pageIndex, Math.max(0, pageCount - 1));

  useEffect(() => {
    setPageIndex((current) => Math.min(current, Math.max(0, pageCount - 1)));
  }, [pageCount]);

  useEffect(() => {
    if (selectedId && !selected) {
      setSelectedId(null);
    }
  }, [selected, selectedId]);

  function nextPage(delta: number) {
    setPageIndex((current) => Math.min(Math.max(0, current + delta), Math.max(0, pageCount - 1)));
  }

  return (
    <main className="preview-shell">
      <div className="preview-toolbar">
        <div>
          <strong>实时预览</strong>
          <span>
            {layout.orientation === "portrait" ? "A4 纵向" : "A4 横向"} · {layout.columns} x{" "}
            {layout.rows} · 每页 {layout.perPage || 0} 个
          </span>
        </div>
        <div className="toolbar-actions">
          <button type="button" onClick={() => nextPage(-1)} disabled={currentPageIndex === 0} title="上一页">
            <ChevronLeft size={16} />
          </button>
          <span>
            {currentPageIndex + 1} / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => nextPage(1)}
            disabled={currentPageIndex >= pageCount - 1}
            title="下一页"
          >
            <ChevronRight size={16} />
          </button>
          <button type="button" onClick={() => setZoom((value) => Math.max(0.55, value - 0.1))} title="缩小">
            <Minus size={15} />
          </button>
          <button type="button" onClick={() => setZoom(1)} title="重置缩放">
            <Maximize2 size={15} />
          </button>
          <button type="button" onClick={() => setZoom((value) => Math.min(1.7, value + 0.1))} title="放大">
            <Plus size={15} />
          </button>
        </div>
      </div>

      <div className="preview-stage">
        <div className="page-scroll">
          {layout.pages.map((layoutPage, index) => (
            <div
              key={`${layoutPage.index}-${layout.orientation}`}
              className={`page-zoom-shell ${index === currentPageIndex ? "visible" : "hidden-page"}`}
              style={{
                width: layoutPage.width * PREVIEW_PX_PER_MM * zoom,
                height: layoutPage.height * PREVIEW_PX_PER_MM * zoom
              }}
            >
              <div
                className="page-frame"
                ref={(node) => {
                  pageRefs.current[index] = node;
                }}
                style={{
                  width: layoutPage.width * PREVIEW_PX_PER_MM,
                  height: layoutPage.height * PREVIEW_PX_PER_MM,
                  transform: `scale(${zoom})`,
                  ["--px-per-mm" as string]: `${PREVIEW_PX_PER_MM}px`
                }}
              >
                <div className="page-meta" data-html2canvas-ignore="true">
                  A4 · 第 {layoutPage.index + 1} 页 · {layoutPage.width} x {layoutPage.height} mm
                </div>
                {layoutPage.blocks.map((block) => (
                  <PlacardBlockView
                    key={block.id}
                    block={block}
                    settings={settings}
                    selected={selectedId === block.id}
                    onSelect={() => setSelectedId(block.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <aside className="detail-panel">
          <h2>选中座签</h2>
          {selected ? (
            <>
              <label className="name-edit-field">
                <span>姓名微调</span>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(event) => onNameEdit(selected.itemId, event.target.value)}
                />
              </label>
              <BlockCutLineEditor
                block={selected}
                followsGlobal={!cutLineOverrides[selected.id]}
                onChange={(sides) => onBlockCutLineChange(selected.id, sides)}
                onReset={() => onBlockCutLineReset(selected.id)}
              />
              <dl>
                <div>
                  <dt>位置</dt>
                  <dd>
                    {selected.x.toFixed(1)}, {selected.y.toFixed(1)} mm
                  </dd>
                </div>
                <div>
                  <dt>尺寸</dt>
                  <dd>
                    {selected.width.toFixed(1)} x {selected.height.toFixed(1)} mm
                  </dd>
                </div>
                <div>
                  <dt>模式</dt>
                  <dd>{settings.duplexMode === "fold-inverted" ? "对折倒置" : "同向两份"}</dd>
                </div>
              </dl>
            </>
          ) : (
            <p>点击预览中的任意座签查看位置和尺寸。</p>
          )}
          <div className="page-summary">
            <span>总页数</span>
            <strong>{pageCount}</strong>
            <span>利用率</span>
            <strong>{Math.round(layout.utilization * 100)}%</strong>
          </div>
        </aside>
      </div>
    </main>
  );
}

function PlacardBlockView({
  block,
  settings,
  selected,
  onSelect
}: {
  block: PlacardBlock;
  settings: PlacardSettings;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`placard-block ${selected ? "selected" : ""}`}
      onClick={onSelect}
      style={{
        left: `calc(${block.x} * var(--px-per-mm))`,
        top: `calc(${block.y} * var(--px-per-mm))`,
        width: `calc(${block.width} * var(--px-per-mm))`,
        height: `calc(${block.height} * var(--px-per-mm))`
      }}
    >
      {hasAnyCutLineSide(block.cutLineSides) ? <CutOutline sides={block.cutLineSides} /> : null}
      {settings.showFoldLine && block.foldLine ? (
        <span
          className="fold-line"
          style={{
            top: `calc(${block.height / 2} * var(--px-per-mm))`
          }}
        />
      ) : null}
      {block.textSlots.map((slot) => (
        <TextSlotView key={slot.id} slot={slot} settings={settings} block={block} />
      ))}
    </button>
  );
}

function CutOutline({ sides }: { sides: CutLineSides }) {
  return (
    <span
      className="cut-outline"
      style={{
        borderTopWidth: sides.top ? undefined : 0,
        borderRightWidth: sides.right ? undefined : 0,
        borderBottomWidth: sides.bottom ? undefined : 0,
        borderLeftWidth: sides.left ? undefined : 0
      }}
    />
  );
}

function BlockCutLineEditor({
  block,
  followsGlobal,
  onChange,
  onReset
}: {
  block: PlacardBlock;
  followsGlobal: boolean;
  onChange: (sides: CutLineSides) => void;
  onReset: () => void;
}) {
  function updateSide(side: keyof CutLineSides, checked: boolean) {
    onChange({
      ...block.cutLineSides,
      [side]: checked
    });
  }

  return (
    <div className="cut-line-control compact">
      <div className="cut-line-heading">
        <span>单个框线</span>
        <div>
          <CutLineStateIndicator followsGlobal={followsGlobal} />
          <CutLinePresetButton kind="all" label="此框全部显示" onClick={() => onChange(allCutLineSides)} />
          <CutLinePresetButton kind="clear" label="此框全部隐藏" onClick={() => onChange(noCutLineSides)} />
          <CutLinePresetButton kind="reset" label="恢复跟随全局" disabled={followsGlobal} onClick={onReset} />
        </div>
      </div>
      <div className="side-toggle-grid" aria-label="单个座签裁剪线边">
        {cutLineSideOptions.map((side) => (
          <SideCutLineButton
            key={side.key}
            side={side.key}
            label={`${side.label}边线`}
            active={block.cutLineSides[side.key]}
            onClick={() => updateSide(side.key, !block.cutLineSides[side.key])}
          />
        ))}
      </div>
    </div>
  );
}

function TextSlotView({
  slot,
  block,
  settings
}: {
  slot: TextSlot;
  block: PlacardBlock;
  settings: PlacardSettings;
}) {
  const characters = splitNameCharacters(slot.name);
  const trackWidthEm = getNameTrackWidthEm(slot.name, settings);
  const fontSize = `${getFittedNameFontSizePt(slot.name, settings, slot.width, slot.height) * 1.35}px`;

  return (
    <span
      className="name-slot"
      style={{
        left: `calc(${slot.x - block.x} * var(--px-per-mm))`,
        top: `calc(${slot.y - block.y} * var(--px-per-mm))`,
        width: `calc(${slot.width} * var(--px-per-mm))`,
        height: `calc(${slot.height} * var(--px-per-mm))`,
        fontFamily: settings.fontFamily,
        fontWeight: settings.fontBold ? 800 : 400,
        fontSize,
        justifyContent: alignmentToFlex(settings.textAlign),
        transform: slot.rotation === 180 ? "rotate(180deg)" : undefined
      }}
    >
      <span
        className={`name-track ${characters.length <= 1 ? "single" : ""}`}
        style={{ ["--name-track-width" as string]: `${trackWidthEm}em` }}
      >
        {characters.map((character, index) => (
          <span className="name-character" key={`${character}-${index}`}>
            {character}
          </span>
        ))}
      </span>
    </span>
  );
}

function alignmentToFlex(align: PlacardSettings["textAlign"]) {
  if (align === "left") {
    return "flex-start";
  }
  if (align === "right") {
    return "flex-end";
  }
  return "center";
}