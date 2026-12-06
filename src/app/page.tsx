import { PortfolioShell } from "@/components/portfolio-shell";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function HomePage() {
  return (
    <>
      <SiteHeader home />
      <PortfolioShell />
      <SiteFooter />
    </>
  );
}
