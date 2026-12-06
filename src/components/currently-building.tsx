import { Fragment } from "react";

import { BrandChip } from "@/components/brand-chip";
import { WorkHoverPreview } from "@/components/work-preview";
import { profile, work } from "@/lib/portfolio-data";
import { cn } from "@/lib/utils";

export type CurrentlyBuildingProps = {
  className?: string;
};

/**
 * "Currently building A and B." with each product as a brand-colored chip.
 * Pointing at one opens the same preview window as Work's rows, with that
 * product's clip; between the two it stays up and crossfades.
 */
export function CurrentlyBuilding({ className }: CurrentlyBuildingProps) {
  const projects = profile.currently
    .map((slug) => work.find((project) => project.slug === slug))
    .filter((project) => project !== undefined);

  if (projects.length === 0) return null;

  return (
    <WorkHoverPreview projects={projects} className={cn("w-fit", className)}>
      <p className="text-[13px] leading-[1.8] text-pretty text-on-surface-variant sm:text-sm">
        Currently building{" "}
        {projects.map((project, i) => (
          <Fragment key={project.slug}>
            {i > 0 && (i === projects.length - 1 ? " and " : ", ")}
            <BrandChip project={project} />
          </Fragment>
        ))}
        .
      </p>
    </WorkHoverPreview>
  );
}
