import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sitekeeper — Your website, remembered",
  description: "Maintain your website with persistent knowledge, reviewed proposals, and the AI you already use.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
