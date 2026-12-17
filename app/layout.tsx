import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Trimly AI", description: "Book a barber near you, with AI help" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
