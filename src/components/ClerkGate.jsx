import { useState } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/react";
import ThemeToggle from "./ThemeToggle";


const trace = [
  [2, "3", "—", "Create x and give it the value 3."],
  [3, "3", "6", "Multiply x by 2 and store the result in y."],
  [4, "3", "6", "6 is greater than 4, so enter the branch."],
  [5, "3", "6", "Return 6 from main."],
];

function Example() {
  const [index, setIndex] = useState(1);
  const [line, x, y, explanation] = trace[index];
  const source = [
    <><b>int</b> <em>main</em>() {"{"}</>,
    <>  <b>int</b> x = <i>3</i>;</>,
    <>  <b>int</b> y = x * <i>2</i>;</>,
    <>  <b>if</b> (y &gt; <i>4</i>) {"{"}</>,
    <>    <b>return</b> y;</>,
    '  }',
    <>  <b>return</b> <i>0</i>;</>,
    '}',
  ];
  return (
    <section className="demo" aria-label="Interactive C example">
      <div className="file"><strong>main.c</strong><span>Interactive example</span></div>
      <code>{source.map((content, n) => (
        <span key={n} aria-current={line === n + 1 ? "step" : undefined}>
          <small>{n + 1}</small>{content}
        </span>
      ))}</code>
      <div className="registers">Memory <span>x <b>{x}</b></span><span>y <b>{y}</b></span></div>
      <p aria-live="polite">{explanation}</p>
      <div className="transport">
        <span>Step {index + 1} / {trace.length}</span>
        <button disabled={!index} onClick={() => setIndex(index - 1)} aria-label="Previous example step">←</button>
        <button onClick={() => setIndex((index + 1) % trace.length)}>
          {index === trace.length - 1 ? "Restart ↺" : "Next step →"}
        </button>
      </div>
    </section>
  );
}

export default function ClerkGate({ children }) {
  return (
    <>
      <header className="bar">
        <a href="/" className="brand" aria-label="C·FLOW home"><img src="/favicon.svg" alt="" />C·FLOW</a>
        <ThemeToggle />
        <Show when="signed-out"><SignInButton><button>Sign in</button></SignInButton></Show>
        <Show when="signed-in"><UserButton /></Show>
      </header>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out">
        <main className="intro">
          <div>
            <div className="eyebrow">C / C++ execution visualizer</div>
            <h1>See how your<br /><em>code runs.</em></h1>
            <p>Step through your program one line at a time. Follow each branch and watch variables change in memory.</p>
            <SignUpButton><button className="primary">Create account →</button></SignUpButton>
          </div>
          <Example />
        </main>
      </Show>
    </>
  );
}
