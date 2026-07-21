import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  FileSpreadsheet,
  FlipVertical,
  ListPlus,
  Ruler,
  Scissors,
  SlidersHorizontal,
  Type
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type {
  CutLineSide,
  CutLineSides,
  DuplexMode,
  FoldLayoutMode,
  NameItem,
  NameSlotCount,
  PlacardFlow,
  PlacardSettings
} from "../types";
import { CutLinePresetButton, SideCutLineButton } from "./CutLineControls";
import { allCutLineSides, cutLineSideOptions, hasAnyCutLineSide, noCutLineSides } from "../lib/cutLines";
import { countDuplicates } from "../lib/layout";
import { placardFontOptions, type PlacardFontOption } from "../lib/fontOptions";
import { createNameItems } from "../lib/nameParsing";

type NumericSettingKey =
  | "placardWidthMm"
  | "placardHeightMm"
  | "marginMm"
  | "gapMm"
  | "fontSizePt";

interface SettingsPanelProps {
  settings: PlacardSettings;
  names: NameItem[];
  rawNames: string;
  onSettingsChange: (next: PlacardSettings) => void;
  onNamesChange: (items: NameItem[], rawText: string) => void;
  onStatus: (message: string) => void;
}

const nameSlotOptions: Array<{ label: string; value: NameSlotCount }> = [
  { label: "自动", value: "auto" },
  { label: "3位", value: 3 },
  { label: "4位", value: 4 },
  { label: "5位", value: 5 },
  { label: "6位", value: 6 }
];

