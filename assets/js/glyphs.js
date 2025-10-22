export const GLYPH_RATE_MS = 80;
export const MIN_GLYPH_RATE_MS = 1;
export const DEFAULT_REVEAL_STEP_MS = 16;
export const REVERT_DELAY_MS = 500;

const FALLBACK_GLYPHS = Array.from("█▓▒░◣◢◥◤△▲▵▴");
const controllers = new WeakMap();

function seededRandom(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function ensureState(el) {
  let state = controllers.get(el);
  if (!state) {
    state = {
      glyphs: [],
      seed: Math.floor(Math.random() * 1_000_000),
      rateMs: GLYPH_RATE_MS,
      realText: el.dataset.text || el.textContent || "",
      disabled: false,
      frame: 0,
      intervalId: null,
      revealHandle: null,
      revertTimeout: null,
      stepMs: DEFAULT_REVEAL_STEP_MS,
      revertDelay: REVERT_DELAY_MS,
    };
    controllers.set(el, state);
  }
  return state;
}

function clearTimers(state) {
  if (state.intervalId) {
    window.clearInterval(state.intervalId);
    state.intervalId = null;
  }
  if (state.revealHandle) {
    window.clearTimeout(state.revealHandle);
    state.revealHandle = null;
  }
  if (state.revertTimeout) {
    window.clearTimeout(state.revertTimeout);
    state.revertTimeout = null;
  }
}

function buildPseudoGlyphs(referenceText, rng) {
  if (!referenceText) {
    return "";
  }
  return Array.from(referenceText)
    .map((char) => {
      if (/\s/.test(char)) {
        return char;
      }
      const glyphIndex = Math.floor(rng() * FALLBACK_GLYPHS.length);
      return FALLBACK_GLYPHS[glyphIndex];
    })
    .join("");
}

function scheduleRevert(el, state) {
  if (state.disabled) {
    return;
  }
  if (state.revertTimeout) {
    window.clearTimeout(state.revertTimeout);
  }
  state.revertTimeout = window.setTimeout(() => {
    state.revertTimeout = null;
    startGlyphCycle(el, state.glyphs, {
      rateMs: state.rateMs,
      seed: state.seed,
      disabled: state.disabled,
    });
  }, state.revertDelay);
}

export function startGlyphCycle(el, glyphs = [], options = {}) {
  const state = ensureState(el);
  state.glyphs = Array.isArray(glyphs) ? glyphs : state.glyphs;
  state.rateMs = Math.max(MIN_GLYPH_RATE_MS, options.rateMs ?? state.rateMs);
  state.seed = options.seed ?? state.seed;
  state.disabled = Boolean(options.disabled);
  state.realText = options.realText ?? state.realText;
  state.stepMs = options.stepMs ?? state.stepMs;
  state.revertDelay = options.revertDelay ?? state.revertDelay;

  clearTimers(state);

  if (state.disabled) {
    el.textContent = state.realText;
    return state;
  }

  const rng = seededRandom(state.seed);
  const glyphSet = state.glyphs && state.glyphs.length > 0 ? state.glyphs : null;
  const referenceText = state.realText || el.dataset.text || el.textContent || "";

  const update = () => {
    if (glyphSet) {
      const index = Math.floor(rng() * glyphSet.length);
      el.textContent = glyphSet[index];
    } else {
      el.textContent = buildPseudoGlyphs(referenceText, rng);
    }
  };

  update();
  state.intervalId = window.setInterval(update, Math.max(MIN_GLYPH_RATE_MS, state.rateMs));
  return state;
}

export function stopGlyphCycle(el) {
  const state = controllers.get(el);
  if (!state) return;
  clearTimers(state);
}

export function revealRealText(el, text, options = {}) {
  const state = ensureState(el);
  state.realText = text ?? state.realText ?? "";
  state.stepMs = Math.max(1, options.stepMs ?? state.stepMs ?? DEFAULT_REVEAL_STEP_MS);
  state.revertDelay = options.revertDelay ?? state.revertDelay ?? REVERT_DELAY_MS;
  state.disabled = options.disabled ?? state.disabled;

  clearTimers(state);

  if (state.disabled) {
    el.textContent = state.realText;
    return Promise.resolve();
  }

  const characters = Array.from(state.realText);
  const total = characters.length;

  if (total === 0) {
    el.textContent = "";
    scheduleRevert(el, state);
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let index = 0;
    const revealStep = () => {
      el.textContent = characters.slice(0, index + 1).join("");
      index += 1;
      if (index < total) {
        state.revealHandle = window.setTimeout(revealStep, state.stepMs);
      } else {
        state.revealHandle = null;
        resolve();
      }
    };

    el.textContent = "";
    revealStep();
  }).finally(() => {
    scheduleRevert(el, state);
  });
}

export function attachScramble(el, config = {}) {
  const state = ensureState(el);
  state.realText = config.realText ?? state.realText ?? el.dataset.text ?? "";
  state.glyphs = config.glyphs ?? state.glyphs;
  state.seed = config.seed ?? state.seed;
  state.rateMs = Math.max(MIN_GLYPH_RATE_MS, config.rateMs ?? state.rateMs);
  state.stepMs = Math.max(1, config.stepMs ?? state.stepMs);
  state.revertDelay = config.revertDelay ?? state.revertDelay;
  state.disabled = Boolean(config.disabled);

  startGlyphCycle(el, state.glyphs, state);

  const handleEnter = () => revealRealText(el, state.realText, state);
  const handleLeave = () => scheduleRevert(el, state);

  el.addEventListener('mouseenter', handleEnter);
  el.addEventListener('focus', handleEnter);
  el.addEventListener('mouseleave', handleLeave);
  el.addEventListener('blur', handleLeave);

  return () => {
    stopGlyphCycle(el);
    el.removeEventListener('mouseenter', handleEnter);
    el.removeEventListener('focus', handleEnter);
    el.removeEventListener('mouseleave', handleLeave);
    el.removeEventListener('blur', handleLeave);
  };
}

export function detachScramble(el) {
  stopGlyphCycle(el);
  controllers.delete(el);
}
