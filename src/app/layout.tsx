import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vivek Enterprises — Real Estate & Marketing Suite",
  description:
    "Workspace for Vivek Enterprises (Flats & Plots): Instagram Content Studio, Live Instagram tracking, PDF AI assistant, and 3/6/9-month sales prediction.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f6f5f0] text-zinc-900 antialiased selection:bg-[#1f6e43]/15 selection:text-[#1f6e43]">
        {children}
      </body>
    </html>
  );
}
