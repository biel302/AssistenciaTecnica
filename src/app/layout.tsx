import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const plex = localFont({
  src: "../../node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
  weight: "100 700",
  variable: "--fonte",
});

export const metadata: Metadata = {
  title: { default: "Assistência Técnica", template: "%s | Assistência Técnica" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#123a5c" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={plex.variable}>
      <body>{children}</body>
    </html>
  );
}
