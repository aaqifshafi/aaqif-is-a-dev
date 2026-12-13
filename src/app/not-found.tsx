import type { Metadata } from "next";

import { NotFoundSection } from "@/components/not-found-section";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Page not found · Aaqif Shafi",
};

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <NotFoundSection />
      <SiteFooter />
    </>
  );
}
