import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useThemeMode } from '../../shared/theme/ThemeProvider';
import logoLight from './assets/logo-light.svg';
import logoDark from './assets/logo-dark.svg';
import { runLandingEffects } from './landingEffects';
import './landing.css';

const GITHUB_URL = 'https://github.com/JanaMT/kanbot_project';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap';
const ICONS_URL = 'https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/style.css';

/** The landing page only loads its own font and icon set, so the app keeps using Inter and MUI icons. */
function useLandingAssets() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Kanbot, a sprint board with an AI assistant';
    document.documentElement.classList.add('kb-landing-active');
    const links = [FONT_URL, ICONS_URL].map((href) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => {
      document.title = previousTitle;
      document.documentElement.classList.remove('kb-landing-active');
      links.forEach((link) => link.remove());
    };
  }, []);
}

function LandingHeader() {
  const { mode, toggleTheme } = useThemeMode();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header>
      <nav className="nav" aria-label="Main">
        <a className="brand" href="#top" aria-label="Kanbot home">
          <img className="lg lg-light" src={logoLight} alt="Kanbot" />
          <img className="lg lg-dark" src={logoDark} alt="Kanbot" />
        </a>
        <div className="links">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
          <Link className="btn btn-p btn-sm" to="/login">Try the demo</Link>
        </div>
        <button
          type="button"
          className="tbtn"
          onClick={toggleTheme}
          aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          <i className="ph ph-moon i-moon" aria-hidden="true"></i>
          <i className="ph ph-sun i-sun" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          className="menu"
          aria-expanded={menuOpen}
          aria-controls="panel"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span></span>
          <span></span>
        </button>
      </nav>
      <div className={menuOpen ? 'panel open' : 'panel'} id="panel" onClick={(e) => (e.target as HTMLElement).closest('a') && closeMenu()}>
        <a style={{ '--k': 0 } as CSSProperties} href="#how">How it works</a>
        <a style={{ '--k': 1 } as CSSProperties} href="#features">Features</a>
        <a style={{ '--k': 2 } as CSSProperties} href="#faq">FAQ</a>
        <a style={{ '--k': 3 } as CSSProperties} href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
        <Link style={{ '--k': 4 } as CSSProperties} to="/login">Try the demo</Link>
      </div>
    </header>
  );
}

/**
 * Rendered once and never re-rendered: landingEffects animates these nodes directly
 * (drag and drop, typing, counters), so React must not rewrite them.
 */
