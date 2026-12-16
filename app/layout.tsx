import type { Metadata, Viewport } from "next";
import { profile } from "../data/profile";
import "./globals.css";
export const viewport: Viewport = {
  themeColor: "#08080a",
  viewportFit: "cover",
};
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://163.5.229.100"),
  title: { default: profile.title, template: "%s — ТАКТ" },
  description: profile.description,
  openGraph: {
    type: "website",
    siteName: profile.brand,
    images: ["/share.jpg"],
    locale: "ru_RU",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={profile.lang}>
      <head>
        <link
          rel="preload"
          as="font"
          type="font/ttf"
          href="/art/inter.ttf"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
