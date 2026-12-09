import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

const STORAGE_KEY = "cflow-theme";
const READING_MODE_KEY = "cflow-reading-mode";
const THEME_CLASSES = ["stone", "moss", "mist", "clay", "dusk", "sakura", "ink"];
const THEMES = [
  { id: "stone", name: "Stone", color: "#E3D9CC", ink: "#292724" },
  { id: "moss", name: "Moss", color: "#AEBFA5", ink: "#253025" },
  { id: "mist", name: "Mist", color: "#C9CED0", ink: "#283033" },
  { id: "clay", name: "Clay", color: "#D5BA99", ink: "#352B25" },
  { id: "dusk", name: "Dusk", color: "#B9B1CC", ink: "#302B38" },
  { id: "sakura", name: "Sakura", color: "#D8B8AA", ink: "#392D31" },
  { id: "ink", name: "Ink", color: "#85837D", ink: "#000000" },
];

function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return THEMES.some((item) => item.id === stored) ? stored : "stone";
  } catch {
    return "stone";
  }
}

function readStoredReadingMode() {
  try {
    return window.localStorage.getItem(READING_MODE_KEY) === "on";
  } catch {
    return false;
  }
}

function applyTheme(themeId) {
  const root = document.getElementById("root");
  const elements = [root, document.documentElement, document.body].filter(Boolean);
  elements.forEach((element) => {
    THEME_CLASSES.forEach((id) => element.classList.remove(`cflow-theme-${id}`));
    element.classList.remove("cflow-dark");
    element.classList.add(`cflow-theme-${themeId}`);
  });
}

function applyReadingMode(enabled) {
  const root = document.getElementById("root");
  const elements = [root, document.documentElement, document.body].filter(Boolean);
  elements.forEach((element) => element.classList.toggle("cflow-reading-mode", enabled));
}

function themeMeta(id) {
  return THEMES.find((item) => item.id === id) ?? THEMES[0];
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(readStoredTheme);
  const [readingMode, setReadingMode] = useState(readStoredReadingMode);
  const [transition, setTransition] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const timelineRef = useRef(null);
  const pickerRef = useRef(null);

  useEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => { applyReadingMode(readingMode); }, [readingMode]);
  useEffect(() => () => timelineRef.current?.kill(), []);

  useEffect(() => {
    if (!pickerOpen || !pickerRef.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(pickerRef.current,
      { autoAlpha: 0, y: -10, scale: 0.97, transformOrigin: "top right" },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out" }
    );
  }, [pickerOpen]);

  const toggleReadingMode = () => {
    const next = !readingMode;
    setReadingMode(next);
    applyReadingMode(next);
    try { window.localStorage.setItem(READING_MODE_KEY, next ? "on" : "off"); } catch {}
  };

  const animateThemeChange = (nextTheme) => {
    if (transition || nextTheme === theme) return;
    setPickerOpen(false);
    setTransition(true);
    try { window.localStorage.setItem(STORAGE_KEY, nextTheme); } catch {}

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      applyTheme(nextTheme); setTheme(nextTheme); setTransition(false); return;
    }

    const commit = () => { applyTheme(nextTheme); setTheme(nextTheme); };
    if (typeof document.startViewTransition === "function") {
      const view = document.startViewTransition(commit);
      view.finished.catch(() => {}).finally(() => setTransition(false));
      return;
    }
    const root = document.getElementById("root");
    if (!root) { commit(); setTransition(false); return; }
    timelineRef.current?.kill();
    timelineRef.current = gsap.timeline({
      onComplete: () => { gsap.set(root, { clearProps: "opacity" }); setTransition(false); },
    }).to(root, { opacity: 0.55, duration: 0.18, ease: "power2.inOut" })
      .call(commit)
      .to(root, { opacity: 1, duration: 0.42, ease: "power2.out" });
  };

  const [mount, setMount] = useState(null);
  useEffect(() => {
    const sync = () => setMount(document.querySelector("[data-theme-controls]"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.getElementById("root"), { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  const current = themeMeta(theme);
  const controls = (
    <div className="cflow-inline-controls">
      <div className="cflow-reading-control">
        <button
          type="button"
          className={`cflow-reading-button ${readingMode ? "is-active" : ""}`}
          onClick={toggleReadingMode}
          aria-label={readingMode ? "Turn off reading mode" : "Turn on reading mode"}
          aria-pressed={readingMode}
          title={readingMode ? "Reading mode on" : "Reading mode"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9 18h6M10 21h4M8.4 14.7A6.5 6.5 0 1 1 15.6 14.7c-.9.8-1.6 1.7-1.8 3.3h-3.6c-.2-1.6-.9-2.5-1.8-3.3Z" />
            <path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M19.1 4.9l-1.4 1.4M20 12h2" />
          </svg>
          <span className="sr-only">Reading mode</span>
        </button>
      </div>

      <div className="cflow-theme-control">
        <button type="button" className="cflow-theme-palette-button" onClick={() => setPickerOpen((open) => !open)} aria-label={`Choose C·FLOW theme. Current theme: ${current.name}`} aria-expanded={pickerOpen} disabled={transition}>
          <span className="cflow-theme-palette-label">THEME</span>
          <span className="sr-only">{current.name} theme</span>
        </button>
      </div>
      {pickerOpen && !transition && (
        <div ref={pickerRef} className="cflow-theme-picker" role="dialog" aria-label="C·FLOW themes">
          <div className="cflow-theme-picker__title">Themes</div>
          <div className="cflow-theme-picker__grid">
            {THEMES.map((item) => (
              <button key={item.id} type="button" className={`cflow-theme-swatch ${theme === item.id ? "is-active" : ""}`} onClick={() => animateThemeChange(item.id)} aria-label={`Use ${item.name} theme`} aria-pressed={theme === item.id}>
                <span className="cflow-theme-swatch__dot" style={{ background: item.color }} /><span className="cflow-theme-swatch__name">{item.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
  return mount ? createPortal(controls, mount) : controls;
}
