import type { Metadata } from "next";
import { Suspense } from "react";
import { Cairo } from "next/font/google";
import { Nav } from "@/components/Nav";
import "./globals.css";

// Cairo covers both Latin and Arabic, so badge names and Arabic answers look right.
const cairo = Cairo({ subsets: ["latin", "arabic"], variable: "--font-cairo" });

export const metadata: Metadata = {
  title: "Union Scores",
  description: "Daily questions, points and bragging rights for the team",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cairo.variable}>
      <body>
        <Suspense fallback={<div className="nav" />}>
          <Nav />
        </Suspense>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
