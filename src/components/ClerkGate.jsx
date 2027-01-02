import ViewPicker from "./ViewPicker"
import { useState } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/react";
import ThemeToggle from "./ThemeToggle";

const trace = [
  [2, "3", "—", "Create x and give it the value 3."],
  [3, "3", "6", "Multiply x by 2 and store the result in y."],
  [4, "3", "6", "6 is greater than 4, so enter the branch."],
  [5, "3", "6", "Return 6 from main."],
];

function Waves() {
  return (
    <svg className="waves" aria-hidden="true" viewBox="0 0 1440 520" preserveAspectRatio="none">
      <defs>
        <linearGradient id="ribbon">
          <stop stopColor="#5859ff"/>
          <stop offset=".24" stopColor="#ae81ff"/>
          <stop offset=".5" stopColor="#5643f5"/>
          <stop offset=".77" stopColor="#7962ff"/>
          <stop offset="1" stopColor="#58caff"/>
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#ribbon)" strokeWidth=".9">
        {Array.from({length: 64}, (_, i) => (
          <path key={i} opacity={0.13 + i / 210}
            d={`M-20 ${94+i*3.7} C230 ${450-i*5.1} 290 ${205+i*4.6} 682 424 S1050 ${195-i*1.4} 1460 ${230+i*3.8}`}/>
        ))}
      </g>
    </svg>
  );
}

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
    <section className="demo" id="example" tabIndex={-1} aria-label="Interactive C example">
      <div className="demo-panes">
        <div>
          <div className="file"><strong>main.c</strong><span>Line {line}</span></div>
          <code>{source.map((content, n) => (
            <span key={n} aria-current={line === n + 1 ? "step" : undefined}>
              <small>{n + 1}</small>{content}
            </span>
          ))}</code>
        </div>
        <div className="path-preview">
          <div className="file"><strong>Control flow</strong></div>
          <ol>
            {["x = 3", "y = x * 2", "y > 4", "return y"].map((text, n) => (
              <li key={text} aria-current={n === index ? "step" : undefined}>{text}</li>
            ))}
          </ol>
        </div>
        <div className="registers">
          <div className="file"><strong>Memory</strong></div>
          <div><small>int</small> x <b>{x}</b></div>
          <div><small>int</small> y <b key={y}>{y}</b></div>
        </div>
      </div>
      <div className="transport">
        <span>Step {index + 1} / {trace.length}</span>
        <p aria-live="polite">{explanation}</p>
        <button disabled={!index} onClick={() => setIndex(index - 1)} aria-label="Previous example step">←</button>
        <button onClick={() => setIndex((index + 1) % trace.length)}>
          {index === trace.length - 1 ? "Restart ↺" : "Next step →"}
        </button>
      </div>
    </section>
  );
}

export default function ClerkGate({ children }) {
  const preview = new URLSearchParams(location.search).get("view") === "black";
  return (
    <>
      <header className="bar">
        <a href="/" className="brand" aria-label="C·FLOW home"><img src="/favicon.svg" alt="" />C·FLOW</a>
        <Show when="signed-out">
          <ViewPicker />
          <SignInButton><button>Sign in</button></SignInButton>
          <SignUpButton><button className="join">Get started ↗</button></SignUpButton>
        </Show>
        <Show when="signed-in">
          {preview ? <ViewPicker /> : <ThemeToggle />}
          <UserButton />
        </Show>
      </header>
      {!preview && <Show when="signed-in">{children}</Show>}
      <Show when="signed-out" fallback={preview ? <BlackLanding /> : null}><BlackLanding /></Show>
    </>
  );
}

function BlackLanding() {
  return (
        <main className="intro">
          <Waves />
          <div className="hero">
            <div className="eyebrow">C / C++ execution visualizer</div>
            <h1>See your code <em>run.</em></h1>
            <p>Step through C and C++ line by line. Follow every branch and watch variables change in memory.</p>
            <div className="actions">
              <Show when="signed-out"><SignUpButton><button>Open workspace ↗</button></SignUpButton></Show>
              <Show when="signed-in"><a href="/">Open workspace ↗</a></Show>
              <a href="#example">Try the example ↓</a>
            </div>
          </div>
          <Example />
        </main>
  );
}
