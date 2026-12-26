import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const title = "MedTrack | Hospital equipment maintenance";
const description = "Is this device safe to use? Scan its tag and know in a second.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title,
  description,
  // The card people see when the link is shared
  openGraph: { title, description, type: "website", images: [{ url: "/preview.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
