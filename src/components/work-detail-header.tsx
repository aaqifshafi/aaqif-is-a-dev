import { IconArrowUpRight } from "@tabler/icons-react";
import { ViewTransition } from "react";

import { ActiveBadge } from "@/components/active-badge";
import { workIcons } from "@/components/icons/work-icons";
import { ScrambleLink } from "@/components/scramble-link";
import type { WorkProject } from "@/types/portfolio";

export type WorkDetailHeaderProps = { project: WorkProject };

/**
 * The case study's title row. It has no entrance of its own: arriving from the
 * home page, the work card's name morphs into this title (shared
 * view-transition name), so a fade-in here would hide the morph's landing.
 */
export function WorkDetailHeader({ project }: WorkDetailHeaderProps) {
  const Icon = workIcons[project.icon];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface">
            <Icon className="size-5 text-on-surface-variant" />
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <ViewTransition name={`work-title-${project.slug}`} share="work-morph">
                <h1 className="font-pixel text-xl text-primary sm:text-2xl">
                  {project.company}
                </h1>
              </ViewTransition>
              {project.active && <ActiveBadge />}
            </div>
            {/* Role over dates on a phone, where the pair never fits one line (a
                wrapped line would start or end on the dot); one line from sm. */}
            <span className="flex flex-col font-technical text-[11px] text-outline sm:flex-row sm:flex-wrap sm:gap-x-[1ch]">
              <span>{project.role}</span>
              <span aria-hidden className="hidden sm:inline">·</span>
              <span className="whitespace-nowrap">{project.period}</span>
            </span>
          </div>
        </div>
        {project.liveUrl && (
          <span className="group flex shrink-0 items-center gap-1 font-technical text-[11px] text-outline">
            <ScrambleLink
              href={project.liveUrl}
              external
              className="relative tap-target transition-colors hover:text-primary"
            >
              {project.liveLabel ?? project.liveUrl}
            </ScrambleLink>
            <IconArrowUpRight className="size-3.5 text-outline transition-[transform,color] duration-200 ease-snappy group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
          </span>
        )}
      </div>
    </div>
  );
}
