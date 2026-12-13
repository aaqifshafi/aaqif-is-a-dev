"use client";

import { IconArrowUpRight } from "@tabler/icons-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { ViewTransition } from "react";

import { ActiveBadge } from "@/components/active-badge";
import { Reveal } from "@/components/reveal";
import { TagChip } from "@/components/tag-chip";
import { useViewMode } from "@/components/view-mode";
import { WorkLogoTile } from "@/components/work-logo-tile";
import { WorkMedia } from "@/components/work-media";
import { WorkHoverPreview } from "@/components/work-preview";
import { useHeightMorph } from "@/hooks/use-height-morph";
import { dateTones, periodEnd, type DateTone } from "@/lib/date-tone";
import { morph } from "@/lib/motion";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { WorkProject } from "@/types/portfolio";

/**
 * Motion corrects a corner radius for the scale of a layout animation only
 * when it owns the value, so the items' radius is set here (the `rounded-xl`
 * token, 14px) rather than with the class.
 */
const ITEM_RADIUS = 14;

/**
 * Grid-only content fades in once its card has mostly grown, and clears almost
 * at once when it shrinks, so mid-morph you see the cards and their headers
 * travelling rather than half-faded clips overlapping.
 */
const gridOnly = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { ...morph, duration: 0.35, delay: 0.1 } },
  exit: { opacity: 0, transition: { ...morph, duration: 0.12 } },
};

/**
 * The clip waits a little longer: the header starts where the clip will be and
 * slides down past it, so the clip shows once the header has mostly cleared it.
 */
const gridMedia = {
  ...gridOnly,
  animate: { opacity: 1, transition: { ...morph, duration: 0.3, delay: 0.2 } },
};

export type WorkCollectionProps = {
  projects: WorkProject[];
};

/**
 * The Work section's projects, as a list of rows or as large cards, one per
 * row at every width, each led by its product clip (the toggle lives in the
 * section's title band).
 *
 * Switching morphs one layout into the other: every item is the same element
 * in both, so it travels and resizes to its new place (Motion `layout`), the
 * header inside it (logo, name, role) slides along unscaled, the clip and
 * description fade in or out as the card grows or shrinks, and the section's
 * height follows on the same curve so the page below glides with it.
 *
 * In the list, hovering a row opens a small preview window with that
 * project's clip.
 *
 * Each card's clip and name share view-transition names with its case study
 * page (`/work/[slug]`), so going there from the home page (the palette's
 * case studies, a card without a live site) morphs them into its hero and
 * title, and coming back morphs them home. The cards themselves still link
 * where they always have.
 */
export function WorkCollection({ projects }: WorkCollectionProps) {
  const { mode } = useViewMode();
  const grid = mode === "grid";
  const frame = useHeightMorph<HTMLDivElement>(mode);
  const tones = dateTones(projects.map((project) => periodEnd(project.period)));

  return (
    <Reveal>
      <MotionConfig transition={morph} reducedMotion="user">
        <div ref={frame} className="[overflow-anchor:none]">
          <WorkHoverPreview projects={projects} enabled={!grid}>
            <ul className={cn("group/list flex flex-col", grid ? "gap-4" : "gap-1")}>
              {projects.map((project, index) => (
                <WorkItem key={project.slug} project={project} grid={grid} dateTone={tones[index]} />
              ))}
            </ul>
          </WorkHoverPreview>
        </div>
      </MotionConfig>
    </Reveal>
  );
}

type WorkItemProps = {
  project: WorkProject;
  grid: boolean;
  /** The period's colour: the more recent its end, the brighter. */
  dateTone: DateTone;
};

/**
 * One project: a row in the list, a card in the grid. The company name is the
 * link, stretched over the whole item with `::after`, so all of it is
 * clickable while the link keeps a short accessible name and the clip's pause
 * button can sit above it without nesting interactive elements.
 */
function WorkItem({ project, grid, dateTone }: WorkItemProps) {
  const external = Boolean(project.liveUrl);
  const href = project.liveUrl ?? `/work/${project.slug}`;
  const hasMedia = Boolean(project.video ?? project.image);

  return (
    <motion.li
      layout
      // The case study's back link lands here (`/#work-<slug>`), so you come
      // back to the card you left, and its clip and name morph home into it.
      id={`work-${project.slug}`}
      data-preview-id={project.slug}
      style={{ borderRadius: ITEM_RADIUS }}
      className={cn(
        "group relative overflow-hidden border",
        "transition-[background-color,border-color,opacity] duration-200 ease-snappy",
        "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ring",
        grid
          ? "border-border bg-surface hover:border-border-strong hover:bg-surface-container-low"
          : "border-transparent hover:bg-surface group-has-[li:hover]/list:opacity-50 hover:opacity-100",
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {grid && hasMedia && (
          <motion.div key="media" layout {...gridMedia}>
            <ViewTransition name={`work-media-${project.slug}`} share="work-morph">
              <WorkMedia project={project} className="border-b border-border" />
            </ViewTransition>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn("flex flex-col gap-3", grid ? "p-5 sm:p-6" : "px-3 py-3")}>
        <motion.div layout="position" className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <WorkLogoTile icon={project.icon} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <ViewTransition name={`work-title-${project.slug}`} share="work-morph">
                  <h3 className="font-pixel text-base text-primary">
                    <Link
                      href={href}
                      {...(external && { target: "_blank", rel: "noopener noreferrer" })}
                      {...sound("click")}
                      className="outline-none after:absolute after:inset-0 after:content-['']"
                    >
                      {project.company}
                      {external && (
                        <span className="sr-only">{`, opens ${project.liveLabel ?? "the live product"} in a new tab`}</span>
                      )}
                    </Link>
                  </h3>
                </ViewTransition>
                {project.active && <ActiveBadge />}
              </div>
              {grid ? (
                // Role over dates on a phone, so a wrapped line never starts or
                // ends on the dot; one line from sm.
                <span className="flex flex-col font-technical text-[11px] text-outline sm:flex-row sm:flex-wrap sm:gap-x-[1ch]">
                  <span>{project.role}</span>
                  <span aria-hidden className="hidden sm:inline">·</span>
                  <span className={cn("whitespace-nowrap", dateTone)}>{project.period}</span>
                </span>
              ) : (
                // One line in the list: the role gives way, the dates never do.
                <span className="flex min-w-0 gap-[1ch] font-technical text-[11px] text-outline">
                  <span className="truncate">{project.role}</span>
                  <span aria-hidden>·</span>
                  <span className={cn("shrink-0 whitespace-nowrap", dateTone)}>{project.period}</span>
                </span>
              )}
            </div>
          </div>
          <IconArrowUpRight
            aria-hidden
            className="size-4 shrink-0 text-outline transition-[translate,color] duration-200 ease-snappy group-hover:text-primary [@media(hover:hover)]:group-hover:-translate-y-0.5 [@media(hover:hover)]:group-hover:translate-x-0.5"
          />
        </motion.div>

        <AnimatePresence initial={false} mode="popLayout">
          {grid && (
            <motion.div key="details" layout {...gridOnly} className="flex flex-col gap-3">
              <p className="font-technical text-xs leading-relaxed text-pretty text-on-surface-variant">
                {project.blurb}
              </p>
              <ul className="flex flex-wrap gap-1.5" aria-label="Tech stack">
                {project.tags.map((tag) => (
                  <li key={tag}>
                    <TagChip tag={tag} />
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.li>
  );
}
