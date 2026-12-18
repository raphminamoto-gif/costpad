/**
 * Lightweight Undo/Redo history stack with typing-burst coalescing.
 * Pure functions so it's easy to test and never mutates snapshots.
 */

export const MAX_HISTORY = 40;
export const BURST_MS = 650;

export function createHistory() {
  return { past: [], future: [], lastEditAt: 0 };
}

/**
 * Record `prevState` before applying a new edit at `now` (ms).
 * Consecutive edits within BURST_MS keep the pre-burst snapshot so typing
 * a multi-character value (e.g. "535") undoes in one clean step.
 */
export function recordHistory(history, prevState, now = Date.now(), { force = false } = {}) {
  const isBurst = !force && history.past.length > 0 && now - history.lastEditAt < BURST_MS;
  const nextPast = isBurst
    ? history.past
    : [...history.past.slice(-(MAX_HISTORY - 1)), prevState];
  return {
    past: nextPast,
    future: [],
    lastEditAt: now,
  };
}

export function stepUndo(history, currentState) {
  if (!history.past.length) return { history, state: currentState, changed: false };
  const previous = history.past[history.past.length - 1];
  return {
    history: {
      past: history.past.slice(0, -1),
      future: [currentState, ...history.future].slice(0, MAX_HISTORY),
      lastEditAt: 0,
    },
    state: previous,
    changed: true,
  };
}

export function stepRedo(history, currentState) {
  if (!history.future.length) return { history, state: currentState, changed: false };
  const next = history.future[0];
  return {
    history: {
      past: [...history.past, currentState].slice(-MAX_HISTORY),
      future: history.future.slice(1),
      lastEditAt: 0,
    },
    state: next,
    changed: true,
  };
}
