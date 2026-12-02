import Image from "next/image";

import { DesignfolioLogo } from "@/components/icons/custom-icons";
import { workIconBrand, workIcons } from "@/components/icons/work-icons";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { ExperienceIcon, WorkProject } from "@/types/portfolio";

/**
 * Per product: a faint wash of the brand's own color, and an "ink" text color
 * picked per theme to stay readable on it. Neutral for anything unlisted.
 */
const chipTone: Partial<Record<ExperienceIcon, string>> = {
  designfolio: "bg-brand-designfolio/10 text-brand-designfolio-ink",
  peopleofbengaluru: "bg-brand-pob/10 text-brand-pob-ink",
  tapaway: "bg-brand-tapaway/10 text-brand-tapaway-ink",
};

/** The product's mark at text size: its real logo, or its app-icon tile. */
function BrandMark({ icon }: { icon: ExperienceIcon }) {
  if (icon === "designfolio") {
    return <DesignfolioLogo className="size-3.5 shrink-0" />;
  }
  const Icon = workIcons[icon];
  const brand = workIconBrand[icon];
  if (brand) {
    return (
      <span
        className={cn(
          "flex size-3.5 shrink-0 items-center justify-center rounded-[3px] bg-[var(--logo-bg)] text-[var(--logo-fg)]",
          brand,
        )}
      >
        <Icon className="size-2.5" />
      </span>
    );
  }
  return <Icon className="size-3.5 shrink-0" />;
}

export type BrandChipProps = {
  project: WorkProject;
};

/**
 * A product named inline in running text, in its own colors. Hovering (or
 * focusing) it previews the product: still frame, name, one-line summary. On
 * touch there is no hover, so a tap simply opens the product, which is what a
 * native link does.
 */
export function BrandChip({ project }: BrandChipProps) {
  const href = project.liveUrl ?? `/work/${project.slug}`;
  const external = Boolean(project.liveUrl);
  const still = project.video?.poster ?? project.image;

  return (
    <HoverCard openDelay={220} closeDelay={120}>
      {/* The trigger is Radix's own <a>, not `asChild`: this is a Server
          Component, and Slot can't clone a server-rendered child that arrives
          as a lazy reference, which left the link out and broke hydration. */}
      <HoverCardTrigger
        href={href}
        {...(external && { target: "_blank", rel: "noopener noreferrer" })}
        {...sound("tap")}
        className={cn(
          // Sized to sit inside a line of body text, not on top of it: 12px
          // mono in a 20px pill, centred on the line. The line-height of the
          // paragraph leaves room for it, so lines don't jump where it sits.
          "inline-flex h-5 items-center gap-1.5 rounded-md px-1.5 align-middle font-technical text-xs whitespace-nowrap transition-[filter,scale] duration-200 ease-snappy hover:brightness-125 active:scale-[0.97]",
          chipTone[project.icon] ?? "bg-surface-container text-primary",
        )}
      >
        <span aria-hidden>
          <BrandMark icon={project.icon} />
        </span>
        {project.company}
        {external && <span className="sr-only">, opens in a new tab</span>}
      </HoverCardTrigger>
      <HoverCardContent
        side="top"
        sideOffset={8}
        className="w-72 rounded-xl border border-border bg-popover p-1.5 shadow-xl shadow-black/25 ring-0"
      >
        {still && (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-border/60 bg-surface-container">
            <Image src={still} alt="" fill sizes="280px" className="object-cover" />
          </div>
        )}
        <div className="flex flex-col gap-1 px-2 pt-2.5 pb-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="shrink-0 font-pixel text-base text-primary">{project.company}</p>
            {project.liveLabel && (
              <span className="min-w-0 truncate font-technical text-[11px] text-outline">
                {project.liveLabel}
              </span>
            )}
          </div>
          <p className="line-clamp-3 font-technical text-xs leading-relaxed text-on-surface-variant">
            {project.blurb}
          </p>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
