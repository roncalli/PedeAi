import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AuthStatus } from "@/components/auth-status";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "PedeAi",
  description: "Marketplace de delivery PWA para cidades pequenas.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={manrope.variable}>
        <Providers>
          <div className="mx-auto flex w-full max-w-7xl justify-end px-4 py-4 sm:px-6 lg:px-8">
            <AuthStatus />
          </div>
          {children}
        </Providers>
      </body>
    </html>
  );
}
