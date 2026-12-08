import "./globals.css";
import { Geist } from "next/font/google";
import type { Metadata } from "next";
import ThemeRegistry from "@/components/ThemeRegistry";

// Browser tab title; the favicon comes from app/favicon.ico
export const metadata: Metadata = {
  title: "Busable",
};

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
        <ThemeRegistry>{children}</ThemeRegistry>
      </body>
    </html>
  );
}