import {
  attachScramble,
  revealRealText,
  GLYPH_RATE_MS,
  DEFAULT_REVEAL_STEP_MS,
  REVERT_DELAY_MS,
} from './glyphs.js';

const GLYPH_DATA_URL = '/assets/data/glyphs.json';
const NAV_TARGETS = ['intro', 'library', 'board', 'tributes', 'contact'];
const GLYPH_RATE = GLYPH_RATE_MS;
const REVEAL_STEP = 14;
const NAV_REVERT_DELAY = REVERT_DELAY_MS;

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion = motionQuery.matches;

const scrambleConfigs = new Map();
const scrambleCleanups = new Map();

const vwrap = document.querySelector('.vwrap');
const bgVideos = [
  document.getElementById('bg1'),
  document.getElementById('bg2'),
];
let activeVideoIndex = 0;
let backgroundAvailable = true;

function registerScramble(el, config) {
  if (!el) return;
  scrambleConfigs.set(el, { ...config });
  if (scrambleCleanups.has(el)) {
    const cleanup = scrambleCleanups.get(el);
    cleanup?.();
  }
  const cleanup = attachScramble(el, { ...config, disabled: reduceMotion });
  scrambleCleanups.set(el, cleanup);
}

function refreshScrambles() {
  scrambleConfigs.forEach((config, el) => {
    if (scrambleCleanups.has(el)) {
      scrambleCleanups.get(el)?.();
    }
    const cleanup = attachScramble(el, { ...config, disabled: reduceMotion });
    scrambleCleanups.set(el, cleanup);
  });
}

function applyFallbackBackground(permanent = false) {
  if (!vwrap) return;
  vwrap.classList.add('use-fallback');
  if (permanent) {
    backgroundAvailable = false;
  }
  bgVideos.forEach((video) => {
    if (!video) return;
    video.pause();
    video.removeAttribute('data-active');
    video.classList.remove('active');
  });
}

function ensureVideos() {
  bgVideos.forEach((video) => {
    if (!video) return;
    video.addEventListener('error', () => applyFallbackBackground(true), { once: true });
    video.addEventListener('stalled', () => applyFallbackBackground(true), { once: true });
  });
}

function toggleBackground() {
  if (reduceMotion || !backgroundAvailable) {
    applyFallbackBackground();
    return;
  }
  if (bgVideos.length === 0) {
    applyFallbackBackground(true);
    return;
  }
  const nextIndex = (activeVideoIndex + 1) % bgVideos.length;
  const currentVideo = bgVideos[activeVideoIndex];
  const nextVideo = bgVideos[nextIndex];
  if (currentVideo) {
    currentVideo.classList.remove('active');
  }
  if (nextVideo) {
    nextVideo.classList.add('active');
    nextVideo.currentTime = 0;
  }
  activeVideoIndex = nextIndex;
}

function handleToggleActivation(event) {
  event.preventDefault();
  const target = event.currentTarget;
  toggleBackground();
  if (target && typeof target.setAttribute === 'function') {
    target.setAttribute('aria-pressed', String(Boolean(activeVideoIndex)));
  }
}

function applyMotionPreference() {
  reduceMotion = motionQuery.matches;
  if (reduceMotion) {
    applyFallbackBackground();
    document.querySelectorAll('.panel').forEach((panel) => panel.classList.add('is-visible'));
  } else if (backgroundAvailable && vwrap) {
    vwrap.classList.remove('use-fallback');
    bgVideos.forEach((video) => {
      if (!video) return;
      video.classList.remove('active');
      video.classList.remove('inactive');
    });
    const active = bgVideos[activeVideoIndex] ?? bgVideos[0];
    if (active) {
      active.classList.add('active');
      active.play().catch(() => {
        applyFallbackBackground();
      });
    }
  }
  refreshScrambles();
}

function bindScrambleElements() {
  document.querySelectorAll('.scramble').forEach((el, index) => {
    const datasetText = el.dataset.text || el.textContent || '';
    registerScramble(el, {
      realText: datasetText,
      seed: Date.now() + index * 17,
      rateMs: GLYPH_RATE,
      stepMs: DEFAULT_REVEAL_STEP_MS,
      revertDelay: REVERT_DELAY_MS,
    });
  });
}

