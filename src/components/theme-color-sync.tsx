"use client";

import { useEffect } from "react";

function syncThemeColor() {
  const color = getComputedStyle(document.documentElement)
    .getPropertyValue("--background")
    .trim();
  if (!color) return;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  if (meta.content !== color) meta.content = color;
}

/**
 * Keeps the phone's status bar and browser chrome the same color as the page.
 * The theme is a class toggle (not the OS setting), so a `media`-scoped
 * `theme-color` can't follow it. This watches the root's class and rewrites
 * the tag from the live `--background` token. It observes the class rather
 * than next-themes state because the provider applies the class in its own
 * effect, after a child's effect would have already read the old color.
 * Renders nothing.
 */
export function ThemeColorSync() {
  useEffect(() => {
    syncThemeColor();
    const observer = new MutationObserver(syncThemeColor);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  return null;
}
