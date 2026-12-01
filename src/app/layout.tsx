import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SocraticDebug AI — Agentic Coding Coach",
  description:
    "Two-stage Socratic debugging coach powered by Gemini 3.8 Flash with deterministic anti-leak guardrails.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30 selection:text-indigo-100">
        {children}
      </body>
    </html>
  );
}
