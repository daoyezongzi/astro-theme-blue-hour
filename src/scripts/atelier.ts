interface LetterEntry {
  uid: string;
  quote: string;
  title: string;
  path: string;
  date: string;
  section: 'writing' | 'lab';
}

const STORAGE_ATMOSPHERE = 'letters-atmosphere';
const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const finePointerQuery = matchMedia('(pointer: fine) and (hover: hover)');

function initAtelier(): void {
  const root = document.documentElement;
  const body = document.body;
  const isPhotos = body.classList.contains('theme-photos');

  initClock();
  initAtmosphereToggle(root);
  initRainCanvas(root);
  initSuprematistParallax(isPhotos);
  initLetterDeck();
  initHeroAperture();
  initHoverPreview();
  initScrollReveals();
  initFocusMode();
  initCopySiteCard();
}

function initClock(): void {
  const nodes = [...document.querySelectorAll<HTMLElement>('[data-atelier-clock]')];
  if (!nodes.length) return;
  const update = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const label = `${hh}:${mm}:${ss}`;
    for (const node of nodes) node.textContent = label;
  };
  update();
  setInterval(update, 1000);
}

type AtmosphereMode = 'midnight' | 'daylight';
type AtmosphereSource = 'auto' | 'manual';

interface StoredAtmosphere {
  mode: AtmosphereMode;
  until: number;
}

function timeBasedAtmosphere(now = new Date()): AtmosphereMode {
  const hour = now.getHours();
  return hour >= 6 && hour < 18 ? 'daylight' : 'midnight';
}

function nextDiurnalBoundary(now = new Date()): number {
  const boundary = new Date(now.getTime());
  const hour = now.getHours();
  if (hour >= 18) {
    boundary.setDate(boundary.getDate() + 1);
    boundary.setHours(6, 0, 0, 0);
  } else if (hour >= 6) {
    boundary.setHours(18, 0, 0, 0);
  } else {
    boundary.setHours(6, 0, 0, 0);
  }
  return boundary.getTime();
}

function parseStoredAtmosphere(raw: string | null, nowMs: number): StoredAtmosphere | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredAtmosphere> | null;
    if (
      parsed &&
      (parsed.mode === 'daylight' || parsed.mode === 'midnight') &&
      typeof parsed.until === 'number' &&
      Number.isFinite(parsed.until) &&
      nowMs < parsed.until &&
      parsed.until - nowMs <= 86400000
    ) {
      return { mode: parsed.mode, until: parsed.until };
    }
  } catch {
    // Legacy or malformed entry; fall through to clean up.
  }
  return null;
}