const LandingSections = memo(function LandingSections() {
  return (
    <>
      <main id="main">
      <section className="hero wrap" id="top">
        <h1 className="h1 grad">Plan sprints.<br />Ship tasks.<br />Let the assistant handle the busywork.</h1>
        <p className="t2">Kanbot is a sprint board for solo developers and small teams. Keep a backlog, run one sprint at a time, drag cards to done, and ask the assistant to draft todos or sum up the sprint.</p>
        <div className="cta">
          <Link className="btn btn-p" to="/login">Try the live demo <i className="ph ph-arrow-right" aria-hidden="true"></i></Link>
          <a className="btn btn-g" href="https://github.com/JanaMT/kanbot_project" target="_blank" rel="noopener"><i className="ph ph-github-logo" aria-hidden="true"></i>View on GitHub</a>
        </div>
        <p className="proof b6"><i className="ph ph-check-circle" aria-hidden="true"></i>No sign up. Your data stays in your browser.</p>
      </section>

      <section className="stage" id="stage" aria-label="Sample board">
        <div className="stage-in">
          <p className="cap muted">Sample sprint with sample data</p>
          <div className="scene">
            <div className="board" id="board">
              <div className="col"><h3>To do <span className="n">2</span></h3>
                <div className="card"><span className="chip c-feat">Feature</span><p className="ct">Add backlog filters</p><p className="cm">KAN-12</p></div>
                <div className="card"><span className="chip c-bug">Bug</span><p className="ct">Fix card overlap on resize</p><p className="cm">KAN-15</p></div></div>
              <div className="col"><h3>In progress <span className="n">2</span></h3>
                <div className="card"><span className="chip c-des">Design</span><p className="ct">Sprint detail page</p><p className="cm">KAN-10</p></div>
                <div className="card"><span className="chip c-ai">AI</span><p className="ct">Draft todos from a sentence</p><p className="cm">KAN-18</p></div></div>
              <div className="col"><h3>Done <span className="n">2</span></h3>
                <div className="card"><span className="chip c-feat">Feature</span><p className="ct">Login and register</p><p className="cm">KAN-3</p></div>
                <div className="card"><span className="chip c-doc">Docs</span><p className="ct">Write the README</p><p className="cm">KAN-5</p></div></div>
            </div>
          </div>
        </div>
      </section>

      <section className="sec" id="how">
        <div className="wrap">
          <h2 className="h3">From a loose list to a finished sprint in three steps</h2>
          <div className="steps">
            <article className="step" data-r style={{ '--d': 0 } as CSSProperties}><span className="k">1</span><h3 className="t2">Fill the backlog</h3><p className="b6 muted">Write todos yourself, or describe a feature in one sentence and let the assistant draft them for you.</p></article>
            <article className="step" data-r style={{ '--d': 1 } as CSSProperties}><span className="k">2</span><h3 className="t2">Start a sprint</h3><p className="b6 muted">Pick the todos that fit, give the sprint a goal and start it. Only one sprint is active at a time, so the board stays focused.</p></article>
            <article className="step" data-r style={{ '--d': 2 } as CSSProperties}><span className="k">3</span><h3 className="t2">Finish and review</h3><p className="b6 muted">Drag cards across the board. When you complete the sprint, unfinished todos are carried over and the assistant writes a summary.</p></article>
          </div>
        </div>
      </section>

      <section className="sec" id="features">
        <div className="wrap">
          <h2 className="h3">Everything a small sprint needs, and nothing else</h2>
          <div className="grid">
            <article className="fc s4" data-r style={{ '--d': 0 } as CSSProperties}>
              <header><i className="ph ph-hand-grabbing" aria-hidden="true"></i><h3 className="h5">Drag cards between columns</h3><p className="b6 muted">The board updates as you drop. Try it here: grab a card and move it.</p></header>
              <div className="vis"><div className="mb" id="mb">
                <div className="mcol"><h4>To do <span className="n">3</span></h4><div className="mc">Add backlog filters</div><div className="mc">Fix card overlap</div><div className="mc" data-demo>Export sprint summary</div></div>
                <div className="mcol"><h4>In progress <span className="n">1</span></h4><div className="mc">Sprint detail page</div></div>
                <div className="mcol"><h4>Done <span className="n">1</span></h4><div className="mc">Login and register</div></div>
              </div></div>
            </article>
            <article className="fc s2" data-r style={{ '--d': 1 } as CSSProperties}>
              <header><i className="ph ph-flag-checkered" aria-hidden="true"></i><h3 className="h5">Sprints with a goal</h3><p className="b6 muted">Start one, watch progress, complete it and carry over what is left.</p></header>
              <div className="vis" id="prog"><div className="big"><b id="pn">0</b><span className="b6 muted">of 7 todos done</span></div><div className="bar"><i id="pb"></i></div><p className="note" style={{ marginTop: 12 }}>Sample data</p></div>
            </article>
            <article className="fc s2" data-r style={{ '--d': 0 } as CSSProperties}>
              <header><i className="ph ph-tag" aria-hidden="true"></i><h3 className="h5">A backlog you can scan</h3><p className="b6 muted">Colored labels and todo keys make a long list readable at a glance.</p></header>
              <div className="vis rows">
                <div className="row">KAN-21 Reset password<span className="chip c-feat">Feature</span></div>
                <div className="row">KAN-22 Chart tooltip<span className="chip c-bug">Bug</span></div>
                <div className="row">KAN-23 Empty state art<span className="chip c-des">Design</span></div>
                <div className="row">KAN-24 API notes<span className="chip c-doc">Docs</span></div>
              </div>
            </article>
            <article className="fc s4" data-r style={{ '--d': 1 } as CSSProperties}>
              <header><i className="ph ph-sparkle" aria-hidden="true"></i><h3 className="h5">An assistant that drafts the todos</h3><p className="b6 muted">Describe a feature and get todos you can edit. It can also plan a sprint, write a summary and answer questions about your board.</p></header>
              <div className="vis chat" id="chat" aria-live="polite">
                <div className="bub u" id="cu"></div>
                <div className="bub a" id="ca" style={{ display: 'none' }}></div>
                <div className="drafts" id="cd"><span>Build the login form</span><span>Validate email and password</span><span>Show errors inline</span><span>Add a logout button</span></div>
                <p className="note">The demo answers with built in rules. The full version can connect to any OpenAI compatible API.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="sec" id="faq">
        <div className="wrap">
          <div className="fcols"><h2 className="h3">Questions people ask before they try it</h2>
          <div className="faq">
            <details data-r style={{ '--d': 0 } as CSSProperties}><summary>Do I need an account?<i className="ph ph-caret-down" aria-hidden="true"></i></summary><p className="b6">No. The demo signs you in as a sample user. You can also create your own account, which is stored only in your browser.</p></details>
            <details id="privacy" data-r style={{ '--d': 1 } as CSSProperties}><summary>Where is my data saved?<i className="ph ph-caret-down" aria-hidden="true"></i></summary><p className="b6">In your browser's local storage, on your device. Nothing is sent to a server. The Reset demo button in the top bar restores the sample data.</p></details>
            <details data-r style={{ '--d': 2 } as CSSProperties}><summary>Is the assistant a real AI model in the demo?<i className="ph ph-caret-down" aria-hidden="true"></i></summary><p className="b6">The demo uses built in rules to draft todos, plan a sprint, write a summary and answer questions about your board. The full version can connect to any OpenAI compatible API.</p></details>
            <details data-r style={{ '--d': 3 } as CSSProperties}><summary>Can more than one sprint be active?<i className="ph ph-caret-down" aria-hidden="true"></i></summary><p className="b6">No. One sprint runs at a time, and planned sprints wait until you start them.</p></details>
            <details data-r style={{ '--d': 4 } as CSSProperties}><summary>What happens to unfinished todos?<i className="ph ph-caret-down" aria-hidden="true"></i></summary><p className="b6">When you complete a sprint, unfinished todos are carried over instead of being deleted.</p></details>
          </div></div>
        </div>
      </section>

      <section className="final wrap">
        <div className="fbox" data-r>
          <div className="fcopy">
            <h2 className="h3 grad">Open the demo and plan a sprint</h2>
            <p className="b3 muted">It takes a few clicks to move a card from the backlog to done.</p>
            <div className="cta" style={{ marginTop: 'var(--s75)' }}><Link className="btn btn-p" to="/login">Try the live demo <i className="ph ph-arrow-right" aria-hidden="true"></i></Link></div>
            <p className="proof b6" style={{ marginTop: 0 }}><i className="ph ph-check-circle" aria-hidden="true"></i>No sign up. Reset the data whenever you like.</p>
          </div>
          <svg className="bot" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill="#4F46E5"/>
      <g className="arm-l"><rect x="78" y="232" width="44" height="88" rx="16" fill="#fff"/></g>
      <g className="arm-r"><rect x="390" y="232" width="44" height="88" rx="16" fill="#fff"/></g>
      <rect x="248" y="100" width="16" height="60" rx="8" fill="#fff"/>
      <circle className="ball" cx="256" cy="94" r="26" fill="#22C55E"/>
      <rect x="104" y="148" width="304" height="252" rx="68" fill="#fff"/>
      <rect x="144" y="190" width="224" height="168" rx="40" fill="#4F46E5"/>
      <rect className="q1" x="176" y="220" width="40" height="108" rx="12" fill="#fff"/>
      <rect className="q2" x="236" y="220" width="40" height="76" rx="12" fill="#fff"/>
      <rect className="q3" x="296" y="220" width="40" height="46" rx="12" fill="#22C55E"/>
      </svg>
        </div>
      </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="fg">
            <div><a className="brand" href="#top" aria-label="Kanbot home"><img className="lg lg-light" src={logoLight} alt="Kanbot" /><img className="lg lg-dark" src={logoDark} alt="Kanbot" /></a><p className="b6 muted" style={{ marginTop: 12, maxWidth: 280 }}>A sprint board with an AI assistant, built by Jana.</p></div>
            <div><h2>Product</h2><ul><li><a href="#how">How it works</a></li><li><a href="#features">Features</a></li><li><a href="#faq">FAQ</a></li></ul></div>
            <div><h2>Project</h2><ul><li><Link to="/login">Live demo</Link></li><li><a href="https://github.com/JanaMT/kanbot_project" target="_blank" rel="noopener">GitHub repository</a></li><li><a href="https://github.com/JanaMT/kanbot_project/issues" target="_blank" rel="noopener">Report an issue</a></li></ul></div>
            <div><h2>Legal</h2><ul><li><a href="#privacy" id="plink">Privacy</a></li></ul></div>
          </div>
          <div className="fb cap"><span>© 2026 Kanbot. Demo data never leaves your browser.</span><a href="#top">Back to top</a></div>
        </div>
      </footer>
    </>
  );
});

export function LandingPage() {
  const { mode } = useThemeMode();
  const rootRef = useRef<HTMLDivElement>(null);
  useLandingAssets();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return runLandingEffects(root);
  }, []);

  return (
    <div className="kb-landing" data-theme={mode} ref={rootRef}>
      <a className="skip" href="#main">Skip to content</a>
      <LandingHeader />
      <LandingSections />
      <div className="cur" id="cur" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24">
          <path d="M4 3l16 7-6.5 2.2L11 19z" fill="#fff" stroke="#111827" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

export default LandingPage;
