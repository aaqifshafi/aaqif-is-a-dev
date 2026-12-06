import { SectionShell } from "@/components/sections/section-shell";
import { ViewModeProvider, ViewToggle } from "@/components/view-mode";
import { WorkCollection } from "@/components/work-collection";
import { work } from "@/lib/portfolio-data";

export function Work() {
  return (
    // Opens on the large cards: the product clips are the strongest first look.
    <ViewModeProvider defaultMode="grid">
      <SectionShell id="work" kicker="experience" title="Work" action={<ViewToggle label="Work layout" grid="rows" />}>
        <WorkCollection projects={work.filter((project) => !project.hidden)} />
      </SectionShell>
    </ViewModeProvider>
  );
}
