import { CertCollection } from "@/components/cert-collection";
import { SectionShell } from "@/components/sections/section-shell";
import { ViewModeProvider, ViewToggle } from "@/components/view-mode";
import { certifications } from "@/lib/portfolio-data";

export function Certifications() {
  return (
    <ViewModeProvider>
      <SectionShell
        id="certifications"
        kicker="credentials"
        title="Certifications"
        action={<ViewToggle label="Certifications layout" />}
      >
        <CertCollection certs={certifications} />
      </SectionShell>
    </ViewModeProvider>
  );
}
