import "./globals.css";
import { Geist } from "next/font/google";
import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import FranzLink from "@/components/FranzLink";
import ThemeRegistry from "@/components/ThemeRegistry";

// Browser tab title; the tab icon comes from app/icon.svg, with favicon.ico for browsers without SVG icons
export const metadata: Metadata = {
  title: "Busable",
};

// Render every page per request instead of prerendering. Prerendered pages are sent with
// `s-maxage=31536000`, so the franzkieviet.com CDN (which proxies /busable) kept serving
// HTML from old deploys whose JS chunks no longer exist, and the page never hydrated.
// Dynamic pages are sent as `no-store`, so the CDN always fetches the current HTML.
export const dynamic = "force-dynamic";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={geist.variable}>
        {/* Collects MUI's styles into the <head> while rendering on the server. Without it they're written
            between elements, which React can report as a hydration mismatch. */}
        <AppRouterCacheProvider>
          <ThemeRegistry>
            {children}
            <FranzLink />
          </ThemeRegistry>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}