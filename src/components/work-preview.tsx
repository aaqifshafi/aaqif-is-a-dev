"use client";

import Image from "next/image";
import type { ReactNode } from "react";

import { HoverPreview, type PreviewItem } from "@/components/hover-preview";
import { PreviewVideo } from "@/components/preview-video";
import { WorkLogoTile } from "@/components/work-logo-tile";
import type { WorkProject } from "@/types/portfolio";

/** The project's site host for the preview's title bar, or its case study path. */
function siteLabel(project: WorkProject): string {
  if (!project.liveUrl) return `aaqif.is-a.dev/work/${project.slug}`;
  return new URL(project.liveUrl).host.replace(/^www\./, "");
}

type WorkPreviewProps = { project: WorkProject; active: boolean };

/** What the window shows for a project: its clip, else its screenshot, else its logo. */
function WorkPreview({ project, active }: WorkPreviewProps) {
  if (project.video) return <PreviewVideo video={project.video} active={active} />;
  if (project.image) {
    return <Image src={project.image} alt="" fill sizes="320px" className="object-cover" />;
  }
  return (
    <div className="flex size-full items-center justify-center">
      <WorkLogoTile icon={project.icon} className="size-12" />
    </div>
  );
}

export type WorkHoverPreviewProps = {
  projects: WorkProject[];
  /** Off where every item already shows its media (Work's grid). */
  enabled?: boolean;
  /** For the wrapper that listens for the pointer, e.g. `w-fit` around a line of text. */
  className?: string;
  children: ReactNode;
};

/**
 * The hover preview window for projects, wherever they're named: Work's rows
 * and the products in the bio's "Currently building" line. Anything inside
 * marked `data-preview-id={project.slug}` opens it.
 */
export function WorkHoverPreview({ projects, enabled = true, className, children }: WorkHoverPreviewProps) {
  const items: PreviewItem[] = projects.map((project) => ({
    id: project.slug,
    label: siteLabel(project),
    render: (active) => <WorkPreview project={project} active={active} />,
  }));

  return (
    <HoverPreview items={items} enabled={enabled} frameClassName="aspect-[16/10]" className={className}>
      {children}
    </HoverPreview>
  );
}
