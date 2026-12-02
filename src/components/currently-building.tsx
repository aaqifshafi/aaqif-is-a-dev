import { Fragment } from "react";

import { BrandChip } from "@/components/brand-chip";
import { profile, work } from "@/lib/portfolio-data";
import { cn } from "@/lib/utils";

export type CurrentlyBuildingProps = {
  className?: string;
};

/** "Currently building A and B." with each product as a brand-colored chip. */
export function CurrentlyBuilding({ className }: CurrentlyBuildingProps) {
  const projects = profile.currently
    .map((slug) => work.find((project) => project.slug === slug))
    .filter((project) => project !== undefined);

  if (projects.length === 0) return null;

  return (
    <p
      className={cn(
        "text-[13px] leading-[1.8] text-pretty text-on-surface-variant sm:text-sm",
        className,
      )}
    >
      Currently building{" "}
      {projects.map((project, i) => (
        <Fragment key={project.slug}>
          {i > 0 && (i === projects.length - 1 ? " and " : ", ")}
          <BrandChip project={project} />
        </Fragment>
      ))}
      .
    </p>
  );
}