export function SettingsPanel({
  settings,
  names,
  rawNames,
  onSettingsChange,
  onNamesChange,
  onStatus
}: SettingsPanelProps) {
  const duplicateCount = countDuplicates(names);
  const [fontAvailability, setFontAvailability] = useState<Record<string, boolean>>({});
  const [fontAvailabilityReady, setFontAvailabilityReady] = useState(false);

  function update<K extends keyof PlacardSettings>(key: K, value: PlacardSettings[K]) {
    onSettingsChange({
      ...settings,
      [key]: value
    });
  }

  useEffect(() => {
    let alive = true;

    async function checkFonts() {
      const entries = await Promise.all(
        placardFontOptions.map(async (font) => [font.id, await isFontFileAvailable(font)] as const)
      );

      if (alive) {
        setFontAvailability(Object.fromEntries(entries));
        setFontAvailabilityReady(true);
      }
    }

    void checkFonts();

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!fontAvailabilityReady) {
      return;
    }

    const selectedFont = placardFontOptions.find((font) => font.value === settings.fontFamily);
    if (!selectedFont || fontAvailability[selectedFont.id] !== false) {
      return;
    }

    const fallback = placardFontOptions.find((font) => fontAvailability[font.id] !== false) ?? placardFontOptions[0];
    if (fallback && fallback.value !== settings.fontFamily) {
      update("fontFamily", fallback.value);
      onStatus(`字体“${selectedFont.label}”未安装，已切换为“${fallback.label}”。`);
    }
  }, [fontAvailability, fontAvailabilityReady, onStatus, settings.fontFamily]);

  function updateCutLineSide(side: CutLineSide, checked: boolean) {
    const nextSides = {
      ...settings.cutLineSides,
      [side]: checked
    };

    onSettingsChange({
      ...settings,
      showCutLines: hasAnyCutLineSide(nextSides),
      cutLineSides: nextSides
    });
  }

  function setGlobalCutLineSides(nextSides: CutLineSides) {
    onSettingsChange({
      ...settings,
      showCutLines: hasAnyCutLineSide(nextSides),
      cutLineSides: nextSides
    });
  }

  function toggleCutLines(checked: boolean) {
    onSettingsChange({
      ...settings,
      showCutLines: checked,
      cutLineSides: checked && !hasAnyCutLineSide(settings.cutLineSides) ? allCutLineSides : settings.cutLineSides
    });
  }

  function updateNumber(key: NumericSettingKey, value: number, min = 0) {
    if (!Number.isFinite(value)) {
      return;
    }
    onSettingsChange({
      ...settings,
      [key]: Math.max(min, value)
    });
  }

  function handleNameText(value: string) {
    onNamesChange(createNameItems(value), value);
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const { parseNameFile } = await import("../lib/importNames");
      const parsed = await parseNameFile(file);
      const rawText = parsed.map((item) => item.name).join("\n");
      onNamesChange(parsed, rawText);
      onStatus(`已导入 ${parsed.length} 个姓名。`);
    } catch (error) {
      onStatus(error instanceof Error ? error.message : "导入失败，请检查文件格式。");
    } finally {
      event.target.value = "";
    }
  }

  return (
    <aside className="settings-panel">
      <section className="panel-section">
        <SectionTitle icon={<SlidersHorizontal size={17} />} title="排版与裁剪" />
        <div className="segmented" aria-label="正反面模式">
          {[
            ["fold-inverted", "对折倒置"],
            ["same-direction", "同向两份"]
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={settings.duplexMode === value ? "active" : ""}
              onClick={() => update("duplexMode", value as DuplexMode)}
            >
              {value === "fold-inverted" ? <FlipVertical size={14} /> : null}
              {label}
            </button>
          ))}
        </div>
        {settings.duplexMode === "fold-inverted" ? (
          <div className="segmented" aria-label="对折排布">
            {[
              ["paired", "同页成对"],
              ["dense", "最密排布"]
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={settings.foldLayoutMode === value ? "active" : ""}
                onClick={() => update("foldLayoutMode", value as FoldLayoutMode)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        <Toggle
          checked={settings.showCutLines}
          label="显示裁剪线"
          icon={<Scissors size={15} />}
          onChange={toggleCutLines}
        />
        <div className="cut-line-control">
          <div className="cut-line-heading">
            <span>全局边线</span>
            <div>
              <CutLinePresetButton kind="all" label="全部显示" onClick={() => setGlobalCutLineSides(allCutLineSides)} />
              <CutLinePresetButton kind="clear" label="全部隐藏" onClick={() => setGlobalCutLineSides(noCutLineSides)} />
            </div>
          </div>
          <div className="side-toggle-grid" aria-label="全局裁剪线边">
            {cutLineSideOptions.map((side) => (
              <SideCutLineButton
                key={side.key}
                side={side.key}
                label={`${side.label}边线`}
                active={settings.showCutLines && settings.cutLineSides[side.key]}
                onClick={() => updateCutLineSide(side.key, !(settings.showCutLines && settings.cutLineSides[side.key]))}
              />
            ))}
          </div>
        </div>
        <Toggle
          checked={settings.showFoldLine}
          label="显示折线"
          onChange={(checked) => update("showFoldLine", checked)}
        />
      </section>

      <section className="panel-section">
        <SectionTitle icon={<Ruler size={17} />} title="座签尺寸" />
        <div className="field-grid two">
          <NumberField
            label="裁切长"
            unit="mm"
            value={settings.placardWidthMm}
            min={1}
            onChange={(value) => updateNumber("placardWidthMm", value, 1)}
          />
          <NumberField
            label="裁切宽"
            unit="mm"
            value={settings.placardHeightMm}
            min={1}
            onChange={(value) => updateNumber("placardHeightMm", value, 1)}
          />
          <NumberField
            label="页边距"
            unit="mm"
            value={settings.marginMm}
            min={0}
            defaultWhenEmpty={0}
            onChange={(value) => updateNumber("marginMm", value)}
          />
          <NumberField
            label="座签间距"
            unit="mm"
            value={settings.gapMm}
            min={0}
            defaultWhenEmpty={0}
            onChange={(value) => updateNumber("gapMm", value)}
          />
        </div>
        <div className="control-row">
          <label htmlFor="page-orientation">A4方向</label>
          <select
            id="page-orientation"
            value={settings.pageOrientation}
            onChange={(event) =>
              update("pageOrientation", event.target.value as PlacardSettings["pageOrientation"])
            }
          >
            <option value="auto">自动选择</option>
            <option value="portrait">纵向</option>
            <option value="landscape">横向</option>
          </select>
        </div>
        <div className="segmented" aria-label="座签方向">
          {[
            ["auto", "自动"],
            ["horizontal", "横放"],
            ["vertical", "竖放"]
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={settings.placardFlow === value ? "active" : ""}
              onClick={() => update("placardFlow", value as PlacardFlow)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel-section">
        <SectionTitle icon={<ListPlus size={17} />} title="名单" />
        <textarea
          value={rawNames}
          onChange={(event) => handleNameText(event.target.value)}
          spellCheck={false}
          rows={8}
          placeholder={"张伟、王芳、李娜\n张三 李四 王五"}
        />
        <div className="name-toolbar">
          <label className="file-button">
            <FileSpreadsheet size={15} />
            导入名单
            <input type="file" accept=".txt,.csv,.xlsx" onChange={handleFile} />
          </label>
          <span>{names.length} 人</span>
          {duplicateCount > 0 ? <span className="warning-dot">{duplicateCount} 个重复姓名</span> : null}
        </div>
      </section>

      <section className="panel-section">
        <SectionTitle icon={<Type size={17} />} title="文字样式" />
        <div className="control-row">
          <label htmlFor="font-family">字体</label>
          <select
            id="font-family"
            value={settings.fontFamily}
            onChange={(event) => update("fontFamily", event.target.value)}
          >
            {placardFontOptions.map((font) => {
              const available = fontAvailability[font.id] !== false;

              return (
                <option key={font.value} value={font.value} disabled={!available}>
                  {available ? font.label : `${font.label}（未安装）`}
                </option>
              );
            })}
          </select>
        </div>
        <div className="field-grid two">
          <NumberField
            label="字号上限"
            unit="pt"
            value={settings.fontSizePt}
            min={8}
            onChange={(value) => updateNumber("fontSizePt", value, 8)}
          />
          <NameSlotField
            value={settings.nameSlotCount}
            onChange={(value) => update("nameSlotCount", value)}
          />
        </div>
        <label className="slider-row">
          <span>字距</span>
          <input
            type="range"
            min="0.7"
            max="1.3"
            step="0.05"
            value={settings.nameSpacingScale}
            onChange={(event) => update("nameSpacingScale", Number(event.target.value))}
          />
          <strong>{Math.round(settings.nameSpacingScale * 100)}%</strong>
        </label>
        <div className="icon-group" aria-label="文字对齐">
          <AlignButton
            active={settings.textAlign === "left"}
            label="左对齐"
            onClick={() => update("textAlign", "left")}
            icon={<AlignLeft size={16} />}
          />
          <AlignButton
            active={settings.textAlign === "center"}
            label="居中"
            onClick={() => update("textAlign", "center")}
            icon={<AlignCenter size={16} />}
          />
          <AlignButton
            active={settings.textAlign === "right"}
            label="右对齐"
            onClick={() => update("textAlign", "right")}
            icon={<AlignRight size={16} />}
          />
        </div>
        <Toggle
          checked={settings.fontBold}
          label="字体加粗"
          icon={<Bold size={15} />}
          onChange={(checked) => update("fontBold", checked)}
        />
        <Toggle
          checked={settings.autoFit}
          label="字号自动适配边框"
          onChange={(checked) => update("autoFit", checked)}
        />
      </section>
    </aside>
  );
}

async function isFontFileAvailable(font: PlacardFontOption) {
  try {
    const headResponse = await fetch(font.fontUrl, { method: "HEAD" });
    if (headResponse.ok) {
      return true;
    }

    const getResponse = await fetch(font.fontUrl, { headers: { Range: "bytes=0-0" } });
    return getResponse.ok;
  } catch {
    return false;
  }
}
function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="section-title">
      {icon}
      <h2>{title}</h2>
    </div>
  );
}

function NumberField({
  label,
  unit,
  value,
  min,
  defaultWhenEmpty,
  step = 1,
  onChange
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  defaultWhenEmpty?: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(formatNumber(value));
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldSelectDraft = useRef(false);

  useEffect(() => {
    if (!isEditing) {
      setDraft(formatNumber(value));
    }
  }, [isEditing, value]);

  useEffect(() => {
    if (shouldSelectDraft.current) {
      shouldSelectDraft.current = false;
      try {
        inputRef.current?.select();
      } catch {
        // Number inputs do not expose text selection consistently across browsers.
      }
    }
  }, [draft]);

  function handleChange(nextDraft: string) {
    const normalizedDraft = normalizeDraft(nextDraft, defaultWhenEmpty);
    setDraft(normalizedDraft);

    if (normalizedDraft.trim() === "") {
      if (defaultWhenEmpty !== undefined) {
        const normalized = Math.max(min, defaultWhenEmpty);
        shouldSelectDraft.current = true;
        setDraft(formatNumber(normalized));
        onChange(normalized);
      }
      return;
    }

    const numeric = Number(normalizedDraft);
    if (Number.isFinite(numeric) && numeric >= min) {
      onChange(numeric);
    }
  }

  function handleBlur() {
    setIsEditing(false);

    if (draft.trim() === "") {
      const fallback = defaultWhenEmpty !== undefined ? Math.max(min, defaultWhenEmpty) : value;
      setDraft(formatNumber(fallback));
      if (defaultWhenEmpty !== undefined) {
        onChange(fallback);
      }
      return;
    }

    const numeric = Number(draft);
    if (!Number.isFinite(numeric)) {
      setDraft(formatNumber(value));
      return;
    }

    const normalized = Math.max(min, numeric);
    setDraft(formatNumber(normalized));
    onChange(normalized);
  }

  return (
    <label className="number-field">
      <span>{label}</span>
      <div>
        <input
          ref={inputRef}
          type="number"
          min={min}
          step={step}
          value={draft}
          onBlur={handleBlur}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={() => setIsEditing(true)}
        />
        <em>{unit}</em>
      </div>
    </label>
  );
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function normalizeDraft(value: string, defaultWhenEmpty?: number) {
  if (defaultWhenEmpty === 0 && /^0\d/.test(value)) {
    return value.replace(/^0+(?=\d)/, "");
  }

  return value;
}

function NameSlotField({
  value,
  onChange
}: {
  value: NameSlotCount;
  onChange: (value: NameSlotCount) => void;
}) {
  return (
    <label className="select-field">
      <span>字符位</span>
      <select
        value={String(value)}
        onChange={(event) => {
          const nextValue = event.target.value;
          onChange(nextValue === "auto" ? "auto" : (Number(nextValue) as NameSlotCount));
        }}
      >
        {nameSlotOptions.map((option) => (
          <option key={option.value} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({
  checked,
  label,
  icon,
  onChange
}: {
  checked: boolean;
  label: string;
  icon?: React.ReactNode;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        {icon}
        {label}
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

function AlignButton({
  active,
  label,
  icon,
  onClick
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={active ? "active" : ""}
      onClick={onClick}
    >
      {icon}
    </button>
  );
}