function initAtmosphereToggle(root: HTMLElement): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-atmosphere-toggle]')];
  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  let memoryOverride: StoredAtmosphere | null = null;
  let timerId = 0;

  const sync = (mode: AtmosphereMode, source: AtmosphereSource, until?: number) => {
    root.dataset.atmosphere = mode;
    root.dataset.atmosphereSource = source;
    if (metaTheme) metaTheme.content = mode === 'daylight' ? '#f3ede3' : '#100c0a';
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(mode === 'daylight'));
      const label = button.querySelector<HTMLElement>('[data-atmosphere-label]');
      const modeLabel = mode === 'daylight' ? '昼纸' : '夜色';
      const nextMode: AtmosphereMode = mode === 'daylight' ? 'midnight' : 'daylight';
      const nextLabel = nextMode === 'daylight' ? '昼纸' : '夜色';
      if (label) label.textContent = modeLabel;
      if (source === 'auto') {
        const autoHint = '（随时间自动切换）';
        button.setAttribute('aria-label', `切换至${nextLabel}模式${autoHint}`);
        button.title = `当前：${modeLabel}${autoHint} · 点击临时切换至${nextLabel}`;
      } else {
        const autoTarget = timeBasedAtmosphere();
        const boundaryHour = until ? `${String(new Date(until).getHours()).padStart(2, '0')}:00` : '';
        const restoreHint = nextMode === autoTarget ? '恢复随时间自动切换' : `切换至${nextLabel}`;
        const lockHint = boundaryHour ? `手动切换，将于 ${boundaryHour} 恢复自动` : '手动模式';
        button.setAttribute('aria-label', `${restoreHint}（当前：${modeLabel}）`);
        button.title = `当前：${modeLabel}（${lockHint}） · 点击${restoreHint}`;
      }
    }
  };

  const resolveState = (nowMs = Date.now()): { mode: AtmosphereMode; source: AtmosphereSource; until?: number } => {
    try {
      const raw = localStorage.getItem(STORAGE_ATMOSPHERE);
      if (raw !== null) {
        const valid = parseStoredAtmosphere(raw, nowMs);
        if (valid) {
          memoryOverride = valid;
          return { mode: valid.mode, source: 'manual', until: valid.until };
        }
        localStorage.removeItem(STORAGE_ATMOSPHERE);
        memoryOverride = null;
      } else if (memoryOverride) {
        memoryOverride = null;
      }
    } catch {
      if (memoryOverride && nowMs < memoryOverride.until) {
        return { mode: memoryOverride.mode, source: 'manual', until: memoryOverride.until };
      }
      memoryOverride = null;
    }
    return { mode: timeBasedAtmosphere(new Date(nowMs)), source: 'auto' };
  };

  const scheduleNextCheck = () => {
    if (timerId) window.clearTimeout(timerId);
    const now = new Date();
    const msUntilBoundary = Math.max(50, nextDiurnalBoundary(now) - now.getTime() + 50);
    // Re-check at least every 30s so clock adjustments or sleep/wake are picked up promptly
    const delay = Math.min(msUntilBoundary, 30000);
    timerId = window.setTimeout(() => evaluate(), delay);
  };

  const evaluate = (force = false) => {
    const next = resolveState();
    if (force || root.dataset.atmosphere !== next.mode || root.dataset.atmosphereSource !== next.source) {
      sync(next.mode, next.source, next.until);
    }
    scheduleNextCheck();
  };

  evaluate(true);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) evaluate();
  });
  window.addEventListener('focus', () => evaluate());
  window.addEventListener('pageshow', () => evaluate());
  window.addEventListener('storage', event => {
    if (event.key === STORAGE_ATMOSPHERE || event.key === null) evaluate();
  });

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const now = new Date();
      const next: AtmosphereMode = root.dataset.atmosphere === 'daylight' ? 'midnight' : 'daylight';
      const autoTarget = timeBasedAtmosphere(now);
      let nextSource: AtmosphereSource;
      let until: number | undefined;
      if (next === autoTarget) {
        nextSource = 'auto';
        memoryOverride = null;
        try {
          localStorage.removeItem(STORAGE_ATMOSPHERE);
        } catch {
          // Ignore storage restrictions.
        }
      } else {
        nextSource = 'manual';
        until = nextDiurnalBoundary(now);
        memoryOverride = { mode: next, until };
        try {
          localStorage.setItem(STORAGE_ATMOSPHERE, JSON.stringify(memoryOverride));
        } catch {
          // Ignore storage restrictions.
        }
      }
      const apply = () => {
        sync(next, nextSource, until);
        scheduleNextCheck();
      };
      const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
      if (!reducedMotionQuery.matches && typeof doc.startViewTransition === 'function') {
        root.classList.add('is-switching-atmosphere');
        const transition = doc.startViewTransition(apply);
        transition.finished.finally(() => root.classList.remove('is-switching-atmosphere'));
      } else {
        apply();
      }
    });
  }
}

