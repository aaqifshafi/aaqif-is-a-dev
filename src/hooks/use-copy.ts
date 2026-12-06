"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { play } from "@/lib/sound";

/**
 * Copies `text` to the clipboard and plays the success sound once it is
 * actually there. `copied` stays true for `ms`, long enough for a check-mark
 * swap; copying again restarts it. Nothing happens if the clipboard is
 * unavailable; `copy` resolves whether it worked, for callers with a fallback.
 */
export function useCopy(text: string, ms = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return false;
    }
    setCopied(true);
    play("success");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), ms);
    return true;
  }, [text, ms]);

  return { copied, copy };
}
