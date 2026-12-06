import Link from "next/link";

import { DesignfolioLogo } from "@/components/icons/custom-icons";
import { workIconBrand, workIcons } from "@/components/icons/work-icons";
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
 * A product named inline in running text, in its own colors. Inside a
 * `WorkHoverPreview`, pointing at it (or focusing it) opens the same preview
 * window as Work's rows, with the product's clip. On touch there is no hover,
 * so a tap simply opens the product.
 */
export function BrandChip({ project }: BrandChipProps) {
  const href = project.liveUrl ?? `/work/${project.slug}`;
  const external = Boolean(project.liveUrl);
  const chip = cn(
    // Sized to sit inside a line of body text, not on top of it: 12px mono in
    // a 20px pill, centred on the line. The line-height of the paragraph
    // leaves room for it, so lines don't jump where it sits.
    "inline-flex h-5 items-center gap-1.5 rounded-md px-1.5 align-middle font-technical text-xs whitespace-nowrap transition-[filter,scale] duration-200 ease-snappy hover:brightness-125 active:scale-[0.97]",
    chipTone[project.icon] ?? "bg-surface-container text-primary",
  );
  const label = (
    <>
      <span aria-hidden>
        <BrandMark icon={project.icon} />
      </span>
      {project.company}
    </>
  );

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-preview-id={project.slug}
        {...sound("tap")}
        className={chip}
      >
        {label}
        <span className="sr-only">, opens in a new tab</span>
      </a>
    );
  }
  return (
    <Link href={href} data-preview-id={project.slug} {...sound("tap")} className={chip}>
      {label}
    </Link>
  );
}
