import { Suspense } from "react";
import { signOut } from "@/lib/actions";
import { getInstallments, getPendingCount, getSession, pageAllKind } from "@/lib/data";
import { addMonths, dayKey, monthKey, startOfLocalMonth } from "@/lib/format";
import { summarize } from "@/lib/installments";
import { buildNotifications } from "@/lib/notifications";
import { Icon } from "./icons";
import { NotifMenu } from "./notif-menu";

/** Pengambilan data notifikasi dilakukan terpisah (streaming), jadi tidak menahan tampilan halaman. */
async function Notifications() {
  const { supabase } = await getSession();
  const now = new Date();
  const today = dayKey(now);
  const ym = monthKey(now);
  const start = startOfLocalMonth(ym).toISOString();
  const end = startOfLocalMonth(addMonths(ym, 1)).toISOString();

  const [pending, inst, budgetsRes, spentRows] = await Promise.all([
    getPendingCount(),
    getInstallments(),
    supabase.from("budgets").select("id,category_id,monthly_limit,categories(name,icon)"),
    pageAllKind<{ amount: number; category_id: string | null }>((a, b, real) => {
      const q = supabase.from("transactions").select("amount,category_id")
        .eq("status", "tercatat").eq("type", "keluar").gte("occurred_at", start).lt("occurred_at", end);
      return (real ? q.eq("kind", "biasa") : q).order("occurred_at").order("id").range(a, b);
    }).catch(() => []),
  ]);

  const paidBy = new Map<string, number>();
  for (const p of inst.payments) paidBy.set(p.installment_id, (paidBy.get(p.installment_id) ?? 0) + p.amount);
  const spent = new Map<string, number>();
  for (const r of spentRows) if (r.category_id) spent.set(r.category_id, (spent.get(r.category_id) ?? 0) + Number(r.amount));

  const items = buildNotifications({
    today, pending,
    installments: inst.installments.filter((i) => !i.archived).map((i) => ({ id: i.id, name: i.name, summary: summarize(i, paidBy.get(i.id) ?? 0, today) })),
    budgets: ((budgetsRes.data ?? []) as unknown as { id: string; category_id: string; monthly_limit: number; categories: { name: string; icon: string } | null }[])
      .map((b) => ({ id: b.id, name: b.categories?.name ?? "Kategori", icon: b.categories?.icon ?? "🏷️", used: spent.get(b.category_id) ?? 0, limit: Number(b.monthly_limit) })),
  });
  return <NotifMenu items={items} />;
}

/** Lonceng notifikasi dan tombol Keluar di pojok kanan atas setiap halaman. */
export function HeaderActions() {
  return (
    <div className="mb-3 flex items-center justify-end gap-2">
      <Suspense fallback={<NotifMenu items={[]} loading />}>
        <Notifications />
      </Suspense>
      <form action={signOut}>
        <button
          className="inline-flex size-11 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 md:w-auto md:px-4"
          aria-label="Keluar"
        >
          <Icon name="logout" className="size-5" />
          <span className="hidden md:inline">Keluar</span>
        </button>
      </form>
    </div>
  );
}
