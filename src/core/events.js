/** Minimal synchronous event bus. No dependencies, no magic. */
export function createEmitter() {
  const handlers = new Map();
  return {
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(fn);
      return () => handlers.get(type)?.delete(fn);
    },
    off(type, fn) { handlers.get(type)?.delete(fn); },
    emit(type, payload) {
      const set = handlers.get(type);
      if (!set) return;
      for (const fn of [...set]) {
        try { fn(payload); } catch (err) { console.error(`[events] ${type}`, err); }
      }
    },
    clear() { handlers.clear(); },
  };
}

/** App-wide bus. Screens and systems talk through this rather than each other. */
export const bus = createEmitter();
