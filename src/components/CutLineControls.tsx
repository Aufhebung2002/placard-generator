import { RotateCcw, Square, X } from "lucide-react";
import type { CutLineSide } from "../types";

interface SideCutLineButtonProps {
  side: CutLineSide;
  active: boolean;
  label: string;
  onClick: () => void;
}

interface CutLinePresetButtonProps {
  kind: "all" | "clear" | "reset";
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

const sideClassNames: Record<CutLineSide, string> = {
  top: "side-top",
  right: "side-right",
  bottom: "side-bottom",
  left: "side-left"
};

export function SideCutLineButton({ side, active, label, onClick }: SideCutLineButtonProps) {
  const tooltip = `${active ? "隐藏" : "显示"}${label}`;

  return (
    <button
      type="button"
      aria-label={tooltip}
      aria-pressed={active}
      title={tooltip}
      data-tooltip={tooltip}
      className={`icon-tooltip-button side-line-button ${active ? "active" : ""}`}
      onClick={onClick}
    >
      <span className={`side-line-icon ${sideClassNames[side]}`} aria-hidden="true">
        <span />
      </span>
    </button>
  );
}

export function CutLinePresetButton({ kind, label, disabled = false, onClick }: CutLinePresetButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-tooltip={label}
      className="icon-tooltip-button cut-preset-button"
      disabled={disabled}
      onClick={onClick}
    >
      {kind === "all" ? <Square size={15} strokeWidth={2.2} /> : null}
      {kind === "clear" ? <X size={15} strokeWidth={2.4} /> : null}
      {kind === "reset" ? <RotateCcw size={14} strokeWidth={2.3} /> : null}
    </button>
  );
}

export function CutLineStateIndicator({ followsGlobal }: { followsGlobal: boolean }) {
  const label = followsGlobal ? "当前跟随全局设置" : "当前已单独设置";

  return (
    <span
      className={`cut-line-state ${followsGlobal ? "global" : "custom"}`}
      aria-label={label}
      title={label}
      data-tooltip={label}
      role="status"
    />
  );
}
