import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { SavingsGoal } from "./savings";
import type { AccountWithBalance, Category, CustomProvider, Installment, InstallmentPayment } from "./types";
import { isMissingKind } from "./wallets";

/** Pengguna yang sedang login. Belum login → ke halaman masuk. Data tiap akun dipisahkan oleh RLS di database. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  // Verifikasi token secara lokal (tanpa panggilan jaringan). Sesi yang dicabut dari perangkat lain tetap
  // dianggap sah sampai tokennya habis masa berlaku (maks. sekitar 1 jam); proxy.ts menyegarkan token itu.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  // Nama tampilan dari akun Google (kosong untuk akun email biasa).
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const rawName = [meta.full_name, meta.name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  const providers = ((claims.app_metadata ?? {}) as { providers?: unknown }).providers;
  const user = {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    name: rawName?.trim().slice(0, 60) ?? "",
    /** Akun ini punya PIN (login email)? Akun Google murni belum punya. */
    hasPin: Array.isArray(providers) && providers.includes("email"),
  };
  return { supabase, user };
});

const ACCOUNT_COLUMNS = "id,name,kind,bank_key,last4,opening_balance,archived";

export const getAccounts = cache(async (): Promise<AccountWithBalance[]> => {
  const { supabase } = await getSession();
  const [full, { data: balances }] = await Promise.all([
    supabase.from("accounts").select(`${ACCOUNT_COLUMNS},wallet_key,is_fund`).order("created_at"),
    supabase.from("account_balances").select("account_id,balance"),
  ]);
  // Kolom baru (wallet_key, is_fund) mungkin belum dibuat di database bila SQL belum dijalankan:
  // coba kolom yang lebih sedikit supaya dompet tetap tampil.
  let accounts = full.data;
  if (full.error) {
    for (const extra of [",wallet_key", ""]) {
      const r = await supabase.from("accounts").select(ACCOUNT_COLUMNS + extra).order("created_at");
      if (!r.error) {
        accounts = r.data as unknown as typeof accounts;
        break;
      }
    }
  }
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

/**
 * Jalankan query dengan penyaring jenis "biasa" (tanpa transfer & setoran). Bila kolom `kind` belum ada di database,
 * query diulang tanpa penyaring supaya halaman tidak rusak sebelum SQL dijalankan.
 */
export async function withKind<R extends { error: { message: string } | null }>(run: (onlyReal: boolean) => PromiseLike<R>): Promise<R> {
  const r = await run(true);
  return r.error && isMissingKind(r.error.message) ? run(false) : r;
}

/** Seperti pageAll, dengan perilaku withKind. */
export async function pageAllKind<T>(
  run: (from: number, to: number, onlyReal: boolean) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  try {
    return await pageAll((a, b) => run(a, b, true));
  } catch (e) {
    if (e instanceof Error && isMissingKind(e.message)) return pageAll((a, b) => run(a, b, false));
    throw e;
  }
}

const num = (v: unknown) => (v == null ? null : Number(v));

/**
 * Semua cicilan, pembayarannya, dan penyedia buatan pengguna. `ready: false` bila tabelnya belum ada di database
 * (SQL Tahap 3 belum dijalankan), supaya halaman bisa menampilkan petunjuk alih-alih galat.
 */
export const getInstallments = cache(async () => {
  const { supabase } = await getSession();
  const [inst, pay, prov] = await Promise.all([
    supabase.from("installments").select("*").order("created_at", { ascending: false }),
    supabase.from("installment_payments").select("id,installment_id,amount,paid_at,transaction_id,txn_created,note").order("paid_at", { ascending: false }),
    supabase.from("installment_providers").select("id,name,color,logo_data").order("name"),
  ]);
  if (inst.error || pay.error || prov.error) {
    return { ready: false as const, installments: [] as Installment[], payments: [] as InstallmentPayment[], providers: [] as CustomProvider[] };
  }
  const installments = (inst.data ?? []).map((r) => ({
    ...r,
    allocation: Number((r as { allocation?: number }).allocation ?? 0),
    monthly_amount: num(r.monthly_amount),
    due_day: num(r.due_day),
    tenor: num(r.tenor),
    late_fee: Number(r.late_fee ?? 0),
    total_debt: num(r.total_debt),
  })) as Installment[];
  const payments = (pay.data ?? []).map((r) => ({ ...r, amount: Number(r.amount) })) as InstallmentPayment[];
  return { ready: true as const, installments, payments, providers: (prov.data ?? []) as CustomProvider[] };
});

export interface AllocSettings {
  period: "hari" | "minggu" | "bulan";
  total: number;
  redistribute: "off" | "kecil" | "besar";
  /** false bila kolomnya belum ada di database (SQL Tahap 5 belum dijalankan). */
  ready: boolean;
  /** Dana yang dimiliki untuk disisihkan otomatis, dan tanggal mulainya (null bila belum diisi). */
  pool: number;
  start: string | null;
  /** false bila kolom dana/tanggal mulai belum ada di database (SQL "dana-disisihkan" belum dijalankan). */
  poolReady: boolean;
  /** Tanggal selesai menyisihkan (null bila tidak diisi), dan false bila kolomnya belum ada di database (SQL "tanggal-selesai"). */
  end: string | null;
  endReady: boolean;
}

/** Pengaturan dana yang disisihkan untuk melunasi cicilan fleksibel. */
export const getAllocSettings = cache(async (): Promise<AllocSettings> => {
  const { supabase, user } = await getSession();
  const { data, error } = await supabase.from("profiles").select("alloc_period,alloc_total,alloc_redistribute").eq("id", user.id).maybeSingle();
  if (error || !data) return { period: "hari", total: 0, redistribute: "off", ready: false, pool: 0, start: null, poolReady: false, end: null, endReady: false };
  const extra = await supabase.from("profiles").select("alloc_pool,alloc_start").eq("id", user.id).maybeSingle();
  const poolRow = extra.error ? null : extra.data;
  const endQ = await supabase.from("profiles").select("alloc_end").eq("id", user.id).maybeSingle();
  const endRow = endQ.error ? null : endQ.data;
  return {
    period: data.alloc_period as AllocSettings["period"],
    total: Number(data.alloc_total),
    redistribute: data.alloc_redistribute as AllocSettings["redistribute"],
    ready: true,
    pool: poolRow ? Number(poolRow.alloc_pool) : 0,
    start: poolRow?.alloc_start ? String(poolRow.alloc_start) : null,
    poolReady: poolRow != null,
    end: endRow?.alloc_end ? String(endRow.alloc_end) : null,
    endReady: endRow != null,
  };
});

export interface ProfileInfo {
  name: string;
  phone: string;
  /** false bila kolom profil belum ada di database (SQL Profil belum dijalankan). */
  ready: boolean;
}

/** Nama dan nomor HP dari Pengaturan → Profil. Nama jatuh ke nama saat mendaftar / akun Google bila belum diisi. */
export const getProfileInfo = cache(async (): Promise<ProfileInfo> => {
  const { supabase, user } = await getSession();
  const { data, error } = await supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle();
  if (error) return { name: user.name, phone: "", ready: false };
  const row = data as { full_name: string | null; phone: string | null } | null;
  return { name: row?.full_name?.trim() || user.name, phone: row?.phone ?? "", ready: true };
});


export interface SavingsMove {
  id: string;
  goal_id: string;
  /** "keluar" = setoran (uang keluar dari dompet ke target); "masuk" = penarikan (kembali ke dompet). */
  type: "masuk" | "keluar";
  amount: number;
  occurred_at: string;
  note: string | null;
  account_name: string | null;
}

/** Target tabungan beserta setoran/penarikannya. `ready` = false bila SQL Tahap 6 belum dijalankan. */
export const getSavings = cache(async () => {
  const { supabase } = await getSession();
  const [goals, moves] = await Promise.all([
    supabase.from("savings_goals").select("id,name,target_amount,target_date,start_amount,start_date,note").order("created_at", { ascending: false }),
    supabase.from("transactions").select("id,savings_goal_id,type,amount,occurred_at,note,accounts(name)")
      .eq("kind", "tabungan").eq("status", "tercatat").order("occurred_at", { ascending: false }).limit(2000),
  ]);
  if (goals.error || moves.error) return { ready: false as const, goals: [] as SavingsGoal[], moves: [] as SavingsMove[] };
  return {
    ready: true as const,
    goals: (goals.data ?? []).map((g) => ({ ...g, target_amount: Number(g.target_amount), start_amount: Number(g.start_amount) })) as SavingsGoal[],
    moves: ((moves.data ?? []) as unknown as { id: string; savings_goal_id: string | null; type: "masuk" | "keluar"; amount: number; occurred_at: string; note: string | null; accounts: { name: string } | null }[])
      .filter((m) => m.savings_goal_id)
      .map((m) => ({ id: m.id, goal_id: m.savings_goal_id!, type: m.type, amount: Number(m.amount), occurred_at: m.occurred_at, note: m.note, account_name: m.accounts?.name ?? null })),
  };
});

/** Total setoran dikurangi penarikan per target. */
export function movedByGoal(moves: SavingsMove[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of moves) m.set(x.goal_id, (m.get(x.goal_id) ?? 0) + (x.type === "keluar" ? 1 : -1) * x.amount);
  return m;
}
