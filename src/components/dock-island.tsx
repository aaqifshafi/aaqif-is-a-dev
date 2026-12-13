"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { MorphIcon } from "@/components/morph-icon";
import { clearStatus, dockStatus, type DockStatus } from "@/lib/dock-status";
import { island } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type DockIslandProps = {
  /** The dock's buttons. They stay mounted under a status, so ⌘K, M and T keep working. */
  children: ReactNode;
  className?: string;
};

function StatusIcon({ status }: { status: DockStatus }) {
  const className = cn("size-4 shrink-0", status.tone === "success" && "text-emerald-500");
  if (status.icon) return <MorphIcon name={status.icon} className={className} />;
  return null;
}

/**
 * The control dock as a Dynamic Island. At rest it is its buttons; when
 * something announces a status the capsule springs wider (it is anchored on
 * its right edge, so it grows toward the page), the buttons blur out and the
 * status blurs in, then it folds back. Clicking a status dismisses it early,
 * and focusing a button underneath does too, so it never blocks the dock.
 */
export function DockIsland({ children, className }: DockIslandProps) {
  const status = useSyncExternalStore(
    dockStatus.subscribe,
    dockStatus.getSnapshot,
    dockStatus.getServerSnapshot,
  );
  const reduce = useReducedMotion();
  const controlsRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | undefined>(undefined);

  // Whether this status took over from another one (a crossfade, no beat of
  // delay) or from the buttons (which need a beat to blur out first).
  const [shown, setShown] = useState(status);
  const [replacing, setReplacing] = useState(false);
  if (status !== shown) {
    setShown(status);
    setReplacing(shown !== null && status !== null);
  }

  // The capsule's width is whichever layer is showing, measured at its natural size.
  useLayoutEffect(() => {
    const measure = () => {
      const el = status ? labelRef.current : controlsRef.current;
      if (el) setWidth(el.offsetWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (controlsRef.current) ro.observe(controlsRef.current);
    return () => ro.disconnect();
  }, [status]);

  const hidden = reduce ? island.hiddenStill : island.hidden;

  return (
    <motion.div
      className={cn("glass relative flex h-11 justify-end overflow-hidden rounded-full md:pointer-fine:h-10", className)}
      initial={false}
      animate={width === undefined ? undefined : { width }}
      transition={reduce ? { duration: 0 } : island.width}
    >
      <motion.div
        ref={controlsRef}
        className={cn("flex w-max shrink-0 items-center gap-0.5 p-1", status && "pointer-events-none")}
        initial={false}
        animate={status ? hidden : island.shown}
        transition={status ? island.out : island.in}
        onFocusCapture={() => clearStatus()}
      >
        {children}
      </motion.div>

      <AnimatePresence initial={false}>
        {status && (
          <motion.button
            key={status.id}
            type="button"
            onClick={() => clearStatus()}
            aria-label={`${status.label}. Dismiss`}
            className="absolute inset-y-0 right-0 flex cursor-pointer items-center"
            initial={hidden}
            animate={{ ...island.shown, transition: replacing ? island.swap : island.in }}
            exit={{ ...hidden, transition: island.out }}
          >
            <span
              ref={labelRef}
              className="flex w-max items-center gap-2 pr-4 pl-3.5 font-technical text-[11px] whitespace-nowrap text-primary transition-[scale] duration-150 ease-snappy active:scale-[0.97]"
            >
              <StatusIcon status={status} />
              {status.label}
              {status.kbd && (
                <kbd data-slot="kbd" className="font-technical text-[10px] text-outline">
                  {status.kbd}
                </kbd>
              )}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Screen readers hear the status; the visual layer is a dismiss button. */}
      <span role="status" aria-live="polite" className="sr-only">
        {status?.label ?? ""}
      </span>
    </motion.div>
  );
}
