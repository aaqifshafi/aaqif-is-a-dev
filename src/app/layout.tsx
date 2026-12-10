import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel";
import { CloudflareAnalytics } from "@/components/cloudflare-analytics";
import { GridRails } from "@/components/grid-frame";
import { InspectMode } from "@/components/inspect-mode";
import { MotionProvider } from "@/components/motion-provider";
import { SlowMotion } from "@/components/slow-motion";
import { SoundProvider } from "@/components/sound-provider";
import { ThemeColorSync } from "@/components/theme-color-sync";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import "./globals.css";

const DESCRIPTION =
  "Full-Stack Product Engineer based in Kashmir, India. Building end-to-end products with NestJS, Next.js, and everything in between.";

export const metadata: Metadata = {
  metadataBase: new URL("https://aaqif.is-a.dev"),
  title: "Aaqif Shafi — Full-Stack Product Engineer",
  description: DESCRIPTION,
  openGraph: {
    title: "Aaqif Shafi — Full-Stack Product Engineer",
    description: DESCRIPTION,
    url: "/",
    siteName: "Aaqif Shafi",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aaqif Shafi — Full-Stack Product Engineer",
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
      className={cn(
        GeistMono.variable,
        GeistPixelSquare.variable,
        "font-body",
      )}
      suppressHydrationWarning
    >
      <body className="relative flex min-h-dvh flex-col" suppressHydrationWarning>
        <GridRails />
        <SoundProvider />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <ThemeColorSync />
          <MotionProvider>
            <TooltipProvider>{children}</TooltipProvider>
            <SlowMotion />
            <InspectMode />
          </MotionProvider>
        </ThemeProvider>
        <CloudflareAnalytics />
      </body>
    </html>
  );
}
