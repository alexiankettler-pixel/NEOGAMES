import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ConsentProvider } from "@/components/Consent";
import { Header } from "@/components/Header";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: `${SITE_NAME} — jeux 3D, horreur et simulation`, template: `%s · ${SITE_NAME}` },
  description: SITE_TAGLINE,
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { title: SITE_NAME, description: SITE_TAGLINE, type: "website" },
};

export const viewport: Viewport = { themeColor: "#0b0b14", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <AuthProvider>
          <ConsentProvider>
            <Header />
            <main className="container">{children}</main>
            <footer className="footer">
              <span>© {new Date().getFullYear()} {SITE_NAME}</span>
              <Link href="/legal">Mentions légales &amp; confidentialité</Link>
            </footer>
          </ConsentProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
