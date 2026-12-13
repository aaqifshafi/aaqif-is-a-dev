import type { Metadata } from "next";
import { IconChevronLeft } from "@tabler/icons-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import { GridColumn } from "@/components/grid-frame";
import { Reveal } from "@/components/reveal";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { WorkDetailHeader } from "@/components/work-detail-header";
import { WorkDetailSections } from "@/components/work-detail-sections";
import { WorkDetailStack } from "@/components/work-detail-stack";
import { WorkMedia } from "@/components/work-media";
import { work } from "@/lib/portfolio-data";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return work.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = work.find((p) => p.slug === slug);
  if (!project) return {};
  return {
    title: `${project.company} — Aaqif Shafi`,
    description: project.blurb,
  };
}

export default async function WorkDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const project = work.find((p) => p.slug === slug);
  if (!project) notFound();

  return (
    <>
      <SiteHeader />
      <main className="flex w-full grow flex-col">
        <GridColumn className="flex grow flex-col gap-12 pt-4 pb-14 sm:pt-6 sm:pb-20">

          <Reveal immediate>
            {/* Back to this project's own card (hidden projects have none: the list's top). */}
            <Link
              href={project.hidden ? "/#work" : `/#work-${project.slug}`}
              className="relative inline-flex tap-target items-center gap-1.5 font-technical text-[11px] text-outline transition-colors hover:text-primary"
            >
              <IconChevronLeft className="size-3.5" />
              Work
            </Link>
          </Reveal>

          <WorkDetailHeader project={project} />

          {/* No entrance: from the home page, the work card's clip morphs into this one. */}
          {(project.video || project.image) && (
            <ViewTransition name={`work-media-${project.slug}`} share="work-morph">
              <WorkMedia
                project={project}
                priority
                sizes="(max-width: 672px) 100vw, 640px"
                className="rounded-xl border border-border"
              />
            </ViewTransition>
          )}

          <Reveal className="flex flex-col gap-3">
            <span className="font-technical text-[11px] uppercase tracking-widest text-outline">
              {"// product"}
            </span>
            <p className="font-technical text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              {project.product}
            </p>
          </Reveal>

          <WorkDetailSections sections={project.sections} />

          <WorkDetailStack tags={project.tags} />

        </GridColumn>
      </main>
      <SiteFooter />
    </>
  );
}
