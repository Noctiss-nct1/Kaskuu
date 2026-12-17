import type { Metadata, Viewport } from "next";
import Image from "next/image";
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

// Lapisan logo intro, dari belakang ke depan (urutan DOM = urutan tumpukan).
const INTRO_LAYERS = ["uang", "bayangan", "dompet", "koin", "batang1", "batang2", "batang3", "teks"];

// Intro logo: tampil sekali per sesi (aplikasi dibuka), dilewati bila HP diatur "kurangi animasi".
const INTRO_SCRIPT = `(function(){try{if(matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("kaskuu-intro"))return;sessionStorage.setItem("kaskuu-intro","1");document.documentElement.setAttribute("data-intro","1")}catch(e){}})()`;

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("kaskuu-tampilan")||"sistem";var d=t==="gelap"||(t==="sistem"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Terapkan pilihan tampilan (terang/gelap/ikut HP) sebelum halaman digambar, supaya tidak berkedip. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <div className="intro" aria-hidden="true">
          <div className="intro-logo">
            {INTRO_LAYERS.map((n) => (
              <Image key={n} src={`/icons/intro/${n}.png`} alt="" width={379} height={377} priority unoptimized className={`il-${n}`} />
            ))}
          </div>
        </div>
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
