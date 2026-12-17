import { ActionForm, SubmitButton } from "@/components/action-form";
import { BudgetBar } from "@/components/charts";
import { deleteBudget, saveBudget } from "@/lib/actions";
import { getCategories, getSession, pageAll } from "@/lib/data";
import { addMonths, monthKey, monthLabel, rupiah, startOfLocalMonth } from "@/lib/format";

export const metadata = { title: "Anggaran" };

export default async function Anggaran() {
  const { supabase } = await getSession();
  const ym = monthKey(new Date());
  const start = startOfLocalMonth(ym).toISOString();
  const end = startOfLocalMonth(addMonths(ym, 1)).toISOString();

  const [categories, rows, { data: budgetRows }] = await Promise.all([
    getCategories(),
    pageAll<{ amount: number; category_id: string | null }>((a, b) =>
      supabase.from("transactions").select("amount,category_id")
        .eq("status", "tercatat").eq("type", "keluar").gte("occurred_at", start).lt("occurred_at", end)
        .order("occurred_at").order("id").range(a, b),
    ),
    supabase.from("budgets").select("id,category_id,monthly_limit"),
  ]);

  const catById = new Map(categories.map((c) => [c.id, c]));
  const spent = new Map<string, number>();
  for (const r of rows) if (r.category_id) spent.set(r.category_id, (spent.get(r.category_id) ?? 0) + Number(r.amount));

  const budgets = ((budgetRows ?? []) as { id: string; category_id: string; monthly_limit: number }[])
    .map((b) => ({ ...b, used: spent.get(b.category_id) ?? 0, cat: catById.get(b.category_id) }))
    .sort((a, b) => b.used / b.monthly_limit - a.used / a.monthly_limit);
  const budgeted = new Set(budgets.map((b) => b.category_id));
  const expenseCats = categories.filter((c) => c.type === "keluar" && !budgeted.has(c.id));

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-medium text-slate-600">{monthLabel(ym)}</p>
        <h1 className="text-xl font-bold">Anggaran</h1>
        <p className="text-sm text-slate-600">Batas pengeluaran per kategori. Bilah berubah amber di 80% dan merah di 100%.</p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section className="card" aria-label="Anggaran bulan ini">
          <h2 className="mb-3 text-sm font-semibold">Anggaran bulan ini</h2>
          {budgets.length === 0 ? (
            <p className="text-sm text-slate-600">Belum ada anggaran. Tetapkan batas per kategori lewat formulir di samping (atau di bawah di ponsel).</p>
          ) : (
            <ul className="space-y-4">
              {budgets.map((b) => {
                const pct = Math.round((b.used / Number(b.monthly_limit)) * 100);
                return (
                  <li key={b.id}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate font-medium">{b.cat?.icon} {b.cat?.name ?? "Kategori dihapus"}</span>
                      <span className={`shrink-0 font-semibold ${pct >= 100 ? "text-red-600" : pct >= 80 ? "text-amber-800" : "text-slate-700"}`}>
                        {pct}%{pct >= 100 ? " · melebihi" : pct >= 80 ? " · hampir habis" : ""}
                      </span>
                    </div>
                    <BudgetBar used={b.used} limit={Number(b.monthly_limit)} />
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
                      <span>{rupiah(b.used)} dari {rupiah(Number(b.monthly_limit))}</span>
                      <form action={deleteBudget}>
                        <input type="hidden" name="id" value={b.id} />
                        <button className="min-h-9 px-2 font-medium text-red-700 underline-offset-2 hover:underline">Hapus</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card lg:sticky lg:top-6" aria-label="Tambah anggaran">
          <h2 className="mb-3 text-sm font-semibold">Tambah anggaran</h2>
          {expenseCats.length === 0 ? (
            <p className="text-sm text-slate-600">Semua kategori pengeluaran sudah punya anggaran.</p>
          ) : (
            <ActionForm action={saveBudget} className="space-y-3">
              <div>
                <label htmlFor="b-cat" className="label">Kategori</label>
                <select id="b-cat" name="category_id" required className="input" defaultValue="">
                  <option value="" disabled>Pilih kategori…</option>
                  {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="b-lim" className="label">Batas per bulan (Rp)</label>
                <input id="b-lim" name="monthly_limit" inputMode="numeric" required placeholder="1500000" className="input" />
              </div>
              <SubmitButton className="btn-primary">Tambah anggaran</SubmitButton>
            </ActionForm>
          )}
        </section>
      </div>
    </div>
  );
}
