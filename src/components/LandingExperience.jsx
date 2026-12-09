import { useEffect, useRef, useState } from 'react';
import './landing-experience.css';

const steps = [
  { number: '01', title: 'Write your code', description: 'Start with C or C++. Bring your own snippet and make every line count.', tone: 'blue', glyph: '{ }', detail: 'int total = 0;' },
  { number: '02', title: 'Trace the logic', description: 'Follow decisions and loops through an interactive control-flow graph.', tone: 'lime', glyph: '↗', detail: 'if (total > 0)' },
  { number: '03', title: 'See what changes', description: 'Watch variables, execution state and memory update as you step.', tone: 'peach', glyph: '↔', detail: 'total → 42' },
];

function Arrow() {
  return <span aria-hidden="true" className="landing-arrow">↗</span>;
}

function Cursor({ className, label, symbol = '↗' }) {
  return <div className={`landing-cursor ${className}`} aria-hidden="true"><span>{symbol}</span><b>{label}</b></div>;
}

function MiniFlow() {
  const [active, setActive] = useState(1);
  const nodes = ['Start', 'Check i < 5', 'Update sum', 'Done'];
  return <div className="landing-flow-board" aria-label="Interactive sample execution flow">
    <div className="landing-flow-top"><span className="landing-live-dot"/> LIVE EXECUTION <span>STEP {String(active + 1).padStart(2, '0')} / 04</span></div>
    <div className="landing-flow-track">{nodes.map((node, i) => <div className="landing-flow-unit" key={node}>
      <button type="button" aria-pressed={i===active} className={`landing-flow-node ${i === active ? 'is-current' : ''} ${i < active ? 'is-past' : ''}`} onClick={()=>setActive(i)}>{node}</button>
      {i < nodes.length-1 && <span className={`landing-flow-connector ${i < active ? 'is-active' : ''}`}>↓</span>}
    </div>)}</div>
    <div className="landing-flow-foot"><span>CLICK A NODE TO EXPLORE</span><button type="button" onClick={() => setActive((active + 1) % nodes.length)}>Next step <span>→</span></button></div>
  </div>;
}

