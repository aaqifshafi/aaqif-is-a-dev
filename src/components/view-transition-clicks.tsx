"use client";

import { useEffect } from "react";

import { bindViewTransitionClicks } from "@/lib/view-transition-clicks";

/**
 * Keeps the page clickable while a route view transition plays (see
 * `bindViewTransitionClicks`). Renders nothing, so the tree beside it stays
 * server-rendered.
 */
export function ViewTransitionClicks() {
  useEffect(() => bindViewTransitionClicks(), []);
  return null;
}
