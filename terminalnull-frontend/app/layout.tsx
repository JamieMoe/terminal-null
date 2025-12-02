import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "TerminalNull - Cyberpunk Code Breaking Game",
  description: "A cyberpunk-style code-breaking game using FHEVM",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-mono bg-terminal-black text-terminal-green">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

