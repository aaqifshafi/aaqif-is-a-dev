import type { Metadata } from "next";
import { BlogComingSoon } from "@/components/blog-coming-soon";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Blog · Aaqif Shafi",
  description: "Writing on software engineering, product development, and full-stack systems.",
};

export default function BlogPage() {
  return (
    <>
      <SiteHeader />
      <BlogComingSoon />
      <SiteFooter />
    </>
  );
}