function createNavButton(item, index) {
  const href = `#${item.id}`;
  const navBtn = document.createElement('a');
  navBtn.className = 'nav-btn';
  navBtn.href = href;
  navBtn.setAttribute('aria-label', item.real);
  navBtn.dataset.target = item.id;

  const glyphSpan = document.createElement('span');
  glyphSpan.className = 'nav-glyph scramble';
  glyphSpan.dataset.text = item.real;

  const labelSpan = document.createElement('span');
  labelSpan.className = 'nav-label';
  labelSpan.setAttribute('aria-hidden', 'true');
  labelSpan.textContent = item.real;

  navBtn.appendChild(glyphSpan);
  navBtn.appendChild(labelSpan);

  registerScramble(glyphSpan, {
    realText: item.real,
    glyphs: item.glyphs,
    seed: (index + 1) * 997,
    rateMs: GLYPH_RATE,
    stepMs: REVEAL_STEP,
    revertDelay: NAV_REVERT_DELAY,
  });

  navBtn.addEventListener('mouseenter', () => {
    revealRealText(glyphSpan, item.real, {
      stepMs: REVEAL_STEP,
      revertDelay: NAV_REVERT_DELAY,
      disabled: reduceMotion,
    });
  });

  navBtn.addEventListener('focus', () => {
    revealRealText(glyphSpan, item.real, {
      stepMs: REVEAL_STEP,
      revertDelay: NAV_REVERT_DELAY,
      disabled: reduceMotion,
    });
  });

  navBtn.addEventListener('click', (event) => {
    const targetId = navBtn.dataset.target;
    const section = targetId ? document.getElementById(targetId) : null;
    if (!section) {
      return;
    }
    event.preventDefault();
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });

  return navBtn;
}

function initNavigation(data) {
  const navRow = document.getElementById('navRow');
  if (!navRow) return;
  navRow.innerHTML = '';

  const entries = NAV_TARGETS.map((id) => data.find((item) => item.id === id) || null);
  entries.forEach((entry, index) => {
    if (!entry) return;
    const button = createNavButton(entry, index);
    navRow.appendChild(button);
  });
}

function initPanels() {
  const panels = document.querySelectorAll('.panel');
  if (panels.length === 0) return;

  if (reduceMotion) {
    panels.forEach((panel) => panel.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
      }
    });
  }, { threshold: 0.3 });

  panels.forEach((panel) => observer.observe(panel));
}

async function loadGlyphData() {
  try {
    const response = await fetch(GLYPH_DATA_URL, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const json = await response.json();
    return Array.isArray(json) ? json : [];
  } catch (error) {
    console.error('Impossible de charger glyphs.json', error);
    return [];
  }
}

function setupBackgroundToggle() {
  const toggle = document.getElementById('toggleBg');
  if (!toggle) return;
  toggle.addEventListener('click', handleToggleActivation);
  toggle.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      handleToggleActivation(event);
    }
  });
}

function hydrateFallbackIfMissing() {
  const assetsToCheck = bgVideos.filter(Boolean);
  if (assetsToCheck.length === 0) {
    applyFallbackBackground(true);
  }
}

async function init() {
  ensureVideos();
  hydrateFallbackIfMissing();
  bindScrambleElements();
  setupBackgroundToggle();
  initPanels();

  const data = await loadGlyphData();
  initNavigation(data);

  motionQuery.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
}

window.addEventListener('DOMContentLoaded', init);

// Provide manual refresh if needed elsewhere
export function refreshGlyphAnimationRates({ rateMs, stepMs } = {}) {
  scrambleConfigs.forEach((config, el) => {
    const nextConfig = { ...config };
    if (typeof rateMs === 'number') {
      nextConfig.rateMs = rateMs;
    }
    if (typeof stepMs === 'number') {
      nextConfig.stepMs = stepMs;
    }
    registerScramble(el, nextConfig);
  });
}
