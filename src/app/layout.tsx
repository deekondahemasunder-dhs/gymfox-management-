import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { BRAND } from "@/config/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — ${BRAND.subName}`,
    template: `%s | ${BRAND.name}`,
  },
  description: `${BRAND.tagline} ${BRAND.description}`,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-dark.svg",
    apple: "/icons/icon-dark.svg",
  },
};

export const viewport: Viewport = {
  themeColor: BRAND.colors.secondary,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-background text-foreground font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
