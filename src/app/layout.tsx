import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel";
import { CloudflareAnalytics } from "@/components/cloudflare-analytics";
import { EclipseHeader } from "@/components/eclipse-header";
import { GridRails } from "@/components/grid-frame";
import { MotionProvider } from "@/components/motion-provider";
import { SoundProvider } from "@/components/sound-provider";
import { ThemeColorSync } from "@/components/theme-color-sync";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ViewTransitionClicks } from "@/components/view-transition-clicks";
import { cn } from "@/lib/utils";
import "./globals.css";

const DESCRIPTION =
  "Full-Stack Product Engineer in Kashmir and Bengaluru, working with teams anywhere. Building end-to-end products with NestJS, Next.js, and everything in between.";

export const metadata: Metadata = {
  metadataBase: new URL("https://aaqif.is-a.dev"),
  title: "Aaqif Shafi · Full-Stack Product Engineer",
  description: DESCRIPTION,
  openGraph: {
    title: "Aaqif Shafi · Full-Stack Product Engineer",
    description: DESCRIPTION,
    url: "/",
    siteName: "Aaqif Shafi",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aaqif Shafi · Full-Stack Product Engineer",
    description: DESCRIPTION,
    creator: "@aaqifshafi",
  },
};

/**
 * Edge-to-edge on phones (`viewportFit: cover`, content padded back with
 * `env(safe-area-inset-*)`), the keyboard resizes the layout on Android like
 * it does on iOS, and the status bar starts in the default (dark) page color;
 * `ThemeColorSync` keeps it in step when the theme is toggled. Zoom stays on.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#0c0c0b",
  colorScheme: "dark light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      // The page scrolls smoothly (globals.css); this tells Next to turn that
      // off during route changes, so a view transition's new snapshot (and a
      // back link's #work jump) lands where the page actually is.
      data-scroll-behavior="smooth"
      className={cn(
        GeistMono.variable,
        GeistPixelSquare.variable,
        "font-body",
      )}
      suppressHydrationWarning
    >
      <body className="relative flex min-h-dvh flex-col" suppressHydrationWarning>
        <EclipseHeader />
        <GridRails />
        <SoundProvider />
        <ViewTransitionClicks />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <ThemeColorSync />
          <MotionProvider>
            <TooltipProvider>
              {children}
            </TooltipProvider>
          </MotionProvider>
        </ThemeProvider>
        <CloudflareAnalytics />
      </body>
    </html>
  );
}
