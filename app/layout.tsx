import type { Metadata } from "next";
import Script from "next/script";
import { christmasDecorations } from "@/lib/christmas.mjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "SMA Center",
  description: "资源、指标与事件面板。",
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="antialiased">
        <div dangerouslySetInnerHTML={{ __html: christmasDecorations() }} />
        {children}
        <Script src="/christmas.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
