import { ImageResponse } from "next/og";
import { loadOgFonts, OG } from "@/lib/og-fonts";

export const runtime = "nodejs";
export const alt = "Aaqif Shafi · Full-Stack Product Engineer";
export const size = { width: OG.W, height: OG.H };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const fonts = await loadOgFonts();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: OG.BG,
          backgroundImage: `linear-gradient(${OG.GRID} 1px, transparent 1px), linear-gradient(to right, ${OG.GRID} 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          padding: OG.SAFE,
          fontFamily: "GeistMono",
        }}
      >
        {/* Top — name + role */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              display: "flex",
              fontFamily: "GeistPixel",
              fontSize: 96,
              fontWeight: 400,
              color: OG.PRIMARY,
              letterSpacing: "2px",
              lineHeight: 1,
            }}
          >
            AAQIF SHAFI
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "GeistMono",
              fontSize: 26,
              fontWeight: 400,
              color: OG.MUTED,
              letterSpacing: "0.02em",
            }}
          >
            Full-Stack Product Engineer
          </div>
        </div>

        {/* Middle — main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontFamily: "GeistSans",
              fontSize: 64,
              fontWeight: 700,
              color: OG.PRIMARY,
              letterSpacing: "-2px",
              lineHeight: 1.1,
              maxWidth: 900,
            }}
          >
            I build products from idea to production.
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "GeistMono",
              fontSize: 24,
              fontWeight: 400,
              color: OG.MUTED,
              letterSpacing: "0.04em",
            }}
          >
            Frontend · Backend · Cloud & AI
          </div>
        </div>

        {/* Bottom — URL */}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div
            style={{
              display: "flex",
              fontFamily: "GeistMono",
              fontSize: 20,
              fontWeight: 400,
              color: OG.SUBTLE,
              letterSpacing: "0.04em",
            }}
          >
            aaqif.is-a.dev
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
