import Link from "next/link";
import { CATEGORY_COLORS, Donut, MonthlyBars, type MonthBar } from "@/components/charts";
import { Icon } from "@/components/icons";
import { Amount, EmptyState } from "@/components/txn-ui";
import { getCategories, getSession, one, pageAllKind } from "@/lib/data";
import { addMonths, isMonthKey, monthKey, monthLabel, rupiah, startOfLocalMonth } from "@/lib/format";
import { categoryName } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Laporan") };
}

export default async function Laporan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const t = await getT();
  const lang = await getLang();
  const nowYm = monthKey(new Date());
  const reqYm = one(sp.bulan);
  const ym = isMonthKey(reqYm) && reqYm <= nowYm ? reqYm : nowYm;
  const { supabase } = await getSession();
  const categories = await getCategories();

  const start = startOfLocalMonth(ym).toISOString();
  const end = startOfLocalMonth(addMonths(ym, 1)).toISOString();
  const first = addMonths(ym, -5);

  const [rows, { data: summary }] = await Promise.all([
    pageAllKind<{ type: "masuk" | "keluar"; amount: number; category_id: string | null }>((a, b, real) => {
      const q = supabase.from("transactions").select("type,amount,category_id")
        .eq("status", "tercatat").gte("occurred_at", start).lt("occurred_at", end);
      return (real ? q.eq("kind", "biasa") : q).order("occurred_at").order("id").range(a, b);
    }),
    supabase.from("monthly_summary").select("month,type,total").gte("month", first).lte("month", ym),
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
      label: id === "none" ? t("Belum dikategorikan") : (catById.get(id) ? categoryName(t, catById.get(id)!.name) : t("Kategori dihapus")),
      icon: id === "none" ? "❔" : (catById.get(id)?.icon ?? "🏷️"),
      value,
    })),
    ...(rest > 0 ? [{ label: t("Kategori lain"), icon: "📦", value: rest }] : []),
  ];

  const bars: MonthBar[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = addMonths(ym, -i);
    const get = (type: string) => (summary ?? []).filter((s) => s.month === m && s.type === type).reduce((a, s) => a + Number(s.total), 0);
    bars.push({ label: monthLabel(m, true, lang), masuk: get("masuk"), keluar: get("keluar") });
  }

  const prev = addMonths(ym, -1);
  const next = addMonths(ym, 1);

  return (
    <div className="stagger space-y-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{t("Laporan")}</h1>
        <nav aria-label={t("Pilih bulan")} className="flex items-center gap-1">
          <Link href={`/laporan?bulan=${prev}`} aria-label={t("Bulan sebelumnya")} className="grid size-10 place-items-center rounded-full hover:bg-blue-50">
            <Icon name="chevron" className="rotate-180" />
          </Link>
          <span className="min-w-32 text-center text-sm font-semibold">{monthLabel(ym, false, lang)}</span>
          {next <= nowYm ? (
            <Link href={`/laporan?bulan=${next}`} aria-label={t("Bulan berikutnya")} className="grid size-10 place-items-center rounded-full hover:bg-blue-50">
              <Icon name="chevron" />
            </Link>
          ) : (
            <span className="size-10" aria-hidden="true" />
          )}
        </nav>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <p className="text-xs font-medium text-slate-600">{t("Pemasukan")}</p>
          <Amount type="masuk" value={masuk} className="text-base" />
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-600">{t("Pengeluaran")}</p>
          <Amount type="keluar" value={keluar} className="text-base" />
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="card" aria-label={t("Pengeluaran per kategori")}>
        <h2 className="mb-3 text-sm font-semibold">{t("Pengeluaran per kategori")}</h2>
        {slices.length === 0 ? (
          <EmptyState title={t("Belum ada pengeluaran bulan ini")} />
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <Donut slices={slices} centerLabel={t("Total")} />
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

      <section className="card" aria-label={t("Tren bulanan")}>
        <h2 className="mb-3 text-sm font-semibold">{t("Tren 6 bulan")}</h2>
        <MonthlyBars data={bars} />
      </section>
      </div>

      <Link href="/anggaran" prefetch className="card flex min-h-14 items-center gap-3 hover:bg-blue-50/50">
        <span className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name="target" /></span>
        <span className="flex-1">
          <span className="block text-sm font-semibold">{t("Anggaran")}</span>
          <span className="block text-xs text-slate-600">{t("Atur batas pengeluaran per kategori")}</span>
        </span>
        <Icon name="chevron" className="size-4 text-slate-400" />
      </Link>
    </div>
  );
}