export default function LandingExperience({ onLaunch, language, onSelectLanguage }) {
  const rootRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pointer, setPointer] = useState({x:0,y:0});

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const nodes = root.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if(entry.isIntersecting){ entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -35px 0px' });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const launch = (selected = language) => {
    const target = selected || 'C';
    onSelectLanguage(target);
    onLaunch();
  };

  return <div ref={rootRef} className="cflow-landing" onMouseMove={(e)=>{
    if(e.target.closest('.landing-hero')) {
      const r=e.currentTarget.getBoundingClientRect();
      setPointer({x:(e.clientX-r.left-r.width/2)/r.width,y:(e.clientY-r.top-250)/Math.max(r.height,1)});
    }
  }}>
    <section className="landing-hero" id="home">
      <div className="landing-hero-noise" aria-hidden="true"/>
      <nav className="landing-nav" aria-label="Landing navigation">
        <a href="#home" className="landing-brand" aria-label="C Flow home"><span className="landing-brand-icon">C<span>↗</span></span><strong>C·FLOW</strong></a>
        <div className={`landing-nav-links ${menuOpen ? 'is-open' : ''}`}>
          <a href="#how-it-works" onClick={()=>setMenuOpen(false)}>How it works</a><a href="#features" onClick={()=>setMenuOpen(false)}>Features</a><a href="#explore" onClick={()=>setMenuOpen(false)}>Explore</a>
        </div>
        <div className="landing-nav-actions"><span className="landing-nav-state"><i/> Interactive debugger</span><button type="button" className="landing-nav-cta" onClick={()=>launch()}>Open studio <span>↗</span></button></div>
        <button type="button" className="landing-menu" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?'✕':'☰'}</button>
      </nav>
      <div className="landing-hero-content">
        <div className="landing-eyebrow"><span className="landing-eyebrow-star">✳</span> THE INTERACTIVE C / C++ VISUALIZER <span className="landing-eyebrow-end">/ 2026</span></div>
        <div className="landing-title-wrap"><h1>Don't just <span className="landing-underlined">run</span> code.<br/><span className="landing-title-indent">Watch it <span className="landing-highlight">flow<Arrow/></span>.</span></h1>
          <Cursor className="cursor-lime" label="control flow"/><Cursor className="cursor-blue" label="variables"/><Cursor className="cursor-peach" label="your next step"/>
          <span className="landing-scribble scribble-a" aria-hidden="true">✳</span><span className="landing-scribble scribble-b" aria-hidden="true">✴</span>
        </div>
        <p className="landing-hero-description">Every loop has a story. Every variable has a journey. Turn the invisible logic of C and C++ into something you can actually see.</p>
        <div className="landing-hero-buttons"><button type="button" className="landing-primary-button" onClick={()=>launch()}>Start visualizing <span className="landing-button-arrow">↗</span></button><a href="#how-it-works" className="landing-text-link">See how it works <span>↘</span></a></div>
        <div className="landing-tech-pills"><span><i className="landing-dot-blue"/> C language</span><span><i className="landing-dot-peach"/> C++</span><span><i className="landing-dot-green"/> Step-by-step</span></div>
      </div>
      <div className="landing-hero-visual" style={{'--parallax-x':`${pointer.x*14}px`,'--parallax-y':`${pointer.y*7}px`}} aria-hidden="true">
        <div className="landing-floating-card landing-card-code"><span className="landing-card-label">01 / YOUR CODE</span><code><em>for</em> (int i = 0; i &lt; 5; i++) {'{'}<br/> &nbsp;sum += i;<br/>{'}'}</code><span className="landing-card-footer">main.c <span>● ● ●</span></span></div>
        <div className="landing-floating-arrow arrow-one">↘</div>
        <div className="landing-floating-card landing-card-decision"><span className="landing-card-label">02 / EXECUTION</span><span className="landing-diamond"><b>i &lt; 5?</b></span><span className="landing-yes">true → continue</span></div>
        <div className="landing-floating-arrow arrow-two">↙</div>
        <div className="landing-floating-card landing-card-memory"><span className="landing-card-label">03 / MEMORY</span><span className="landing-memory-row">sum <b>10</b></span><span className="landing-memory-up">↗ updated!</span></div>
      </div>
      <a href="#how-it-works" className="landing-scroll-cue">SCROLL TO EXPLORE <span>↓</span></a>
      <div className="landing-wave" aria-hidden="true"/>
    </section>
    <main>
      <section className="landing-intro landing-section" id="how-it-works"><div className="landing-section-top" data-reveal><span className="landing-section-kicker">/ 01 — HOW IT WORKS</span><span className="landing-tiny-star">✳</span></div><div className="landing-intro-heading" data-reveal><h2>From <span className="landing-underline-blue">confused</span><br/>to <span className="landing-highlight-mini">“ohhh, I get it.”</span></h2><p>Stop guessing what your code is doing. See the exact path your program takes, one meaningful step at a time.</p></div><div className="landing-steps">{steps.map((s,i)=><div key={s.number} className={`landing-step-card step-${s.tone}`} data-reveal><div className="landing-step-head"><span>{s.number} / 03</span><span className="landing-step-glyph">{s.glyph}</span></div><div className="landing-step-illustration"><code>{s.detail}</code><span className="landing-step-arrow">↗</span></div><h3>{s.title}</h3><p>{s.description}</p>{i < steps.length-1 && <span className="landing-between-arrow" aria-hidden="true">➜</span>}</div>)}</div></section>
      <section className="landing-showcase landing-section" id="features"><div className="landing-section-top" data-reveal><span className="landing-section-kicker">/ 02 — LOOK UNDER THE HOOD</span><span>BUILT FOR CURIOUS MINDS</span></div><div className="landing-showcase-heading" data-reveal><h2>See the logic.<br/><span>Feel the click.</span> <span className="landing-starburst">✳</span></h2><p>Your code isn't a black box. See every branch, update and execution state unfold as you move through the program.</p></div><div className="landing-showcase-grid"><div className="landing-interactive-demo" data-reveal><MiniFlow/></div><div className="landing-feature-stack"><div className="landing-feature-card landing-feature-yellow" data-reveal><div className="landing-feature-top"><span>01 / CONTROL FLOW</span><b>↗</b></div><div className="landing-feature-main"><h3>Follow every<br/>turn.</h3><p>Loops, branches and conditions—mapped into a path you can explore.</p></div><span className="landing-card-doodle">↪</span></div><div className="landing-feature-card landing-feature-green" data-reveal><div className="landing-feature-top"><span>02 / LIVE VARIABLES</span><b>✳</b></div><div className="landing-feature-main"><h3>Nothing gets<br/>lost.</h3><p>Watch values change as the code executes. No more mental gymnastics.</p></div><div className="landing-var-mini"><span>counter</span><span>04 <b>→</b> 05</span></div></div></div></div></section>
      <section className="landing-stats landing-section"><div className="landing-section-top" data-reveal><span className="landing-section-kicker">/ 03 — THE BIG PICTURE</span><span>MADE TO MAKE IT CLICK</span></div><div className="landing-stats-header" data-reveal><h2>Less staring.<br/>More <span>understanding.</span></h2><p>Designed for the moments when reading the code just isn't enough.</p></div><div className="landing-stats-grid"><div className="landing-stat landing-stat-blue" data-reveal><strong>2<span>↗</span></strong><p>LANGUAGES TO EXPLORE</p><small>C and C++</small></div><div className="landing-stat landing-stat-orange" data-reveal><strong>01<span>✳</span></strong><p>STEP AT A TIME</p><small>Follow execution precisely</small></div><div className="landing-stat landing-stat-yellow" data-reveal><strong>∞<span>↗</span></strong><p>WAYS TO GET CURIOUS</p><small>Explore your own programs</small></div></div></section>
      <section className="landing-cta-section" id="explore"><div className="landing-cta-content" data-reveal><span className="landing-section-kicker">/ YOUR TURN TO EXPLORE</span><h2>Ready to make<br/>code <span>make sense?</span><span className="landing-cta-spark">✳</span></h2><p>Pick your language and get straight into the interactive visualizer.</p><div className="landing-language-choice" role="group" aria-label="Select programming language"><button type="button" className={language === 'C' ? 'selected' : ''} aria-pressed={language==='C'} onClick={()=>onSelectLanguage('C')}>C <span>.c</span></button><button type="button" className={language === 'C++' ? 'selected' : ''} aria-pressed={language==='C++'} onClick={()=>onSelectLanguage('C++')}>C++ <span>.cpp</span></button></div><button type="button" className="landing-primary-button landing-final-button" onClick={()=>launch()}>Launch the studio <span className="landing-button-arrow">↗</span></button></div><div className="landing-cta-orbit" aria-hidden="true"><span>↗</span><span>{'{ }'}</span><span>✳</span></div></section>
    </main>
    <footer className="landing-footer"><a href="#home" className="landing-brand"><span className="landing-brand-icon">C<span>↗</span></span><strong>C·FLOW</strong></a><span>MADE TO SEE CODE DIFFERENTLY.</span><a href="https://github.com/inputtext/CFlow" target="_blank" rel="noreferrer">GITHUB ↗</a></footer>
  </div>;
}
