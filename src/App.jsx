import CallStack from "./components/CallStack";
import { useEffect, useMemo, useRef, useState } from "react";
import { executionSteps as fallbackExecutionSteps, initialState as fallbackInitialState } from "./core/mockEngine";
import { animateVariableUpdate } from "./animations/animateVariableUpdate";
import { animateConditionEvaluation } from "./animations/animateConditionEvaluation";
import FlowGraph from "./components/FlowGraph";
import { playLoopSound } from "./animations/executionSound";
/* ============================================================
   STARTER CODE
============================================================ */

const STARTER_CODE = {
  C: `#include <stdio.h>

int main() {
    int evenNum = 20;
    int sum = 0;

    for (int i = 0; i <= 10; i++) {
        sum += evenNum;
        evenNum += 2;
    }

    printf("The sum of even nums from 20 to 40 is: %d", sum);

    return 0;
}`,

  "C++": `#include <iostream>
using namespace std;

int main() {
    int evenNum = 20;
    int sum = 0;

    for (int i = 0; i <= 10; i++) {
        sum += evenNum;
        evenNum += 2;
    }

    cout << "The sum of even nums from 20 to 40 is: "
         << sum << endl;

    return 0;
}`,
};

/* ============================================================
   FLOW NODE HELPERS
============================================================ */

function getFlowNode(flowStep) {
  if (!flowStep) return null;

  // The backend execution step already carries the exact node id
  // produced by flowBuilder.js. Never map this to hardcoded names.
  return flowStep.node ?? null;
}

/* ============================================================
   APP
============================================================ */

