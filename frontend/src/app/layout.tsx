import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://saphire.cv"),
  title: {
    default: "SAPHIRE — Timeless Elegance. Distinctly Yours.",
    template: "%s | SAPHIRE",
  },
  description:
    "Contemporary jewellery and timeless accessories. Discover thoughtfully crafted pieces, considered details, and everyday luxury at Saphire.",
  openGraph: { siteName: "SAPHIRE", type: "website", locale: "en_IN" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
