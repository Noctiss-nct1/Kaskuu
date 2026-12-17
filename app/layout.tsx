import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/components/lang-provider";
import { getLang, getT } from "@/lib/i18n/server";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
  title: { default: "Kaskuu", template: "%s · Kaskuu" },
  description: t("Pencatat keuangan pribadi yang mengisi transaksinya sendiri dari email dan notifikasi bank."),
  applicationName: "Kaskuu",
  appleWebApp: { capable: true, title: "Kaskuu", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = {
  themeColor: "#193877",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("kaskuu-tampilan")||"sistem";var d=t==="gelap"||(t==="sistem"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Terapkan pilihan tampilan (terang/gelap/ikut HP) sebelum halaman digambar, supaya tidak berkedip. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full"><LangProvider lang={lang}>{children}</LangProvider></body>
    </html>
  );
}
