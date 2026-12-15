import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { one } from "@/lib/data";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Masuk" };

const ERRORS: Record<string, string> = {
  gagal: "Masuk gagal. Coba lagi.",
  terkonfirmasi: "Email Anda sudah terkonfirmasi. Silakan masuk dengan email dan PIN yang tadi dibuat.",
  kedaluwarsa: "Tautan konfirmasi sudah kedaluwarsa. Daftar lagi untuk mendapat tautan baru.",
};

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const err = one(sp.error);
  const turnstile = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "") !== "";
  return (
    <main className="grid min-h-dvh place-items-center bg-blue-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-blue-600 text-2xl font-extrabold text-white shadow-lg shadow-blue-600/30">K</div>
          <h1 className="text-2xl font-extrabold text-blue-800">Kaskuu</h1>
          <p className="mt-1 text-sm text-slate-600">Catatan keuangan yang mengisi dirinya sendiri.</p>
        </div>
        <div className="card">
          {err && (
            <p
              role="alert"
              className={`mb-3 rounded-lg px-3 py-2 text-sm font-medium ${err === "terkonfirmasi" ? "bg-blue-50 text-blue-800" : "bg-red-50 text-red-700"}`}
            >
              {ERRORS[err] ?? ERRORS.gagal}
            </p>
          )}
          <LoginForm
            next={safeNext(one(sp.next))}
            googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "true"}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? ""}
          />
        </div>
        <p className="mt-4 text-center text-xs text-slate-600">Data setiap akun terpisah dan hanya bisa dilihat pemiliknya.{turnstile ? " Dilindungi Cloudflare Turnstile." : ""}{" "}
          <Link href="/privasi" className="font-medium text-blue-800 underline underline-offset-2">Kebijakan Privasi</Link>
        </p>
      </div>
    </main>
  );
}
