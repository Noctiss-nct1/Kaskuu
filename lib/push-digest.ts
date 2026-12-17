import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pageAllKind } from "./data";
import { addMonths, dayKey, monthKey, startOfLocalMonth } from "./format";
import { summarize, type InstallmentRow } from "./installments";
import { buildNotifications, type Notif } from "./notifications";

/**
 * Daftar notifikasi satu pengguna (isi yang sama dengan lonceng di aplikasi), dihitung tanpa sesi login.
 * `admin` melewati RLS, jadi SEMUA query di sini memfilter user_id secara eksplisit.
 * Tabel yang belum ada (SQL belum dijalankan) dianggap kosong, bukan galat.
 */
export async function notificationsForUser(admin: SupabaseClient, userId: string, now = new Date()): Promise<Notif[]> {
  const today = dayKey(now);
  const ym = monthKey(now);
  const start = startOfLocalMonth(ym).toISOString();
  const end = startOfLocalMonth(addMonths(ym, 1)).toISOString();

  const [pending, inst, pay, budgetsRes, spentRows] = await Promise.all([
    admin.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "perlu_ditinjau"),
    admin.from("installments").select("*").eq("user_id", userId).eq("archived", false),
    admin.from("installment_payments").select("installment_id,amount").eq("user_id", userId),
    admin.from("budgets").select("id,category_id,monthly_limit,categories(name,icon)").eq("user_id", userId),
    pageAllKind<{ amount: number; category_id: string | null }>((a, b, real) => {
      const q = admin.from("transactions").select("amount,category_id").eq("user_id", userId)
        .eq("status", "tercatat").eq("type", "keluar").gte("occurred_at", start).lt("occurred_at", end);
      return (real ? q.eq("kind", "biasa") : q).order("occurred_at").order("id").range(a, b);
    }).catch(() => []),
  ]);

  const paidBy = new Map<string, number>();
  for (const p of (pay.error ? [] : pay.data ?? []) as { installment_id: string; amount: number }[]) {
    paidBy.set(p.installment_id, (paidBy.get(p.installment_id) ?? 0) + Number(p.amount));
  }
  const spent = new Map<string, number>();
  for (const r of spentRows) if (r.category_id) spent.set(r.category_id, (spent.get(r.category_id) ?? 0) + Number(r.amount));

  const installments = ((inst.error ? [] : inst.data ?? []) as (InstallmentRow & { id: string; name: string })[]).map((i) => ({
    id: i.id,
    name: i.name,
    summary: summarize(i, paidBy.get(i.id) ?? 0, today),
  }));
  const budgets = ((budgetsRes.error ? [] : budgetsRes.data ?? []) as unknown as {
    id: string; category_id: string; monthly_limit: number; categories: { name: string; icon: string } | null;
  }[]).map((b) => ({
    id: b.id,
    name: b.categories?.name ?? "Kategori",
    icon: b.categories?.icon ?? "🏷️",
    used: spent.get(b.category_id) ?? 0,
    limit: Number(b.monthly_limit),
  }));

  return buildNotifications({ today, pending: pending.count ?? 0, installments, budgets });
}
