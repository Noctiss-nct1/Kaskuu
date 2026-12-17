import Image from "next/image";
import Link from "next/link";
import { AuthBackdrop } from "@/components/auth-backdrop";
import { LoginForm } from "@/components/login-form";
import { one } from "@/lib/data";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Masuk") };
}

const ERRORS: Record<string, string> = {
  gagal: "Masuk gagal. Coba lagi.",
  terkonfirmasi: "Email Anda sudah terkonfirmasi. Silakan masuk dengan email dan PIN yang tadi dibuat.",
  kedaluwarsa: "Tautan konfirmasi sudah kedaluwarsa. Daftar lagi untuk mendapat tautan baru.",
};

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const t = await getT();
  const err = one(sp.error);
  const turnstile = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "") !== "";
  return (
    <main className="auth-bg grid min-h-dvh place-items-center px-4 py-10">
      <AuthBackdrop />
      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-6 text-center">
          <Image src="/icons/icon-192.png" alt="" width={96} height={96} priority className="mx-auto mb-3 size-24 rounded-[1.4rem] shadow-lg shadow-blue-900/15" />
          <h1 className="sr-only">Kaskuu</h1>
          <p className="mt-1 text-sm text-slate-600">{t("Catatan keuangan yang mengisi dirinya sendiri.")}</p>
        </div>
        <div className="card">
          {err && (
            <p
              role="alert"
              className={`mb-3 rounded-lg px-3 py-2 text-sm font-medium ${err === "terkonfirmasi" ? "bg-blue-50 text-blue-800" : "bg-red-50 text-red-700"}`}
            >
              {t(ERRORS[err] ?? ERRORS.gagal)}
            </p>
          )}
          <LoginForm
            next={safeNext(one(sp.next))}
            googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "true"}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? ""}
          />
        </div>
        <p className="mt-4 text-center text-xs text-slate-600">{t("Data setiap akun terpisah dan hanya bisa dilihat pemiliknya.")}{turnstile ? ` ${t("Dilindungi Cloudflare Turnstile.")}` : ""}{" "}
          <Link href="/privasi" className="font-medium text-blue-800 underline underline-offset-2">{t("Kebijakan Privasi")}</Link>
        </p>
      </div>
    </main>
  );
}
