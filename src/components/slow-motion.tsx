"use client";

import { useEffect, useSyncExternalStore } from "react";

import { announce, clearStatus } from "@/lib/dock-status";
import { craftModes, setSlowMotion } from "@/lib/craft-modes";

/** A tenth of the speed, like the old macOS Shift-click minimise. */
const RATE = 0.1;
/** Shift must be held alone this long first, so Shift+Tab and capitals never trigger it (ms). */
const ARM_MS = 220;
const LABEL = "Slow motion 0.1×";

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

/** The dock's own morph stays real-time, so the mode switch itself never drags. */
function inDock(animation: Animation) {
  const target = (animation.effect as KeyframeEffect | null)?.target;
  return target instanceof Element && !!target.closest("[data-inspect-ignore]");
}

/**
 * Hold Shift and every CSS transition, CSS animation, Motion (WAAPI) animation
 * and view transition on the page runs at 0.1×; let go and they catch back up
 * from where they are. Motion's main-thread springs (layout, width) aren't
 * WAAPI and keep their speed. Renders nothing.
 */
export function SlowMotion() {
  const { slow } = useSyncExternalStore(
    craftModes.subscribe,
    craftModes.getSnapshot,
    craftModes.getServerSnapshot,
  );

  // Shift held alone arms the mode; any other key (Shift+Tab, a capital) cancels it.
  useEffect(() => {
    let armTimer: ReturnType<typeof setTimeout> | undefined;
    let viaShift = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Shift") {
        clearTimeout(armTimer);
        return;
      }
      if (e.repeat || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      armTimer = setTimeout(() => {
        viaShift = true;
        setSlowMotion(true);
      }, ARM_MS);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Shift") return;
      clearTimeout(armTimer);
      if (viaShift) {
        viaShift = false;
        setSlowMotion(false);
      }
    };
    const onBlur = () => {
      clearTimeout(armTimer);
      if (viaShift) {
        viaShift = false;
        setSlowMotion(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      clearTimeout(armTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // While on, catch every animation the frame it starts (hovers, the palette, the theme reveal).
  useEffect(() => {
    if (!slow) return;
    announce({ label: LABEL, icon: "slow", kbd: "⇧", sticky: true, onDismiss: () => setSlowMotion(false) });

    let raf = 0;
    const tick = () => {
      for (const a of document.getAnimations()) {
        if (a.playbackRate !== RATE && !inDock(a)) a.updatePlaybackRate(RATE);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      for (const a of document.getAnimations()) {
        if (a.playbackRate !== 1) a.updatePlaybackRate(1);
      }
      clearStatus(LABEL);
    };
  }, [slow]);

  return null;
}
