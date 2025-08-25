import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orbitex — High-Frequency Crypto Exchange",
  description: "Trade at orbital speed with an immersive terminal and clean UX.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
