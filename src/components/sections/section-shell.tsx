import type { ReactNode } from "react";

import { GridBand, GridColumn } from "@/components/grid-frame";
import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";

export type SectionShellProps = {
  id: string;
  /** Short category label rendered above the title. */
  kicker: string;
  title: string;
  children: ReactNode;
  /** Overrides the content column's padding, for a section whose content brings its own frame. */
  contentClassName?: string;
  /** A control for the section's content (a layout toggle), set on the right of the title band. */
  action?: ReactNode;
  /** The title's level: `h1` when the section is the whole page (the 404). */
  titleAs?: "h1" | "h2";
};

export function SectionShell({
  id,
  kicker,
  title,
  children,
  contentClassName,
  action,
  titleAs: Title = "h2",
}: SectionShellProps) {
  return (
    // tabIndex -1 lets the ⌘K menu move focus here after jumping, so keyboard
    // and screen-reader users land in the section, not just scroll past it.
    <section id={id} aria-labelledby={`${id}-title`} tabIndex={-1} className="outline-none">
      <GridBand>
        <Reveal className="flex items-end justify-between gap-4 py-5">
          <div className="flex flex-col gap-0.5">
            <span aria-hidden className="font-technical text-[11px] uppercase tracking-widest text-outline">
              {"// "}{kicker}
            </span>
            <Title id={`${id}-title`} className="font-pixel text-xl text-primary sm:text-2xl">{title}</Title>
          </div>
          {action}
        </Reveal>
      </GridBand>
      <GridColumn className={cn("flex flex-col gap-6 py-10 sm:py-14", contentClassName)}>
        {children}
      </GridColumn>
    </section>
  );
}
