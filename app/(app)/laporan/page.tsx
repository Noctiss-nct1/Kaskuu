import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { BudgetBar, CATEGORY_COLORS, Donut, MonthlyBars, type MonthBar } from "@/components/charts";
import { Icon } from "@/components/icons";
import { Amount, EmptyState } from "@/components/txn-ui";
import { deleteBudget, saveBudget } from "@/lib/actions";
import { getCategories, getSession, one, pageAll } from "@/lib/data";
import { addMonths, isMonthKey, monthKey, monthLabel, rupiah, startOfWibMonth } from "@/lib/format";

export const metadata = { title: "Laporan" };

export default async function Laporan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const nowYm = monthKey(new Date());
  const reqYm = one(sp.bulan);
  const ym = isMonthKey(reqYm) && reqYm <= nowYm ? reqYm : nowYm;
  const { supabase } = await getSession();
  const categories = await getCategories();

  const start = startOfWibMonth(ym).toISOString();
  const end = startOfWibMonth(addMonths(ym, 1)).toISOString();
  const first = addMonths(ym, -5);

  const [rows, { data: summary }, { data: budgetRows }] = await Promise.all([
    pageAll<{ type: "masuk" | "keluar"; amount: number; category_id: string | null }>((a, b) =>
      supabase.from("transactions").select("type,amount,category_id")
        .eq("status", "tercatat").gte("occurred_at", start).lt("occurred_at", end)
        .order("occurred_at").order("id").range(a, b),
    ),
    supabase.from("monthly_summary").select("month,type,total").gte("month", first).lte("month", ym),
    supabase.from("budgets").select("id,category_id,monthly_limit"),
  ]);

  const masuk = rows.filter((r) => r.type === "masuk").reduce((s, r) => s + Number(r.amount), 0);
  const keluar = rows.filter((r) => r.type === "keluar").reduce((s, r) => s + Number(r.amount), 0);

  const catById = new Map(categories.map((c) => [c.id, c]));
  const spent = new Map<string, number>();
  for (const r of rows) if (r.type === "keluar") spent.set(r.category_id ?? "none", (spent.get(r.category_id ?? "none") ?? 0) + Number(r.amount));

  const sorted = [...spent.entries()].sort((a, b) => b[1] - a[1]);
  // Gabungkan kategori kecil agar donat tetap terbaca (maks. 8 irisan + "Lainnya").
  const top = sorted.slice(0, 8);
  const rest = sorted.slice(8).reduce((s, [, v]) => s + v, 0);
  const slices = [
    ...top.map(([id, value]) => ({
      label: id === "none" ? "Belum dikategorikan" : (catById.get(id)?.name ?? "Kategori dihapus"),
      icon: id === "none" ? "❔" : (catById.get(id)?.icon ?? "🏷️"),
      value,
    })),
    ...(rest > 0 ? [{ label: "Kategori lain", icon: "📦", value: rest }] : []),
  ];

  const bars: MonthBar[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = addMonths(ym, -i);
    const get = (type: string) => (summary ?? []).filter((s) => s.month === m && s.type === type).reduce((a, s) => a + Number(s.total), 0);
    bars.push({ label: monthLabel(m, true), masuk: get("masuk"), keluar: get("keluar") });
  }

  const budgets = ((budgetRows ?? []) as { id: string; category_id: string; monthly_limit: number }[])
    .map((b) => ({ ...b, used: spent.get(b.category_id) ?? 0, cat: catById.get(b.category_id) }))
    .sort((a, b) => b.used / b.monthly_limit - a.used / a.monthly_limit);
  const budgeted = new Set(budgets.map((b) => b.category_id));
  const expenseCats = categories.filter((c) => c.type === "keluar" && !budgeted.has(c.id));

  const prev = addMonths(ym, -1);
  const next = addMonths(ym, 1);

  return (
    <div className="stagger space-y-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Laporan</h1>
        <nav aria-label="Pilih bulan" className="flex items-center gap-1">
          <Link href={`/laporan?bulan=${prev}`} aria-label="Bulan sebelumnya" className="grid size-10 place-items-center rounded-full hover:bg-blue-50">
            <Icon name="chevron" className="rotate-180" />
          </Link>
          <span className="min-w-32 text-center text-sm font-semibold">{monthLabel(ym)}</span>
          {next <= nowYm ? (
            <Link href={`/laporan?bulan=${next}`} aria-label="Bulan berikutnya" className="grid size-10 place-items-center rounded-full hover:bg-blue-50">
              <Icon name="chevron" />
            </Link>
          ) : (
            <span className="size-10" aria-hidden="true" />
          )}
        </nav>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <p className="text-xs font-medium text-slate-600">Pemasukan</p>
          <Amount type="masuk" value={masuk} className="text-base" />
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-600">Pengeluaran</p>
          <Amount type="keluar" value={keluar} className="text-base" />
        </div>
      </div>

      <section className="card" aria-label="Pengeluaran per kategori">
        <h2 className="mb-3 text-sm font-semibold">Pengeluaran per kategori</h2>
        {slices.length === 0 ? (
          <EmptyState title="Belum ada pengeluaran bulan ini" />
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <Donut slices={slices} centerLabel="Total" />
            <ul className="w-full space-y-2">
              {slices.map((s, i) => (
                <li key={s.label} className="flex items-center gap-2 text-sm">
                  <i className="size-3 shrink-0 rounded-sm" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{s.icon} {s.label}</span>
                  <span className="text-xs text-slate-600">{Math.round((s.value / keluar) * 100)}%</span>
                  <span className="w-28 text-right font-semibold tabular-nums">{rupiah(s.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card" aria-label="Tren bulanan">
        <h2 className="mb-3 text-sm font-semibold">Tren 6 bulan</h2>
        <MonthlyBars data={bars} />
      </section>

      <section className="card" aria-label="Anggaran" id="anggaran">
        <h2 className="text-sm font-semibold">Anggaran bulan ini</h2>
        <p className="mb-3 text-xs text-slate-600">Bilah berubah amber di 80% dan merah di 100%.</p>

        {budgets.length === 0 ? (
          <p className="mb-3 text-sm text-slate-600">Belum ada anggaran. Tetapkan batas per kategori di bawah.</p>
        ) : (
          <ul className="mb-4 space-y-4">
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

        {expenseCats.length > 0 && (
          <ActionForm action={saveBudget} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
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
            <SubmitButton className="btn-primary">Tambah</SubmitButton>
          </ActionForm>
        )}
      </section>
    </div>
  );
}
