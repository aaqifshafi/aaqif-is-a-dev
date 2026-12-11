"use client";

import { useEffect } from "react";
import { MorphIcon } from "@/components/morph-icon";
import { centreOf, useToggleTheme } from "@/hooks/use-toggle-theme";
import { cn } from "@/lib/utils";

export type ThemeToggleProps = { className?: string };

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { isDark, toggle } = useToggleTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement).isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "t" || e.key === "T") toggle();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  return (
    <button
      type="button"
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      data-theme-toggle
      onClick={(e) => toggle(centreOf(e.currentTarget))}
      className={cn(
        "flex size-8 items-center justify-center text-on-surface-variant transition-[color,scale,translate] duration-150 ease-snappy hover:text-primary active:scale-90",
        className,
      )}
    >
      <MorphIcon name={isDark ? "moon" : "sun"} className="size-4.5" />
    </button>
  );
}
