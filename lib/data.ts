import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { AccountWithBalance, Category } from "./types";

/** Pengguna yang sedang login. Belum login → ke halaman masuk. Data tiap akun dipisahkan oleh RLS di database. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  // Verifikasi token secara lokal (tanpa panggilan jaringan). Sesi yang dicabut dari perangkat lain tetap
  // dianggap sah sampai tokennya habis masa berlaku (maks. sekitar 1 jam); proxy.ts menyegarkan token itu.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  const user = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
  return { supabase, user };
});

export const getAccounts = cache(async (): Promise<AccountWithBalance[]> => {
  const { supabase } = await getSession();
  const [withWallet, { data: balances }] = await Promise.all([
    supabase.from("accounts").select("id,name,kind,bank_key,wallet_key,last4,opening_balance,archived").order("created_at"),
    supabase.from("account_balances").select("account_id,balance"),
  ]);
  // Bila kolom wallet_key belum dibuat di database (SQL belum dijalankan), tetap tampilkan akun tanpa itu.
  const accounts = withWallet.error
    ? (await supabase.from("accounts").select("id,name,kind,bank_key,last4,opening_balance,archived").order("created_at")).data
    : withWallet.data;
  const bal = new Map<string, number>((balances ?? []).map((b) => [b.account_id, Number(b.balance)]));
  return (accounts ?? []).map((a) => ({
    ...a,
    opening_balance: Number(a.opening_balance),
    balance: bal.get(a.id) ?? Number(a.opening_balance),
  }));
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const { supabase } = await getSession();
  const { data } = await supabase.from("categories").select("id,name,icon,type").order("type", { ascending: false }).order("name");
  return data ?? [];
});

export const getPendingCount = cache(async (): Promise<number> => {
  const { supabase } = await getSession();
  const { count } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("status", "perlu_ditinjau");
  return count ?? 0;
});

export const getProfile = cache(async () => {
  const { supabase, user } = await getSession();
  const { data } = await supabase.from("profiles").select("ingest_token,email").eq("id", user.id).single();
  return data as { ingest_token: string; email: string } | null;
});

/** Nilai satu parameter URL (Next memberi string | string[] | undefined). */
export function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Ambil SEMUA baris dengan membaca per halaman 1.000 (batas bawaan PostgREST), supaya total tidak terpotong diam-diam.
 * Query harus punya urutan yang stabil.
 */
export async function pageAll<T>(
  run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  maxRows = 50_000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < maxRows; from += 1000) {
    const { data, error } = await run(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  return out;
}
