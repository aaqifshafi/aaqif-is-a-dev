/**
 * Two "show your work" modes for visitors who want to see how the site is
 * built: slow motion (every running animation at a tenth of its speed, the
 * old macOS Shift easter egg) and inspect (the layout grid and each element's
 * design tokens). A tiny external store, read with `useSyncExternalStore`.
 */
export type CraftModes = {
  /** Slow motion is on: held with Shift, or latched from ⌘K on touch. */
  slow: boolean;
  /** Inspect overlay is on (I, or ⌘K). */
  inspect: boolean;
  /** How many times inspect has been turned on this visit (the first one draws in). */
  inspectOpens: number;
};

let state: CraftModes = { slow: false, inspect: false, inspectOpens: 0 };
const listeners = new Set<() => void>();

function set(next: Partial<CraftModes>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

export const setSlowMotion = (slow: boolean) => set({ slow });
export const toggleSlowMotion = () => set({ slow: !state.slow });
export const setInspect = (inspect: boolean) =>
  set(inspect && !state.inspect ? { inspect, inspectOpens: state.inspectOpens + 1 } : { inspect });
export const toggleInspect = () => setInspect(!state.inspect);

const serverState: CraftModes = { slow: false, inspect: false, inspectOpens: 0 };

export const craftModes = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => state,
  getServerSnapshot: () => serverState,
};
