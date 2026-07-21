import { AlertTriangle, CheckCircle2, LayoutGrid, Printer } from "lucide-react";
import type { LayoutResult, PlacardSettings } from "../types";

interface SummaryBarProps {
  layout: LayoutResult;
  settings: PlacardSettings;
  nameCount: number;
}

export function SummaryBar({ layout, settings, nameCount }: SummaryBarProps) {
  const warning = layout.warnings[0];

  return (
    <div className="summary-bar">
      <div className="summary-item">
        <Printer size={17} />
        <span>打印页数</span>
        <strong>{layout.pages.length}</strong>
      </div>
      <div className="summary-item">
        <LayoutGrid size={17} />
        <span>排版</span>
        <strong>
          {layout.columns || 0} x {layout.rows || 0}
        </strong>
      </div>
      <div className="summary-item">
        <CheckCircle2 size={17} />
        <span>姓名</span>
        <strong>{nameCount}</strong>
      </div>
      <div className="summary-item wide">
        {warning ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}
        <span>
          {warning ??
            `${settings.duplexMode === "fold-inverted" ? "对折倒置" : "同向两份"} · 预计 ${layout.totalPlacards} 个可见姓名面`}
        </span>
      </div>
    </div>
  );
}
