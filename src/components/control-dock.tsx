"use client";

import { useRef, useState } from "react";

import { CommandMenu } from "@/components/command-menu";
import { Reveal } from "@/components/reveal";
import { SoundToggle } from "@/components/sound-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { bootDelay } from "@/lib/motion";

const iconButton =
  "size-9 rounded-full transition-[color,background-color,scale] hover:bg-(--glass-fill-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:size-8";

/**
 * How long after the palette closes its trigger's tooltip stays quiet (ms):
 * past the sheet's 500ms exit, when focus comes back to the trigger.
 */
const TIP_QUIET_MS = 800;

/**
 * The Search tooltip, kept off while the palette is open: a ⌘K pressed with
 * the pointer still on the button would otherwise leave it floating over the
 * palette, and focus coming back to the button on close would reopen it.
 */
function useSearchTip() {
  const [open, setOpen] = useState(false);
  const palette = useRef({ open: false, closedAt: 0 });

  const onTipChange = (next: boolean) => {
    const { open: paletteOpen, closedAt } = palette.current;
    if (next && (paletteOpen || performance.now() - closedAt < TIP_QUIET_MS)) return;
    setOpen(next);
  };

  const onPaletteChange = (next: boolean) => {
    if (next) setOpen(false);
    else if (palette.current.open) palette.current.closedAt = performance.now();
    palette.current.open = next;
  };

  return { open, onTipChange, onPaletteChange };
}

/**
 * The site's only chrome: search, sound and theme in one floating glass
 * capsule. It sits on the profile row under the sky, then holds to the top
 * right of the column as the page scrolls (the sticky rail in `SiteHeader`).
 * Search is the navigation: every section, project and page is in ⌘K.
 *
 * One client module on purpose: when a Server Component passes the Radix
 * `Tooltip` elements as children through the separate client `Reveal`, the
 * two chunks hydrate independently and React can reach the reveal before the
 * tooltip trigger is ready, which throws a hydration mismatch.
 */
export function ControlDock() {
  const searchTip = useSearchTip();

  return (
    <Reveal immediate delay={bootDelay.dock}>
      <div className="glass relative flex h-11 items-center gap-0.5 rounded-full p-1 md:h-10">
        <Tooltip open={searchTip.open} onOpenChange={searchTip.onTipChange}>
          <TooltipTrigger asChild>
            <span className="flex">
              <CommandMenu onOpenChange={searchTip.onPaletteChange} />
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={8}>
            <span className="font-technical text-[10px]">Search everything</span>
            <kbd data-slot="kbd" className="ml-0.5 font-technical text-[10px]">⌘K</kbd>
          </TooltipContent>
        </Tooltip>
        <span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex">
              <SoundToggle className={iconButton} />
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={8}>
            <span className="font-technical text-[10px]">Toggle sound</span>
            <kbd data-slot="kbd" className="ml-0.5 font-technical text-[10px]">M</kbd>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex">
              <ThemeToggle className={iconButton} />
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={8}>
            <span className="font-technical text-[10px]">Toggle theme</span>
            <kbd data-slot="kbd" className="ml-0.5 font-technical text-[10px]">T</kbd>
          </TooltipContent>
        </Tooltip>
      </div>
    </Reveal>
  );
}
