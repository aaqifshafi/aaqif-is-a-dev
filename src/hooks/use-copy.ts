"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { announce } from "@/lib/dock-status";
import { play } from "@/lib/sound";

export type UseCopyOptions = {
  /** How long `copied` stays true, in ms (long enough for a check-mark swap). */
  ms?: number;
  /** Also say so on the dock's island, e.g. "Email copied". */
  status?: string;
};

/**
 * Copies `text` to the clipboard and plays the success sound once it is
 * actually there (and, with `status`, shows it on the dock's island).
 * `copied` stays true for `ms`; copying again restarts it. Nothing happens if
 * the clipboard is unavailable; `copy` resolves whether it worked, for
 * callers with a fallback.
 */
export function useCopy(text: string, { ms = 1600, status }: UseCopyOptions = {}) {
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
    if (status) announce({ label: status, icon: "check", tone: "success" });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), ms);
    return true;
  }, [text, ms, status]);

  return { copied, copy };
}
