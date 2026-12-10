import type { MorphIconName } from "@/lib/morph-icons";

/**
 * The dock's island: one short status line the control dock grows to show
 * ("Email copied", "Sound off · M"), then folds back into its buttons. It is
 * the site's only feedback surface, so there is no toast stack to manage.
 *
 * A tiny external store, read with `useSyncExternalStore`. Announcing again
 * while a status shows replaces it and restarts its timer.
 */
export type DockStatus = {
  /** Changes on every announcement, so a repeat re-plays the swap. */
  id: number;
  label: string;
  icon?: MorphIconName | "slow" | "inspect";
  /** A keyboard hint shown as a keycap after the label. */
  kbd?: string;
  /** Tints the icon emerald: the action succeeded. */
  tone?: "success";
  /** Stays until cleared (slow motion, inspect mode) instead of timing out. */
  sticky?: boolean;
  /** Runs when the user taps the status away (e.g. turns the mode off). */
  onDismiss?: () => void;
};

/** How long a status holds before the dock folds back (ms). */
export const DOCK_STATUS_MS = 1400;

let current: DockStatus | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function announce(status: Omit<DockStatus, "id">) {
  clearTimeout(timer);
  current = { ...status, id: nextId++ };
  emit();
  if (!status.sticky) {
    timer = setTimeout(() => {
      current = null;
      emit();
    }, DOCK_STATUS_MS);
  }
}

/** Clears the status, or only the one with this label when given. */
export function clearStatus(label?: string) {
  if (!current || (label && current.label !== label)) return;
  clearTimeout(timer);
  current = null;
  emit();
}

/** The user tapped the status: run its dismiss action, then fold the dock. */
export function dismissStatus() {
  const dismissed = current;
  clearStatus();
  dismissed?.onDismiss?.();
}

export const dockStatus = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => current,
  getServerSnapshot: () => null,
};
