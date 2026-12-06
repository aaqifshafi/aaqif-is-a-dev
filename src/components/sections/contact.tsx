import { HireMe } from "@/components/hire-me";
import { SectionShell } from "@/components/sections/section-shell";

/** Hire me: what working together looks like, then the two ways to start. */
export function Contact() {
  return (
    <SectionShell id="contact" kicker="get in touch" title="Hire Me">
      <HireMe />
    </SectionShell>
  );
}
