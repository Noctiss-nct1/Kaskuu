import Link from "next/link";
import { BudgetBar, TrendChart } from "@/components/charts";
import { ProviderLogo } from "@/components/provider-logo";
import { Emblem } from "@/components/emblem";
import { HomeBanner } from "@/components/home-banner";
import { Icon } from "@/components/icons";
import { Amount, EmptyState, TXN_SELECT, TxnRow, type TxnRowData } from "@/components/txn-ui";
import { InstallmentCard } from "@/components/installment-card";
import { getAccounts, getInstallments, getPendingCount, getProfileInfo, getSession, pageAll, pageAllKind } from "@/lib/data";
import { endOfMonth, nearestDue, shortfall, toCalcItems } from "@/lib/installment-calc";
import { splitWallets } from "@/lib/wallets";
import { categoryName } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";
import { dayKey, fmtDate, fmtFullDay, monthKey, rupiah, startOfLocalDay, startOfLocalMonth } from "@/lib/format";

export async function generateMetadata() {
  return { title: (await getT())("Beranda") };
}

export default async function Dashboard() {
  const { supabase } = await getSession();
  const t = await getT();
  const lang = await getLang();
  const now = new Date();
  const ym = monthKey(now);
  const monthStart = startOfLocalMonth(ym).toISOString();
  const todayKey = dayKey(now);
  const trendStart = startOfLocalDay(dayKey(new Date(now.getTime() - 29 * 86_400_000)));

  const [profile, accounts, installmentData, pending, monthRows, trendRows, recentRes, budgetsRes] = await Promise.all([
    getProfileInfo(),
    getAccounts(),
    getInstallments(),
    getPendingCount(),
    // Transfer antar dompet dan setoran dana cicilan bukan pemasukan/pengeluaran.
    pageAllKind<{ type: "masuk" | "keluar"; amount: number; category_id: string | null }>((a, b, real) => {
      const q = supabase.from("transactions").select("type,amount,category_id")
        .eq("status", "tercatat").gte("occurred_at", monthStart).lte("occurred_at", now.toISOString());
      return (real ? q.eq("kind", "biasa") : q).order("occurred_at").order("id").range(a, b);
    }),
    pageAll<{ type: "masuk" | "keluar"; amount: number; occurred_at: string; account_id: string }>((a, b) =>
      supabase.from("transactions").select("type,amount,occurred_at,account_id")
        .eq("status", "tercatat").gte("occurred_at", trendStart.toISOString()).lte("occurred_at", now.toISOString())
        .order("occurred_at").order("id").range(a, b),
    ),
    supabase.from("transactions").select(TXN_SELECT).eq("status", "tercatat")
      .order("occurred_at", { ascending: false }).limit(5),
    supabase.from("budgets").select("id,category_id,monthly_limit,categories(name,icon)"),
  ]);

  // Total saldo tidak menghitung dompet "dana cicilan"; dana itu ditampilkan terpisah.
  const { live, regular, funds, total, fundTotal } = splitWallets(accounts);
  const regularIds = new Set(regular.map((a) => a.id));

  // Ringkasan cicilan (hanya bila sudah ada cicilan).
  const calcItems = toCalcItems(installmentData.installments, installmentData.payments);
  const showCicilan = installmentData.ready && calcItems.length > 0;
  const cicilanToday = shortfall(calcItems, fundTotal, todayKey);
  const cicilanMonth = shortfall(calcItems, fundTotal, endOfMonth(todayKey));
  const masuk = monthRows.filter((t) => t.type === "masuk").reduce((s, t) => s + Number(t.amount), 0);
  const keluar = monthRows.filter((t) => t.type === "keluar").reduce((s, t) => s + Number(t.amount), 0);

  // Saldo akhir tiap hari, dihitung mundur dari saldo sekarang.
  const days: string[] = [];
  for (let i = 29; i >= 0; i--) days.push(dayKey(new Date(now.getTime() - i * 86_400_000)));
  const net = new Map<string, number>();
  for (const t of trendRows) {
    if (!regularIds.has(t.account_id)) continue;
    const k = dayKey(t.occurred_at);
    net.set(k, (net.get(k) ?? 0) + (t.type === "masuk" ? 1 : -1) * Number(t.amount));
  }
  const series: number[] = new Array(days.length);
  let running = total;
  for (let i = days.length - 1; i >= 0; i--) {
    series[i] = running;
    running -= net.get(days[i]) ?? 0;
  }

  // Anggaran yang sudah ≥ 80%
  const spent = new Map<string, number>();
  for (const t of monthRows) if (t.type === "keluar" && t.category_id) spent.set(t.category_id, (spent.get(t.category_id) ?? 0) + Number(t.amount));
  const alerts = ((budgetsRes.data ?? []) as unknown as {
    id: string; category_id: string; monthly_limit: number; categories: { name: string; icon: string } | null;
  }[])
    .map((b) => ({ ...b, used: spent.get(b.category_id) ?? 0 }))
    .filter((b) => b.used >= Number(b.monthly_limit) * 0.8)
    .sort((a, b) => b.used / b.monthly_limit - a.used / a.monthly_limit);

  const recent = (recentRes.data ?? []) as TxnRowData[];

  return (
    <div className="space-y-4">
      <header>
        <HomeBanner />
        <p className="text-xs font-medium text-slate-600 max-md:text-blue-100">{fmtFullDay(now, lang)}</p>
        <h1 className="truncate text-xl font-bold text-slate-900 max-md:pr-20 max-md:text-white">
          {profile.name ? t("Halo, {name}", { name: profile.name }) : t("Beranda")}
        </h1>
      </header>

      <div className={`stagger grid items-start gap-4 ${live.length > 0 ? "xl:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
        <div className="space-y-4">
          {live.length === 0 ? (
            <section className="card border-blue-200 bg-blue-50">
              <h2 className="font-semibold text-blue-800">{t("Mulai dengan menambah dompet")}</h2>
              <p className="mt-1 text-sm text-slate-700">
                {t("Dompet adalah tempat uangmu berada: rekening bank, e-wallet, atau tunai. Isi saldo awalnya supaya saldo di sini cocok dengan saldo bank.")}
              </p>
              <Link href="/dompet#tambah" className="btn-primary mt-3">{t("Tambah dompet pertama")}</Link>
            </section>
          ) : (
            <section className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm max-md:ring-1 max-md:ring-white/20" aria-label={t("Total saldo")}>
              <Emblem variant="gold" className="pointer-events-none absolute right-5 top-4 h-[calc(100%-2.75rem)] w-auto" />
              <p className="text-sm font-medium text-blue-100">{t("Total saldo")}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{rupiah(total)}</p>
              <p className="mt-2 text-sm text-blue-100">
                {t("Bulan ini bersih")}{" "}
                <span className="font-semibold text-white">
                  {masuk - keluar >= 0 ? "+" : "−"}
                  {rupiah(Math.abs(masuk - keluar))}
                </span>
              </p>
              {funds.length > 0 && (
                <p className="mt-1 text-sm text-blue-100">
                  {t("Dana cicilan (terpisah):")} <span className="font-semibold text-white">{rupiah(fundTotal)}</span>
                </p>
              )}
            </section>
          )}

          {pending > 0 && (
            <Link
              href="/tinjau"
              className="flex min-h-12 items-center gap-3 rounded-xl border border-amber-600/40 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900"
            >
              <Icon name="inbox" />
              <span className="flex-1">{t("{n} transaksi otomatis perlu ditinjau", { n: pending })}</span>
              <Icon name="chevron" className="size-4" />
            </Link>
          )}

          <div className="grid grid-cols-2 gap-3">
            <section className="card" aria-label={t("Pemasukan bulan ini")}>
              <p className="text-xs font-medium text-slate-600">{t("Pemasukan bulan ini")}</p>
              <p className="mt-1"><Amount type="masuk" value={masuk} className="text-base" /></p>
            </section>
            <section className="card" aria-label={t("Pengeluaran bulan ini")}>
              <p className="text-xs font-medium text-slate-600">{t("Pengeluaran bulan ini")}</p>
              <p className="mt-1"><Amount type="keluar" value={keluar} className="text-base" /></p>
            </section>
          </div>

          {showCicilan && (
            <InstallmentCard
              nearest={nearestDue(calcItems)} monthRemaining={cicilanMonth.obligation}
              today={cicilanToday} endOfMonthResult={cicilanMonth} fundTotal={fundTotal} hasFund={funds.length > 0}
            />
          )}

          {alerts.length > 0 && (
            <section className="card space-y-3" aria-label={t("Anggaran hampir habis")}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t("Anggaran perlu perhatian")}</h2>
                <Link href="/anggaran" className="text-sm font-medium text-blue-600">{t("Kelola")}</Link>
              </div>
              {alerts.map((b) => (
                <div key={b.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{b.categories?.icon} {b.categories ? categoryName(t, b.categories.name) : ""}</span>
                    <span className={`font-semibold ${b.used >= b.monthly_limit ? "text-red-600" : "text-amber-800"}`}>
                      {Math.round((b.used / b.monthly_limit) * 100)}%{b.used >= b.monthly_limit ? ` · ${t("melebihi batas")}` : ""}
                    </span>
                  </div>
                  <BudgetBar used={b.used} limit={Number(b.monthly_limit)} />
                  <p className="mt-1 text-xs text-slate-600">{t("{a} dari {b}", { a: rupiah(b.used), b: rupiah(Number(b.monthly_limit)) })}</p>
                </div>
              ))}
            </section>
          )}

          {live.length > 0 && (
            <section className="card" aria-label={t("Tren saldo 30 hari")}>
              <h2 className="mb-2 text-sm font-semibold">{t("Tren saldo 30 hari")}</h2>
              <TrendChart values={series} labels={[fmtDate(days[0], lang), fmtDate(todayKey, lang)]} />
            </section>
          )}

          <section aria-label={t("Transaksi terbaru")}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-sm font-semibold">{t("Transaksi terbaru")}</h2>
              <Link href="/transaksi" className="text-sm font-medium text-blue-600">{t("Lihat semua")}</Link>
            </div>
            {recent.length === 0 ? (
              <EmptyState title={t("Belum ada transaksi")}>{t("Ketuk tombol + di kanan bawah untuk mencatat yang pertama.")}</EmptyState>
            ) : (
              <div className="card !p-1">{recent.map((t) => <TxnRow key={t.id} t={t} />)}</div>
            )}
          </section>
        </div>

        {live.length > 0 && (
          <div className="space-y-4">
            <section className="card" aria-label={t("Saldo per dompet")}>
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t("Dompet")}</h2>
                <Link href="/dompet" className="text-sm font-medium text-blue-600">{t("Kelola")}</Link>
              </div>
              <ul className="divide-y divide-slate-100">
                {live.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="flex items-center gap-2">
                      {a.wallet_key || a.bank_key ? <ProviderLogo provider={(a.wallet_key ?? a.bank_key)!} className="h-5 w-auto" /> : <Icon name="wallet" className="size-4 text-blue-600" />} {a.name}
                      {a.last4 && <span className="text-xs text-slate-600">•••• {a.last4}</span>}
                      {a.is_fund && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">{t("Dana cicilan")}</span>}
                    </span>
                    <span className="font-semibold tabular-nums">{rupiah(a.balance)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
