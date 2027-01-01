import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api.js";
import "monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js";
import "monaco-editor/esm/vs/editor/contrib/find/browser/findController.js";
import "monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js";
import "monaco-editor/esm/vs/editor/contrib/linesOperations/browser/linesOperations.js";
import "monaco-editor/esm/vs/editor/contrib/comment/browser/comment.js";
import Worker from "monaco-editor/esm/vs/editor/editor.worker.js?worker";

self.MonacoEnvironment = { getWorker: () => new Worker() };

monaco.editor.defineTheme("flow-black", {
  base: "vs-dark",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "BEACFF" },
    { token: "string", foreground: "90E6C2" },
    { token: "number", foreground: "FFC189" },
    { token: "comment", foreground: "9399A8" },
  ],
  colors: {
    "editor.background": "#111216",
    "editor.foreground": "#E1E4F1",
    "editorLineNumber.foreground": "#85899C",
    "editor.lineHighlightBackground": "#191B22",
    "editor.selectionBackground": "#463C76",
  },
});

export default function SourceEditor({ initialCode, language, line, readOnly, onEdit }) {
  const host = useRef(null);
  const instance = useRef(null);
  const marker = useRef(null);
  useEffect(() => {
    const theme = () => document.documentElement.classList.contains("cflow-theme-ink") ? "flow-black" : "vs";
    const editor = monaco.editor.create(host.current, {
      value: initialCode, language: language === "C" ? "c" : "cpp",
      ariaLabel: "C or C++ code editor", theme: theme(),
      automaticLayout: true, minimap: { enabled: false }, scrollBeyondLastLine: false,
      lineNumbersMinChars: 3, fontSize: 14, lineHeight: 25, tabSize: 4,
      padding: { top: 14, bottom: 14 }, folding: false, fixedOverflowWidgets: true,
      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
      overviewRulerLanes: 0, hideCursorInOverviewRuler: true,
    });
    instance.current = editor;
    marker.current = editor.createDecorationsCollection();
    const subscription = editor.onDidChangeModelContent(() => onEdit(editor.getValue()));
    const observer = new MutationObserver(() => monaco.editor.setTheme(theme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      observer.disconnect();
      subscription.dispose();
      editor.dispose();
    };
  }, [initialCode, language, onEdit]);
  useEffect(() => { instance.current.updateOptions({ readOnly }); }, [readOnly]);
  useEffect(() => {
    if (!line) return marker.current.clear();
    marker.current.set([{
      range: new monaco.Range(line, 1, line, 1),
      options: { isWholeLine: true, className: "trace-line", linesDecorationsClassName: "trace-edge" },
    }]);
    instance.current.revealLineInCenterIfOutsideViewport(line);
  }, [line]);
  return <div className="source" ref={host} />;
}