function App() {
  /* ============================================================
     LANGUAGE / WORKSPACE
  ============================================================ */

  const [language, setLanguage] = useState(null);
  const [showWorkspace, setShowWorkspace] = useState(false);

  /* ============================================================
     CODE EDITOR
  ============================================================ */

  const [code, setCode] = useState("");

  const [view, setView] = useState("Code");

  /* ============================================================
     BACKEND ANALYSIS
  ============================================================ */

  const [analysisResult, setAnalysisResult] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);

  const textareaRef = useRef(null);
  const lineNumberRef = useRef(null);

  /* ============================================================
     EXECUTION
  ============================================================ */

  const [currentStep, setCurrentStep] = useState(0);

  const [updatedVariable, setUpdatedVariable] =
    useState(null);

  const [animationPhase, setAnimationPhase] =
    useState("idle");



  /*
   * Backend execution is the source of truth after Analyze.
   * The old mock engine remains only as a safe fallback so the
   * visualizer does not become empty before the first analysis.
   */
  const activeExecutionSteps =
    analysisResult?.execution?.length
      ? analysisResult.execution
      : fallbackExecutionSteps;

  const step = activeExecutionSteps[currentStep];

  const previousStep =
    currentStep > 0
      ? activeExecutionSteps[currentStep - 1]
      : null;

  const variables =
    step?.variables && Object.keys(step.variables).length > 0
      ? step.variables
      : fallbackInitialState;

  /* ============================================================
     CODE LINES
  ============================================================ */

  const codeLines = useMemo(() => {
    return code.split("\n").map((text, index) => ({
      number: index + 1,
      text,
    }));
  }, [code]);

  /* ============================================================
     OPEN STARTER PROGRAM
  ============================================================ */

  const openWorkspace = () => {
    setCode(STARTER_CODE[language]);
    setShowWorkspace(true);
  };

  /* ============================================================
     FLOW NODE
  ============================================================ */

  const currentFlowNode =
    getFlowNode(step);

  const previousFlowNode =
    getFlowNode(previousStep);

  /* ============================================================
     CONDITION RESULT
  ============================================================ */

  const conditionResult =
    step?.type === "condition" &&
    typeof step?.result === "boolean"
      ? step.result
      : null;

  /* ============================================================
     ACTIVE FLOW EDGE
  ============================================================ */

  const activeFlowEdge = useMemo(() => {
    if (!analysisResult?.edges?.length) {
      return null;
    }

    if (!previousFlowNode || !currentFlowNode) {
      return null;
    }

    const edge = analysisResult.edges.find(
      (candidate) =>
        candidate.from === previousFlowNode &&
        candidate.to === currentFlowNode
    );

    return edge?.id ?? null;
  }, [
    analysisResult,
    previousFlowNode,
    currentFlowNode,
  ]);

  /* ============================================================
     EXECUTION CHOREOGRAPHY
  ============================================================ */

  useEffect(() => {
    if (!step) return;

    let flowTimer;
    let memoryTimer;
    let settleTimer;

    const frame = requestAnimationFrame(() => {
      setAnimationPhase("code");
      setUpdatedVariable(null);
    });

    flowTimer = setTimeout(() => {
      setAnimationPhase("flow");
    }, 300);

    const isMemoryUpdate =
      step.target &&
      (
        step.type === "compound_assignment" ||
        step.type === "increment" ||
        step.type === "assignment"
      );

    if (isMemoryUpdate) {
      memoryTimer = setTimeout(() => {
        setAnimationPhase("memory");
        setUpdatedVariable(step.target);
      }, 850);
    }

    settleTimer = setTimeout(() => {
      if (isMemoryUpdate) {
        setAnimationPhase("memory");
      } else {
        setAnimationPhase("flow");
      }
    }, 1300);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(flowTimer);
      clearTimeout(memoryTimer);
      clearTimeout(settleTimer);
    };
  }, [currentStep, step]);

  /* ============================================================
     EXISTING ANIMATION ENGINE
  ============================================================ */

  useEffect(() => {
    if (!step) return;

    if (
      step.target &&
      (
        step.type === "compound_assignment" ||
        step.type === "increment" ||
        step.type === "assignment"
      )
    ) {
      animateVariableUpdate({
        sourceSelector:
          "[data-operation]",

        targetSelector:
          `[data-memory="${step.target}"]`,

        before: step.before,
        after: step.after,
      });
    }

    if (step.type === "condition") {
      animateConditionEvaluation({
        conditionSelector:
          "[data-condition]",

        result: step.result,
      });
    }
  }, [currentStep, step]);

  /* ============================================================
     CODE EDITOR SCROLL SYNC
  ============================================================ */

  useEffect(() => {
    const editor = textareaRef.current;
    if (!editor || !step?.line) return;
    const top = (step.line - 1) * 28;
    if (top < editor.scrollTop || top + 60 > editor.scrollTop + editor.clientHeight) {
      editor.scrollTop = Math.max(0, top - editor.clientHeight / 3);
    }
  }, [step]);

  const handleCodeScroll = () => {
    if (!textareaRef.current) return;
    if (!lineNumberRef.current) return;

    lineNumberRef.current.scrollTop =
      textareaRef.current.scrollTop;
  };

  /* ============================================================
     ANALYZE CODE
  ============================================================ */

  const analyzeCode = async () => {
    if (!code.trim() || !language || isAnalyzing) return;

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const backendLanguage =
        language === "C++" ? "cpp" : "c";

      const response = await fetch(
        "http://localhost:5000/api/analyze",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            language: backendLanguage,
            code,
          }),
        }
      );

      let data = null;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          "The backend returned an invalid response."
        );
      }

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.message ||
            data?.error ||
            `Analysis failed (${response.status}).`
        );
      }

      if (
        !Array.isArray(data.execution) ||
        !Array.isArray(data.nodes) ||
        !Array.isArray(data.edges)
      ) {
        throw new Error(
          "The backend response is missing execution, nodes, or edges."
        );
      }

      /*
       * Keep the backend format intact, but guarantee that every
       * execution item has a stable id for React/animation use.
       */
      const normalizedExecution =
        data.execution.map((executionStep, index) => ({
          ...executionStep,
          id:
            executionStep.id ??
            executionStep.node ??
            `backend-step-${index}`,
          step:
            executionStep.step ?? index,
        }));

      setAnalysisResult({
        ...data,
        execution: normalizedExecution,
      });

      setView("Flow");
      setCurrentStep(0);
      setUpdatedVariable(null);
      setAnimationPhase("idle");

    } catch (error) {
      console.error("C·FLOW analysis error:", error);

      setAnalysisError(
        error?.message ||
          "Could not connect to the analysis backend."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  /* ============================================================
     EXECUTION CONTROLS
  ============================================================ */

  const goForward = () => {
    if (
      currentStep >=
      activeExecutionSteps.length - 1
    ) {
      return;
    }

    playLoopSound();

    setCurrentStep((current) =>
      Math.min(
        current + 1,
        activeExecutionSteps.length - 1
      )
    );
  };

  const goBack = () => {
    setCurrentStep((current) =>
      Math.max(current - 1, 0)
    );
  };

  const reset = () => {
    setCurrentStep(0);
    setUpdatedVariable(null);
    setAnimationPhase("idle");

  };

  const isAtEnd =
    currentStep ===
    activeExecutionSteps.length - 1;

  const isAtStart =
    currentStep === 0;

  /* ============================================================
     MEMORY CARD
  ============================================================ */

  const MemoryCard = ({
    name,
    value,
    type = "int",
  }) => {
    const isUpdated =
      updatedVariable === name &&
      animationPhase === "memory";

    return (
      <div
        data-memory={name}
        className={`
          relative
          overflow-visible
          border-2
          border-[#171717]
          px-4
          py-3.5
          transition-all
          duration-500
          ease-out

          ${
            isUpdated
              ? "translate-x-1 bg-[#FFE3A3] shadow-[7px_7px_0_#171717]"
              : "bg-white shadow-[3px_3px_0_#171717]"
          }
        `}
      >
        {isUpdated && <small className="change">Updated</small>}

        <div
          className="
            text-[11px]
            uppercase
            tracking-wider
            opacity-50
          "
        >
          {type}
        </div>

        <div
          className="
            mt-2.5
            flex
            items-end
            justify-between
            gap-4
          "
        >
          <span
            className="
              font-mono
              text-[15px]
              font-bold
            "
          >
            {name}
          </span>

          <div className="relative">
            {isUpdated &&
              step?.before !== undefined && (
                <span
                  key={`old-${currentStep}`}
                  className="
                    pointer-events-none
                    absolute
                    right-0
                    top-1/2
                    font-mono
                    text-[24px]
                    font-black
                    opacity-45
                    animate-[oldValueOut_0.45s_ease-out_forwards]
                  "
                >
                  {step.before}
                </span>
              )}

            <span
              data-current-value
              key={`value-${currentStep}`}
              className={`
                relative
                block
                font-mono
                text-[24px]
                font-black
                transition-all
                duration-300

                ${
                  isUpdated
                    ? "scale-110 animate-[newValueIn_0.45s_cubic-bezier(.22,1,.36,1)]"
                    : "scale-100"
                }
              `}
            >
              {value ?? "—"}
            </span>
          </div>
        </div>

        {isUpdated &&
          step?.before !== undefined && (
            <div
              key={`change-${currentStep}`}
              className="
                mt-1.5
                font-mono
                text-[11px]
                opacity-60
                animate-[changeTextIn_0.35s_ease-out]
              "
            >
              {step.before} → {step.after}
            </div>
          )}

        {isUpdated && (
          <div
            className="
              pointer-events-none
              absolute
              inset-0
              border-2
              border-[#171717]
              opacity-0
              animate-[memoryBorderPulse_0.7s_ease-out]
            "
          />
        )}
      </div>
    );
  };

  /* ============================================================
     LANGUAGE SELECTION
  ============================================================ */

  if (!showWorkspace) {
    return (
      <main className="start">
        <div className="eyebrow">New workspace</div>
        <h1>Choose a language</h1>
        <p>Start with a loop example or paste your own program into the editor.</p>
        <div className="choices">
          {["C", "C++"].map((name) => (
            <button key={name} aria-pressed={language === name} onClick={() => setLanguage(name)}>
              <strong>{name}</strong>
              <span>{name === "C" ? "main.c" : "main.cpp"}</span>
              <i aria-hidden="true">{language === name && "✓"}</i>
            </button>
          ))}
        </div>
        <button className="primary" disabled={!language} onClick={openWorkspace}>
          Open workspace →
        </button>
      </main>
    );
  }

  const count = activeExecutionSteps.length;
  const panels = ["Code", "Flow", "Memory"];
  return (
    <div className="studio">
      <nav aria-label="Workspace panels">
        {panels.map((panel) => (
          <button key={panel} aria-pressed={view === panel} onClick={() => setView(panel)}>{panel}</button>
        ))}
      </nav>
      <main data-view={view} data-phase={animationPhase}>
        <section className="editor">
          <h2><strong>{language === "C" ? "main.c" : "main.cpp"}</strong>{codeLines.length} lines</h2>
          <div className="source">
            <div ref={lineNumberRef} aria-hidden="true">
              {codeLines.map(({number}) => (
                <div key={number} className={step?.line === number ? "current" : ""}>{number}</div>
              ))}
            </div>
            <textarea ref={textareaRef} value={code} readOnly={isAnalyzing}
              onChange={(event) => {
                setCode(event.target.value);
                setAnalysisResult(null);
                setAnimationPhase("idle");
                setUpdatedVariable(null);
                setCurrentStep(0);
                setAnalysisError(null);
              }}
              onScroll={handleCodeScroll} spellCheck={false} wrap="off" aria-label="C or C++ code editor" />
          </div>
          {analysisError && <p role="alert">{analysisError}</p>}
          <div className="run">
            <button className="primary" onClick={analyzeCode} disabled={!code.trim() || isAnalyzing}>
              {isAnalyzing ? "Analyzing…" : "Analyze & Visualize →"}
            </button>
          </div>
        </section>
        <section className="graph">
          <h2><strong>Control flow</strong>{count ? "Step " + (currentStep + 1) : "Flowchart"}</h2>
          <div className="canvas">
            {analysisResult?.nodes?.length ? (
              <FlowGraph nodes={analysisResult.nodes} edges={analysisResult.edges}
                activeNode={currentFlowNode} activeEdge={activeFlowEdge} conditionResult={conditionResult} />
            ) : (
              <div className="placeholder">
                <svg width="124" height="94" viewBox="0 0 124 94" aria-hidden="true">
                  <path d="M62 24v16M62 40H23v30M62 40h39v30" fill="none" stroke="currentColor" strokeWidth="2"/>
                  <g fill="var(--tint)" stroke="currentColor" strokeWidth="2">
                    <rect x="41" y="2" width="42" height="22" rx="11"/>
                    <rect x="2" y="69" width="42" height="22" rx="6"/>
                    <rect x="80" y="69" width="42" height="22" rx="6"/>
                    <path d="M62 27l14 13-14 13-14-13z"/>
                  </g>
                </svg>
                <strong>{isAnalyzing ? "Building flowchart…" : "Trace your program"}</strong>
                Analyze your code to see the path through each branch.
              </div>
            )}
          </div>
        </section>
        <section className="memory">
          <h2><strong>Memory</strong></h2>
          <CallStack />
          <div className="values">
            {Object.entries(variables).map(([name, value]) => (
              <MemoryCard key={name} name={name} value={value} />
            ))}
            {!Object.keys(variables).length && (
              <div className="placeholder"><b>{"{ }"}</b><strong>No variables yet</strong>
                Values appear here as each variable is declared.
              </div>
            )}
          </div>
        </section>
      </main>
      <footer>
        <div className="transport">
          <button onClick={reset} aria-label="Reset execution" disabled={!count}>↺</button>
          <button onClick={goBack} disabled={isAtStart} aria-label="Go to previous execution step">← Back</button>
          <button className="primary" onClick={goForward} disabled={!count || isAtEnd} aria-label="Go to next execution step">Next →</button>
          <progress aria-label="Execution progress" value={count ? currentStep + 1 : 0} max={count || 1} />
          <span>{count ? (currentStep + 1) + " / " + count : "Ready"}</span>
        </div>
        <p aria-live="polite">{step?.explanation || (count ? step.type : "Analyze your code to start stepping through it.")}</p>
      </footer>
      <style>
        {`

          @keyframes oldValueOut {
            0% {
              opacity: 0.45;
              transform:
                translateY(0);
            }

            100% {
              opacity: 0;
              transform:
                translateY(-13px);
            }
          }

          @keyframes newValueIn {
            0% {
              opacity: 0;
              transform:
                translateY(13px)
                scale(0.9);
            }

            100% {
              opacity: 1;
              transform:
                translateY(0)
                scale(1.1);
            }
          }

          @keyframes changeTextIn {
            0% {
              opacity: 0;
              transform:
                translateY(-4px);
            }

            100% {
              opacity: 0.6;
              transform:
                translateY(0);
            }
          }

          @keyframes memoryBorderPulse {
            0% {
              opacity: 0;
              transform:
                scale(1);
            }

            30% {
              opacity: 0.8;
              transform:
                scale(1.015);
            }

            100% {
              opacity: 0;
              transform:
                scale(1.035);
            }
          }

        `}
      </style>
    </div>
  );
}

export default App;
