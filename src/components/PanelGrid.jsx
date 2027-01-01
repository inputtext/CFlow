import { useRef, useState } from "react";

const defaults = [36, 76];
const storageKey = "cflow:panel-splits";
function readSplits() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length === 2 && saved.every(Number.isFinite) &&
        saved[0] >= 24 && saved[1] <= 81 && saved[1] - saved[0] >= 26) return saved;
  } catch { /* Default layout when storage is unavailable. */ }
  return defaults;
}

export default function PanelGrid({ children, view, phase }) {
  const [splits, setSplits] = useState(readSplits);
  const grid = useRef(null);
  function update(next) {
    setSplits(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Session only. */ }
  }
  function divider(i) {
    const min = i ? splits[0] + 26 : 24;
    const max = i ? 81 : splits[1] - 26;
    function move(value) {
      const next = [...splits];
      next[i] = Math.max(min, Math.min(max, Math.round(value)));
      update(next);
    }
    return (
      <div className="divider" role="separator" tabIndex={0} aria-orientation="vertical"
        aria-label={i ? "Resize flow and memory" : "Resize editor and flow"}
        title="Drag or use arrow keys to resize. Double-click to reset."
        aria-valuenow={splits[i]} aria-valuemin={min} aria-valuemax={max}
        onDoubleClick={() => update(defaults)}
        onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={event => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const rect = grid.current.getBoundingClientRect();
          move(100 * (event.clientX - rect.left) / rect.width);
        }}
        onKeyDown={event => {
          if (event.key === "Enter") update(defaults);
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(splits[i] + (event.key === "ArrowLeft" ? -2 : 2));
          }
        }} />
    );
  }
  const [left, right] = splits;
  return (
    <main ref={grid} data-view={view} data-phase={phase}
      style={{ "--columns": `${left}fr 14px ${right-left}fr 14px ${100-right}fr` }}>
      {children[0]}{divider(0)}{children[1]}{divider(1)}{children[2]}
    </main>
  );
}
