import { playLoopSound } from "../animations/executionSound";
import { useEffect, useState } from "react";

export default function Timeline({ count, index, seek, disabled, speed, setSpeed, playing, setPlaying }) {
  const [hover, setHover] = useState(null);
  const last = count - 1;
  const end = index === last;
  const locked = disabled || count < 2;
  useEffect(() => {
    if (!playing || locked || end) return;
    const timer = setTimeout(() => {
      seek(index + 1);
      if (index + 1 === last) setPlaying(false);
    }, 1500 / speed);
    return () => clearTimeout(timer);
  }, [index, end, playing, last, locked, speed, seek, setPlaying]);
  function jump(next) {
    setPlaying(false);
    seek(next);
  }
  const label = playing ? "Pause" : end ? "Replay" : "Play";
  return (
    <div className="transport">
      <button onClick={() => jump(0)} aria-label="Reset execution" title="Reset" disabled={locked}>↺</button>
      <button onClick={() => jump(index - 1)} disabled={locked || !index} aria-label="Previous step">←</button>
      <button className="primary" disabled={locked} aria-label={label}
        onClick={() => {
          if (end) seek(0);
          setPlaying(!playing);
        }}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={playing ? "M3 2h4v12H3zM10 2h4v12h-4z" : "M3 1l12 7-12 7z"} />
        </svg>
        {label}
      </button>
      <button onClick={() => { jump(index + 1); playLoopSound(); }} disabled={locked || end} aria-label="Next step">→</button>
      <div className="scrub">
        <input type="range" aria-label="Execution step" min="1" max={count || 1} value={index + 1}
          disabled={locked} aria-valuetext={count ? `Step ${index + 1} of ${count}` : "No execution"}
          style={{ "--progress": (last > 0 ? 100 * index / last : 0) + "%" }}
          onChange={e => jump(Number(e.target.value) - 1)}
          onPointerLeave={() => setHover(null)}
          onPointerMove={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            setHover(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
          }} />
        {!locked && hover !== null && <output style={{ left: hover * 100 + "%" }}>Step {Math.round(hover * last) + 1}</output>}
      </div>
      <span>{count ? `${index + 1} / ${count}` : "Ready"}</span>
      <select aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
        {[0.25, 0.5, 1, 1.5, 2, 4].map(value => <option key={value} value={value}>{value}×</option>)}
      </select>
    </div>
  );
}