function initRainCanvas(root: HTMLElement): void {
  const backdrop = document.querySelector<HTMLElement>('.atelier-backdrop');
  window.addEventListener('pointermove', event => {
    const px = event.clientX / Math.max(window.innerWidth, 1);
    const py = event.clientY / Math.max(window.innerHeight, 1);
    root.style.setProperty('--pointer-x', `${(px * 100).toFixed(2)}%`);
    root.style.setProperty('--pointer-y', `${(py * 100).toFixed(2)}%`);
  }, { passive: true });

  window.addEventListener('pointerdown', event => {
    if (reducedMotionQuery.matches || document.hidden || !backdrop) return;
    const bloom = document.createElement('span');
    bloom.className = 'atelier-click-bloom';
    bloom.style.left = `${event.clientX}px`;
    bloom.style.top = `${event.clientY}px`;
    backdrop.appendChild(bloom);
    bloom.addEventListener('animationend', () => bloom.remove(), { once: true });
    window.setTimeout(() => bloom.remove(), 900);
  }, { passive: true });

  const canvas = document.querySelector<HTMLCanvasElement>('#atelier-rain');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let pointerX = 0.5;
  let pointerY = 0.35;

  interface Drop {
    x: number;
    y: number;
    len: number;
    speed: number;
    alpha: number;
  }

  interface Bokeh {
    x: number;
    y: number;
    r: number;
    vx: number;
    vy: number;
    warm: boolean;
    alpha: number;
  }

  interface Ripple {
    x: number;
    y: number;
    r: number;
    maxR: number;
    alpha: number;
    warm: boolean;
  }

  const drops: Drop[] = [];
  const bokeh: Bokeh[] = [];
  const ripples: Ripple[] = [];

  const seed = () => {
    drops.length = 0;
    bokeh.length = 0;
    const dropCount = width < 700 ? 38 : 78;
    for (let i = 0; i < dropCount; i++) {
      drops.push({
        x: Math.random() * width,
        y: Math.random() * height,
        len: 46 + Math.random() * 96,
        speed: 2.5 + Math.random() * 3.6,
        alpha: 0.22 + Math.random() * 0.28,
      });
    }
    const bokehCount = width < 700 ? 7 : 13;
    for (let i = 0; i < bokehCount; i++) {
      bokeh.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 120 + Math.random() * 230,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.12,
        warm: i % 2 === 0,
        alpha: 0.08 + Math.random() * 0.075,
      });
    }
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  };

  const isArticle = document.body.hasAttribute('data-article');

  const drawFrame = (animate: boolean) => {
    ctx.clearRect(0, 0, width, height);
    const daylight = root.dataset.atmosphere === 'daylight';
    const coolRgb = daylight ? '34, 98, 148' : '102, 182, 248';
    const warmRgb = daylight ? '166, 94, 46' : '246, 192, 112';
    const bokehScale = (daylight ? 0.65 : 1.25) * (isArticle ? 0.72 : 1);
    const sanctuaryHalf = Math.min(370, width * 0.34);
    const centerX = width * 0.5;

    for (const orb of bokeh) {
      if (animate) {
        orb.x += orb.vx;
        orb.y += orb.vy;
        if (orb.x < -orb.r) orb.x = width + orb.r;
        if (orb.x > width + orb.r) orb.x = -orb.r;
        if (orb.y < -orb.r) orb.y = height + orb.r;
        if (orb.y > height + orb.r) orb.y = -orb.r;
      }
      const ox = orb.x + (pointerX - 0.5) * 28;
      const oy = orb.y + (pointerY - 0.5) * 20;
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.r);
      const rgb = orb.warm ? warmRgb : coolRgb;
      grad.addColorStop(0, `rgba(${rgb}, ${(orb.alpha * bokehScale).toFixed(4)})`);
      grad.addColorStop(0.55, `rgba(${rgb}, ${(orb.alpha * bokehScale * 0.45).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, orb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const wind = (pointerX - 0.5) * 0.75 - 0.42;
    ctx.lineWidth = daylight ? 1.2 : 1.4;
    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i];
      if (animate) {
        drop.x += wind;
        drop.y += drop.speed;
        if (drop.y > height + drop.len) {
          drop.y = -drop.len;
          drop.x = Math.random() * (width + 120) - 60;
        }
        if (drop.x < -40) drop.x = width + 40;
        if (drop.x > width + 40) drop.x = -40;
      }
      const inReadingWell = Math.abs(drop.x - centerX) < sanctuaryHalf;
      const wellFactor = inReadingWell ? (isArticle ? 0.32 : 0.78) : 1;
      const a = drop.alpha * (daylight ? 0.56 : 1) * wellFactor;
      const endX = drop.x + wind * 6.2;
      const endY = drop.y + drop.len;
      const strokeRgb = i % 3 === 0 ? warmRgb : coolRgb;
      const lineGrad = ctx.createLinearGradient(drop.x, drop.y, endX, endY);
      lineGrad.addColorStop(0, `rgba(${strokeRgb}, 0)`);
      lineGrad.addColorStop(0.4, `rgba(${strokeRgb}, ${(a * 0.65).toFixed(4)})`);
      lineGrad.addColorStop(1, `rgba(${strokeRgb}, ${a.toFixed(4)})`);
      ctx.strokeStyle = lineGrad;
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    // Luminous diurnal ink/light diffusion bloom + concentric raindrop ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const ripple = ripples[i];
      if (animate) {
        ripple.r += (ripple.maxR - ripple.r) * 0.068;
        ripple.alpha *= 0.945;
      }
      // Daylight -> Cerulean Rain-Blue bloom; Midnight -> Warm Café Lamp Gold bloom
      const primaryRgb = daylight ? coolRgb : warmRgb;
      const secondaryRgb = daylight ? warmRgb : coolRgb;
      const bloomGrad = ctx.createRadialGradient(ripple.x, ripple.y, 0, ripple.x, ripple.y, ripple.r);
      bloomGrad.addColorStop(0, `rgba(${primaryRgb}, ${(ripple.alpha * 0.42).toFixed(4)})`);
      bloomGrad.addColorStop(0.55, `rgba(${secondaryRgb}, ${(ripple.alpha * 0.18).toFixed(4)})`);
      bloomGrad.addColorStop(1, `rgba(${primaryRgb}, 0)`);
      ctx.fillStyle = bloomGrad;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(${primaryRgb}, ${(ripple.alpha * 0.85).toFixed(4)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      if (ripple.alpha < 0.015) ripples.splice(i, 1);
    }
  };

  const loop = () => {
    rafId = 0;
    if (document.hidden || reducedMotionQuery.matches) return;
    drawFrame(true);
    rafId = requestAnimationFrame(loop);
  };

  const start = () => {
    if (reducedMotionQuery.matches) {
      drawFrame(false);
      return;
    }
    if (!rafId && !document.hidden) rafId = requestAnimationFrame(loop);
  };

  window.addEventListener('pointermove', event => {
    pointerX = event.clientX / Math.max(width, 1);
    pointerY = event.clientY / Math.max(height, 1);
  }, { passive: true });

  window.addEventListener('pointerdown', event => {
    if (reducedMotionQuery.matches || document.hidden) return;
    if (ripples.length < 8) {
      ripples.push({
        x: event.clientX,
        y: event.clientY,
        r: 8,
        maxR: 185,
        alpha: 0.44,
        warm: root.dataset.atmosphere !== 'daylight',
      });
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    resize();
    if (reducedMotionQuery.matches) drawFrame(false);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else {
      start();
    }
  });

  reducedMotionQuery.addEventListener('change', () => {
    if (reducedMotionQuery.matches && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      drawFrame(false);
    } else {
      start();
    }
  });

  const atmosphereObserver = new MutationObserver(() => {
    if (reducedMotionQuery.matches) drawFrame(false);
  });
  atmosphereObserver.observe(root, { attributes: true, attributeFilter: ['data-atmosphere'] });

  resize();
  start();
}

function initSuprematistParallax(isPhotos: boolean): void {
  if (isPhotos || reducedMotionQuery.matches) return;
  const stage = document.querySelector<HTMLElement>('.suprematist-stage');
  if (!stage) return;

  let current = 0;
  let target = window.scrollY;
  let raf = 0;

  const tick = () => {
    raf = 0;
    current += (target - current) * 0.1;
    stage.style.setProperty('--scroll-shift', `${current.toFixed(1)}px`);
    if (Math.abs(target - current) > 0.5) raf = requestAnimationFrame(tick);
  };

  window.addEventListener('scroll', () => {
    target = window.scrollY;
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
}

function initLetterDeck(): void {
  const deck = document.querySelector<HTMLElement>('[data-letter-deck]');
  if (!deck) return;
  const raw = deck.querySelector<HTMLScriptElement>('[data-letter-data]')?.textContent;
  if (!raw) return;

  let entries: LetterEntry[] = [];
  try {
    entries = JSON.parse(raw) as LetterEntry[];
  } catch {
    return;
  }
  if (!entries.length) return;

  const quoteEl = deck.querySelector<HTMLElement>('[data-letter-quote]')!;
  const linkEl = deck.querySelector<HTMLAnchorElement>('[data-letter-link]')!;
  const titleEl = deck.querySelector<HTMLElement>('[data-letter-title]')!;
  const dateEl = deck.querySelector<HTMLElement>('[data-letter-date]')!;
  const nextBtn = deck.querySelector<HTMLButtonElement>('[data-letter-next]');

  let current = Number(deck.dataset.letterIndex || 0) % entries.length;
  let shuffleTimer: ReturnType<typeof setTimeout> | undefined;

  const render = (index: number, animate: boolean) => {
    const item = entries[index];
    current = index;
    if (shuffleTimer) clearTimeout(shuffleTimer);

    const applyContent = () => {
      deck.dataset.section = item.section;
      deck.dataset.letterIndex = String(index);
      quoteEl.textContent = `“${item.quote}”`;
      linkEl.href = item.path;
      titleEl.textContent = `《${item.title}》`;
      dateEl.textContent = item.date;
    };

    if (animate && !reducedMotionQuery.matches) {
      deck.classList.add('is-shuffling');
      shuffleTimer = setTimeout(() => {
        shuffleTimer = undefined;
        applyContent();
        deck.classList.remove('is-shuffling');
      }, 170);
    } else {
      applyContent();
    }
  };

  nextBtn?.addEventListener('click', () => {
    const next = (current + 1 + Math.floor(Math.random() * Math.max(1, entries.length - 1))) % entries.length;
    render(next, true);
  });
}

function initHeroAperture(): void {
  const frame = document.querySelector<HTMLElement>('[data-hero-aperture]');
  if (!frame) return;

  if (finePointerQuery.matches && !reducedMotionQuery.matches) {
    frame.addEventListener('pointermove', event => {
      const rect = frame.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      frame.style.setProperty('--parallax-x', `${(nx * 14).toFixed(2)}px`);
      frame.style.setProperty('--parallax-y', `${(ny * 10).toFixed(2)}px`);
    });
    frame.addEventListener('pointerleave', () => {
      frame.style.setProperty('--parallax-x', '0px');
      frame.style.setProperty('--parallax-y', '0px');
    });
  }

  const toggleNegative = () => {
    const captured = frame.classList.toggle('is-captured');
    frame.setAttribute('aria-pressed', String(captured));
    if (!reducedMotionQuery.matches) {
      frame.classList.remove('is-flashing');
      void frame.offsetWidth;
      frame.classList.add('is-flashing');
    }
  };

  frame.addEventListener('click', toggleNegative);
  frame.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleNegative();
    }
  });
}

function initHoverPreview(): void {
  if (!finePointerQuery.matches) return;
  const rows = [...document.querySelectorAll<HTMLElement>('.article-summary[data-preview-src]')];
  if (!rows.length) return;

  const lens = document.createElement('div');
  lens.className = 'hover-preview-lens';
  lens.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  const caption = document.createElement('span');
  caption.className = 'hover-preview-label';
  lens.append(img, caption);
  document.body.append(lens);

  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let active = false;
  let raf = 0;

  const tick = () => {
    raf = 0;
    if (!active) return;
    currentX += (targetX - currentX) * 0.16;
    currentY += (targetY - currentY) * 0.16;
    lens.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
    if (Math.abs(targetX - currentX) > 0.2 || Math.abs(targetY - currentY) > 0.2) {
      raf = requestAnimationFrame(tick);
    }
  };

  const position = (event: PointerEvent) => {
    const maxW = window.innerWidth - 260;
    targetX = Math.min(maxW, event.clientX + 28);
    targetY = Math.max(24, Math.min(window.innerHeight - 190, event.clientY - 84));
    if (reducedMotionQuery.matches) {
      lens.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
    } else if (!raf) {
      raf = requestAnimationFrame(tick);
    }
  };

  for (const row of rows) {
    row.addEventListener('pointerenter', event => {
      const src = row.dataset.previewSrc;
      if (!src) return;
      img.src = src;
      caption.textContent = row.dataset.previewLabel || '';
      lens.classList.toggle('theme-writing', row.classList.contains('theme-writing'));
      lens.classList.toggle('theme-lab', row.classList.contains('theme-lab'));
      active = true;
      currentX = event.clientX + 28;
      currentY = event.clientY - 84;
      position(event);
      lens.classList.add('is-visible');
    });
    row.addEventListener('pointermove', position);
    row.addEventListener('pointerleave', () => {
      active = false;
      lens.classList.remove('is-visible');
    });
  }
}

function initScrollReveals(): void {
  const targets = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (!targets.length) return;
  if (reducedMotionQuery.matches || typeof IntersectionObserver === 'undefined') {
    for (const el of targets) el.classList.add('is-revealed');
    return;
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.05, rootMargin: '0px 0px -24px 0px' });

  for (const el of targets) {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      el.classList.add('is-revealed');
    } else {
      el.classList.add('will-reveal');
      observer.observe(el);
    }
  }
}

function initFocusMode(): void {
  const btn = document.querySelector<HTMLButtonElement>('[data-focus-toggle]');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const active = document.body.classList.toggle('is-focus-reading');
    btn.setAttribute('aria-pressed', String(active));
    const label = btn.querySelector<HTMLElement>('[data-focus-label]');
    if (label) label.textContent = active ? '退出' : '专注';
  });
}

function initCopySiteCard(): void {
  const btn = document.querySelector<HTMLButtonElement>('[data-copy-site]');
  if (!btn) return;
  const status = document.querySelector<HTMLElement>('[data-copy-status]');
  const payload = Array.from(document.querySelectorAll('.friend-site-info div'), item =>
    item.querySelector('dt')!.textContent + '：' + item.querySelector('dd')!.textContent
  ).join('\n');
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(payload);
      if (status) status.textContent = '已复制。';
    } catch {
      if (status) status.textContent = '请手动复制上方信息。';
    }
  });
}

initAtelier();
