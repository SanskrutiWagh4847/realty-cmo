import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RealtyCMO — AI Chief Marketing Officer for Flats & Plots",
  description:
    "Minimal AI CMO web app for real estate sales analysis, sales prediction, Instagram post & reel generation with approval workflow, and secure strategy chatbot.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
