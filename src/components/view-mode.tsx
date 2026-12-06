"use client";

import { IconLayoutGrid, IconLayoutList, IconLayoutRows, type Icon } from "@tabler/icons-react";
import { createContext, useContext, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

export type ViewMode = "list" | "grid";

type ViewModeContextValue = { mode: ViewMode; setMode: (mode: ViewMode) => void };

const ViewModeContext = createContext<ViewModeContextValue | null>(null);

export type ViewModeProviderProps = {
  children: ReactNode;
  defaultMode?: ViewMode;
};

/**
 * Shares one section's layout (list or grid) between its toggle, which sits in
 * the section's title band, and its collection further down. Wraps a Server
 * Component section without making it a client one: the section is passed
 * through as children.
 */
export function ViewModeProvider({ children, defaultMode = "list" }: ViewModeProviderProps) {
  const [mode, setMode] = useState<ViewMode>(defaultMode);
  return <ViewModeContext value={{ mode, setMode }}>{children}</ViewModeContext>;
}

export function useViewMode(): ViewModeContextValue {
  const value = useContext(ViewModeContext);
  if (!value) throw new Error("useViewMode must be used inside a ViewModeProvider");
  return value;
}

const options: { mode: ViewMode; label: string }[] = [
  { mode: "list", label: "List view" },
  { mode: "grid", label: "Grid view" },
];

/**
 * The grid option's glyph pictures the grid it opens: a tiled `grid`, or
 * `rows` for one large card per row.
 */
export type GridGlyph = "grid" | "rows";

const glyphs: Record<ViewMode | GridGlyph, Icon> = {
  list: IconLayoutList,
  grid: IconLayoutGrid,
  rows: IconLayoutRows,
};

function OptionGlyph({ mode, grid }: { mode: ViewMode; grid: GridGlyph }) {
  const Glyph = glyphs[mode === "list" ? "list" : grid];
  return <Glyph aria-hidden className="size-3.5" stroke={1.75} />;
}

export type ViewToggleProps = {
  /** What the toggle lays out, e.g. "Work layout". */
  label: string;
  /** The grid option's glyph; match it to the grid's layout. */
  grid?: GridGlyph;
  className?: string;
};

/**
 * A two-way segmented control for list and grid. A radio group, so arrow keys
 * move between the options and Tab lands only on the selected one. The thumb
 * slides on the compositor (translate) with the same curve and length as the
 * layout morph it starts, so the press and the change read as one move.
 */
export function ViewToggle({ label, grid = "grid", className }: ViewToggleProps) {
  const { mode, setMode } = useViewMode();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const current = options.findIndex((o) => o.mode === mode);
    const next = (current + step + options.length) % options.length;
    setMode(options[next].mode);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("relative flex shrink-0 rounded-full border border-border bg-surface/60 p-0.5", className)}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-0.5 left-0.5 size-8 rounded-full border border-border bg-background shadow-xs md:size-7",
          "transition-[translate] duration-450 ease-drawer",
          mode === "grid" && "translate-x-full",
        )}
      />
      {options.map(({ mode: option, label: optionLabel }, k) => {
        const checked = mode === option;
        return (
          <button
            key={option}
            ref={(el) => {
              refs.current[k] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={optionLabel}
            tabIndex={checked ? 0 : -1}
            onClick={() => setMode(option)}
            {...sound("tap")}
            className={cn(
              "relative flex size-8 cursor-pointer items-center justify-center rounded-full md:size-7",
              "transition-[color,scale] duration-150 ease-snappy active:scale-[0.92]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              // a 44px hit area on touch, without growing the control
              "after:absolute after:-inset-x-0.5 after:-inset-y-1.5 after:content-['']",
              checked ? "text-primary" : "text-outline hover:text-on-surface-variant",
            )}
          >
            <OptionGlyph mode={option} grid={grid} />
          </button>
        );
      })}
    </div>
  );
}
