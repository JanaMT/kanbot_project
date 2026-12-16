/**
 * Scroll and pointer behaviour for the landing page, kept out of the React tree on purpose:
 * it animates DOM nodes that React renders once and never touches again.
 * Everything it starts is undone by the function it returns.
 */

type Point = { x: number; y: number };

interface DragState {
  card: HTMLElement;
  ghost: HTMLElement;
  dx: number;
  dy: number;
  demo: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function runLandingEffects(root: HTMLElement): () => void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canObserve = 'IntersectionObserver' in window;
  const animate = !reduce && canObserve;

  const cleanups: Array<() => void> = [];
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const one = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel);
  const all = <T extends HTMLElement>(sel: string) => Array.from(root.querySelectorAll<T>(sel));
  const observe = (el: Element, cb: (e: IntersectionObserverEntry) => void, threshold: number) => {
    const io = new IntersectionObserver((entries) => cb(entries[0]), { threshold });
    io.observe(el);
    cleanups.push(() => io.disconnect());
    return io;
  };

  heroStage();
  reveals();
  sprintProgress();
  assistantChat();
  const stopDemo = dragBoard();
  privacyHash();

  return () => {
    stopDemo();
    cleanups.forEach((fn) => fn());
    timers.forEach((id) => window.clearTimeout(id));
    timers.clear();
  };

  /** Cards fall onto a tilted board, then the board flattens. Driven by scroll position. */
  function heroStage() {
    const stage = one('#stage');
    const board = one('#board');
    if (!stage || !board || reduce) return;
    const cards = Array.from(stage.querySelectorAll<HTMLElement>('.card'));
    const dropShare = 0.55;

    const update = () => {
      const vh = window.innerHeight;
      const start = Math.max(0, stage.offsetTop - vh * 0.55);
      const end = stage.offsetTop + stage.offsetHeight - vh;
      const p = clamp01((window.scrollY - start) / (end - start));
      const flat = easeOut(clamp01((p - dropShare) / (1 - dropShare)));
      cards.forEach((card, i) => {
        const e = easeOut(clamp01((p / dropShare - i * 0.1) / 0.5));
        card.style.opacity = String(e * e);
        card.style.transform = `translate3d(0,0,${(1 - e) * 420 + (1 - flat) * 24 * e}px) rotate(${(1 - e) * -6}deg)`;
      });
      board.style.transform = `rotateX(${58 * (1 - flat)}deg) rotateZ(${-18 * (1 - flat)}deg) scale(${0.82 + 0.18 * flat})`;
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        update();
        ticking = false;
      });
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    cleanups.push(() => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', update);
    });
  }

  /** Elements below the fold slide in once. The page stays fully visible if this never runs. */
  function reveals() {
    const items = all('[data-r]');
    items.forEach((el) => el.classList.remove('rv', 'in'));
    if (!animate) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target as HTMLElement;
          el.classList.add('in');
          io.unobserve(el);
          // Drop the helper classes afterwards so hover transitions are not delayed.
          later(() => {
            el.classList.remove('rv', 'in');
            el.style.removeProperty('--d');
          }, 1600);
        }),
      { threshold: 0.12 },
    );
    items.forEach((el) => {
      if (el.getBoundingClientRect().top > window.innerHeight) {
        el.classList.add('rv');
        io.observe(el);
      }
    });
    cleanups.push(() => io.disconnect());
  }

  /** The "3 of 7 todos done" tile counts up when it scrolls into view. */
  function sprintProgress() {
    const tile = one('#prog');
    const num = one('#pn');
    const bar = one('#pb');
    if (!tile || !num || !bar) return;
    num.textContent = '3';
    bar.style.width = '43%';
    if (!animate) return;
    num.textContent = '0';
    bar.style.width = '0';
    const io = observe(
      tile,
      (e) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        bar.style.width = '43%';
        let n = 0;
        const step = () => {
          num.textContent = String(++n);
          if (n < 3) later(step, 450);
        };
        later(step, 450);
      },
      0.5,
    );
  }

  /** The assistant demo types the prompt, then the reply, then shows the draft todos. */
  function assistantChat() {
    const chat = one('#chat');
    const user = one('#cu');
    const bot = one('#ca');
    const drafts = all('#cd span');
    if (!chat || !user || !bot) return;
    const question = 'Draft todos for a login page';
    const answer = 'Added 4 draft todos to your backlog.';

    const showAll = () => {
      user.textContent = question;
      bot.style.display = 'block';
      bot.textContent = answer;
      drafts.forEach((d) => d.classList.add('in'));
    };
    showAll();
    if (!animate) return;

    user.textContent = '';
    bot.style.display = 'none';
    bot.textContent = '';
    drafts.forEach((d) => d.classList.remove('in'));

    const type = (el: HTMLElement, text: string, speed: number, done?: () => void) => {
      let i = 0;
      const tick = () => {
        el.textContent = text.slice(0, i++);
        if (i <= text.length) later(tick, speed);
        else done?.();
      };
      tick();
    };
    const io = observe(
      chat,
      (e) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        type(user, question, 28, () =>
          later(() => {
            bot.style.display = 'block';
            type(bot, answer, 22, () => drafts.forEach((d, i) => later(() => d.classList.add('in'), i * 180)));
          }, 500),
        );
      },
      0.5,
    );
  }

  /** Real drag and drop between three columns, plus a cursor that shows people they can try it. */
  function dragBoard(): () => void {
    const mini = one('#mb');
    const cursor = one('#cur');
    if (!mini || !cursor) return () => {};
    const board = mini;
    const hand = cursor;
    let drag: DragState | null = null;
    let stopped = reduce;
    let inView = false;
    let running = false;
    let timer = 0;
    const cursorPos: Point = { x: 0, y: 0 };

    const columns = () => Array.from(board.querySelectorAll<HTMLElement>('.mcol'));
    const updateCounts = () =>
      columns().forEach((c) => {
        const n = c.querySelector('.n');
        if (n) n.textContent = String(c.querySelectorAll('.mc').length);
      });

    function columnAt(x: number, y: number) {
      let hit: HTMLElement | null = null;
      columns().forEach((col) => {
        const r = col.getBoundingClientRect();
        const over = x >= r.left && x <= r.right && y >= r.top - 16 && y <= r.bottom + 16;
        col.classList.toggle('over', over);
        if (over) hit = col;
      });
      return hit as HTMLElement | null;
    }
    function startDrag(card: HTMLElement, x: number, y: number, demo: boolean) {
      const r = card.getBoundingClientRect();
      const ghost = document.createElement('div');
      ghost.className = 'ghost';
      ghost.style.height = `${r.height}px`;
      card.after(ghost);
      drag = { card, ghost, dx: x - r.left, dy: y - r.top, demo };
      card.style.width = `${r.width}px`;
      card.style.left = `${r.left}px`;
      card.style.top = `${r.top}px`;
      card.classList.add('drag');
    }
    function moveDrag(x: number, y: number) {
      if (!drag) return;
      drag.card.style.left = `${x - drag.dx}px`;
      drag.card.style.top = `${y - drag.dy}px`;
      const col = columnAt(x, y);
      if (!col) return;
      const before = Array.from(col.querySelectorAll<HTMLElement>('.mc:not(.drag)')).find((m) => {
        const r = m.getBoundingClientRect();
        return y < r.top + r.height / 2;
      });
      if (before) col.insertBefore(drag.ghost, before);
      else col.appendChild(drag.ghost);
    }
    function endDrag() {
      if (!drag) return;
      drag.ghost.replaceWith(drag.card);
      drag.card.classList.remove('drag');
      drag.card.style.cssText = '';
      columns().forEach((c) => c.classList.remove('over'));
      drag = null;
      updateCounts();
    }
    function halt() {
      stopped = true;
      window.clearTimeout(timer);
      if (drag?.demo) endDrag();
      hand.classList.remove('show', 'press');
    }

    // Real pointer input. The first touch ends the demo for good.
    const onDown = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('.mc');
      halt();
      if (!card) return;
      e.preventDefault();
      startDrag(card, e.clientX, e.clientY, false);
      card.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (drag && !drag.demo) moveDrag(e.clientX, e.clientY);
    };
    const onUp = () => {
      if (drag && !drag.demo) endDrag();
    };
    board.addEventListener('pointerdown', onDown);
    board.addEventListener('pointermove', onMove);
    board.addEventListener('pointerup', onUp);
    board.addEventListener('pointercancel', onUp);
    cleanups.push(() => {
      board.removeEventListener('pointerdown', onDown);
      board.removeEventListener('pointermove', onMove);
      board.removeEventListener('pointerup', onUp);
      board.removeEventListener('pointercancel', onUp);
    });

    // The scripted demo.
    const setCursor = (x: number, y: number) => {
      cursorPos.x = x;
      cursorPos.y = y;
      hand.style.transform = `translate(${x}px,${y}px)`;
    };
    function glide(from: Point, to: Point, ms: number, step: (x: number, y: number) => void, done?: () => void) {
      const t0 = performance.now();
      const frame = (now: number) => {
        if (stopped) return;
        const t = Math.min(1, (now - t0) / ms);
        const k = easeInOut(t);
        step(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
        if (t < 1) requestAnimationFrame(frame);
        else done?.();
      };
      requestAnimationFrame(frame);
    }
    const after = (ms: number, fn: () => void) => {
      timer = later(() => {
        if (!stopped) fn();
      }, ms);
    };
    /** Grab the demo card, drag it to the column at `toIdx`, drop it and drift away. */
    function leg(toIdx: number, done: () => void) {
      const card = board.querySelector<HTMLElement>('[data-demo]');
      const target = columns()[toIdx];
      if (!card || !target) return;
      const cr = card.getBoundingClientRect();
      const gx = cr.left + cr.width * 0.5;
      const gy = cr.top + cr.height * 0.5;
      hand.classList.add('show');
      const from = { x: cursorPos.x || gx + 90, y: cursorPos.y || gy + 90 };
      glide(from, { x: gx, y: gy }, 800, setCursor, () => {
        hand.classList.add('press');
        after(220, () => {
          startDrag(card, gx, gy, true);
          const tr = target.getBoundingClientRect();
          const ex = tr.left + tr.width * 0.5;
          const ey = tr.top + Math.min(tr.height * 0.6, 100);
          glide(
            { x: gx, y: gy },
            { x: ex, y: ey },
            950,
            (x, y) => {
              setCursor(x, y);
              moveDrag(x, y);
            },
            () =>
              after(300, () => {
                endDrag();
                hand.classList.remove('press');
                glide({ x: ex, y: ey }, { x: ex + 90, y: ey + 60 }, 500, setCursor, () => {
                  hand.classList.remove('show');
                  done();
                });
              }),
          );
        });
      });
    }
    function loop() {
      if (stopped || !inView) return;
      running = true;
      leg(1, () =>
        after(1500, () => {
          if (!inView) {
            running = false;
            return;
          }
          leg(0, () =>
            after(2200, () => {
              running = false;
              if (inView) loop();
            }),
          );
        }),
      );
    }
    if (animate) {
      observe(
        board,
        (e) => {
          inView = e.isIntersecting;
          if (inView && !running && !stopped) after(700, loop);
        },
        0.6,
      );
    }
    return halt;
  }

  /** The footer's Privacy link points at the FAQ answer about data, so open it. */
  function privacyHash() {
    const details = one<HTMLDetailsElement>('#privacy');
    if (!details) return;
    const open = () => {
      if (window.location.hash === '#privacy') details.open = true;
    };
    open();
    window.addEventListener('hashchange', open);
    cleanups.push(() => window.removeEventListener('hashchange', open));
  }
}
