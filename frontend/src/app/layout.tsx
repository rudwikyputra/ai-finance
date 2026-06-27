import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Finance — Asisten Keuangan Pribadi",
  description: "Chatbot untuk mengelola keuangan pribadi dengan AI",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="h-dvh overflow-hidden bg-[var(--bg-secondary)] text-[var(--text-primary)] antialiased">
        {children}
      </body>
    </html>
  );
}
