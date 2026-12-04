import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Financial dashboard",
  description: "Single-owner bookkeeping dashboard. Code computes every figure.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-zinc-900 antialiased">{children}</body>
    </html>
  );
}
