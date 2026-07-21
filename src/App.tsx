import { Download, PanelLeftClose, Printer, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PreviewCanvas } from "./components/PreviewCanvas";
import { SettingsPanel } from "./components/SettingsPanel";
import { SummaryBar } from "./components/SummaryBar";
import { computeLayout, defaultNames, defaultSettings } from "./lib/layout";
import { namesToRawText, sanitizeName } from "./lib/nameParsing";
import type { BlockCutLineOverrides, CutLineSides, NameItem, PlacardSettings } from "./types";

const seedRawNames = defaultNames.map((item) => item.name).join("\n");
type ExportMode = "vector-pdf" | "image-pdf";

export default function App() {
  const [settings, setSettings] = useState<PlacardSettings>(defaultSettings);
  const [names, setNames] = useState<NameItem[]>(defaultNames);
  const [rawNames, setRawNames] = useState(seedRawNames);
  const [cutLineOverrides, setCutLineOverrides] = useState<BlockCutLineOverrides>({});
  const [status, setStatus] = useState("已按 A4 自动密排。");
  const [busy, setBusy] = useState<ExportMode | null>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const layout = useMemo(() => computeLayout(settings, names, cutLineOverrides), [settings, names, cutLineOverrides]);

  useEffect(() => {
    pageRefs.current.length = layout.pages.length;
  }, [layout.pages.length]);

  function handleNamesChange(items: NameItem[], rawText: string) {
    setNames(items);
    setRawNames(rawText);
    setCutLineOverrides({});
    setStatus(items.length > 0 ? `已载入 ${items.length} 个姓名。` : "名单为空，预览显示示例姓名。");
  }

  function handleNameEdit(itemId: string, value: string) {
    const cleanedName = sanitizeName(value);
    const nextNames = names.map((item) => (item.id === itemId ? { ...item, name: cleanedName } : item));

    setNames(nextNames);
    setRawNames(namesToRawText(nextNames));
  }

  function handleBlockCutLineChange(blockId: string, sides: CutLineSides) {
    setCutLineOverrides((current) => ({
      ...current,
      [blockId]: sides
    }));
  }

  function handleBlockCutLineReset(blockId: string) {
    setCutLineOverrides((current) => {
      const next = { ...current };
      delete next[blockId];
      return next;
    });
  }

  async function handleVectorPdfExport() {
    setBusy("vector-pdf");
    setStatus("正在生成矢量文字型 PDF...");

    try {
      const { exportVectorPdf } = await import("./lib/exportVectorPdf");
      await exportVectorPdf(layout, settings);
      setStatus("矢量文字型 PDF 已生成：文字为可缩放矢量，请按实际大小 100% 单色打印。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "矢量文字型 PDF 生成失败。");
    } finally {
      setBusy(null);
    }
  }

  async function handleImagePdfExport() {
    const nodes = layout.pages.map((_, index) => pageRefs.current[index]);
    const missingPage = nodes.some((node) => !node);
    setBusy("image-pdf");
    setStatus("正在生成图片型 PDF...");

    try {
      if (missingPage) {
        throw new Error("页面仍在渲染，请稍后再导出。");
      }
      const { exportImagePdfFromPages } = await import("./lib/exportPdf");
      await exportImagePdfFromPages(layout, nodes as HTMLDivElement[]);
      setStatus("图片型 PDF 已生成：请用红色姓名牌纸，按实际大小 100% 单色打印。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "图片型 PDF 生成失败。");
    } finally {
      setBusy(null);
    }
  }

  function handlePrint() {
    window.print();
  }

  function resetDefaults() {
    setSettings(defaultSettings);
    setNames(defaultNames);
    setRawNames(seedRawNames);
    setCutLineOverrides({});
    setStatus("已恢复默认示例。");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <PanelLeftClose size={18} />
          </div>
          <div>
            <h1>座签生成器</h1>
            <span>尺寸输入、名单录入、A4 密排与导出</span>
          </div>
        </div>
        <div className="topbar-actions">
          <button type="button" className="ghost-button" onClick={resetDefaults} disabled={busy !== null}>
            <RotateCcw size={16} />
            恢复示例
          </button>
          <button type="button" className="ghost-button" onClick={handlePrint} disabled={busy !== null}>
            <Printer size={16} />
            浏览器打印
          </button>
          <button type="button" className="primary-button" onClick={handleImagePdfExport} disabled={busy !== null}>
            <Download size={16} />
            {busy === "image-pdf" ? "生成中" : "导出图片型PDF"}
          </button>
          <button type="button" className="primary-button" onClick={handleVectorPdfExport} disabled={busy !== null}>
            <Download size={16} />
            {busy === "vector-pdf" ? "生成中" : "导出矢量文字型PDF"}
          </button>
        </div>
      </header>

      <div className="workspace">
        <SettingsPanel
          settings={settings}
          names={names}
          rawNames={rawNames}
          onSettingsChange={setSettings}
          onNamesChange={handleNamesChange}
          onStatus={setStatus}
        />
        <section className="main-column">
          <SummaryBar layout={layout} settings={settings} nameCount={names.length} />
          <PreviewCanvas
            layout={layout}
            settings={settings}
            pageRefs={pageRefs}
            cutLineOverrides={cutLineOverrides}
            onNameEdit={handleNameEdit}
            onBlockCutLineChange={handleBlockCutLineChange}
            onBlockCutLineReset={handleBlockCutLineReset}
          />
          <div className="status-line">{status}</div>
          <div className="print-guidance" role="note">
            <strong>红纸黑字打印</strong>
            <span>预览可模拟红色纸张；正式打印 PDF 不输出红底，请直接使用红色姓名牌纸。</span>
            <span>打印时选择实际大小 100%，使用黑白、单色或仅黑色打印；不要选择彩色照片模式或省墨模式。</span>
          </div>
        </section>
      </div>
    </div>
  );
}