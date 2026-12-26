import Link from "next/link";
import { Icon } from "@/components/icons";
import { InstallmentForm } from "@/components/installment-form";
import { badgeSource, Progress, recentProviderKeys, StatusChip } from "@/components/installment-ui";
import { ProviderBadge } from "@/components/provider-badge";
import { InstallmentCalculator } from "@/components/installment-calculator";
import { InstallmentPlans } from "@/components/installment-plans";
import { EmptyState } from "@/components/txn-ui";
import { getAccounts, getInstallments, getSession, one } from "@/lib/data";
import { dayKey, fmtDate, rupiah, startOfLocalDay } from "@/lib/format";
import { fundSufficientDate, installmentPlans, nearestDue, shortfall, suggestDeposits, toCalcItems, depositDate, type Period } from "@/lib/installment-calc";
import { isIsoDate, parseRupiah, summarize, type Status } from "@/lib/installments";
import { splitWallets } from "@/lib/wallets";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Cicilan") };
}

const URGENCY: Record<Status, number> = { terlambat: 0, jatuh_tempo: 1, belum: 2, lunas: 3 };

export default async function Cicilan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const t = await getT();
  const lang = await getLang();
  const [data, accounts] = await Promise.all([getInstallments(), getAccounts()]);
  const today = dayKey(new Date());
  const { fundTotal, funds } = splitWallets(accounts);

  if (!data.ready) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">{t("Cicilan")}</h1>
        <section className="card border-amber-600/40 bg-amber-50">
          <h2 className="font-semibold text-amber-900">{t("Database perlu diperbarui")}</h2>
          <p className="mt-1 text-sm text-slate-700">{t("Fitur Cicilan butuh tabel baru. Jalankan SQL Tahap 3 di Supabase (SQL Editor), lalu muat ulang halaman ini.")}</p>
        </section>
      </div>
    );
  }

  const paidBy = new Map<string, number>();
  for (const p of data.payments) paidBy.set(p.installment_id, (paidBy.get(p.installment_id) ?? 0) + p.amount);

  const rows = data.installments
    .filter((i) => !i.archived)
    .map((i) => ({ i, s: summarize(i, paidBy.get(i.id) ?? 0, today) }))
    .sort((a, b) => URGENCY[a.s.status] - URGENCY[b.s.status] || (a.s.next?.due ?? "9999").localeCompare(b.s.next?.due ?? "9999"));

  const active = rows.filter((r) => r.s.status !== "lunas");
  const remaining = active.reduce((s, r) => s + r.s.remaining, 0);
  const recent = recentProviderKeys(data.installments);

  // Kalkulator kurang/lebih. Tanggal bawaan: tagihan terdekat, atau hari ini.
  const itemsNow = toCalcItems(data.installments, data.payments);
  const near = nearestDue(itemsNow, today);
  const reqDate = one(sp.sampai);
  const asOf = isIsoDate(reqDate) ? reqDate : near?.due && near.due >= today ? near.due : today;
  const per = (["hari", "minggu", "bulan"].includes(one(sp.per) ?? "") ? one(sp.per) : "minggu") as Period;
  const deposit = parseRupiah(one(sp.setor) ?? "") ?? 0;

  // Dana pada tanggal yang sudah lewat = saldo sekarang dikurangi gerakan dompet dana setelah tanggal itu.
  let fund = fundTotal;
  if (asOf < today && funds.length > 0) {
    const { supabase } = await getSession();
    const after = startOfLocalDay(depositDate(asOf, "hari", 2)).toISOString();
    const { data: moved } = await supabase
      .from("transactions").select("type,amount")
      .eq("status", "tercatat").in("account_id", funds.map((f) => f.id)).gte("occurred_at", after).limit(5000);
    fund -= (moved ?? []).reduce((sum, m) => sum + (m.type === "masuk" ? 1 : -1) * Number(m.amount), 0);
  }
  const calc = shortfall(toCalcItems(data.installments, data.payments, asOf < today ? asOf : undefined), fund, asOf);
  const plan = suggestDeposits(-Math.min(0, calc.diff), today, asOf);
  const suff = deposit > 0 ? fundSufficientDate(itemsNow, fundTotal, today, deposit, per) : null;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold">{t("Cicilan")}</h1>
        <p className="text-sm text-slate-600">{t("Pantau tagihan cicilan dan pinjaman, lengkap dengan jatuh tempo dan pembayarannya.")}</p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section className="space-y-3" aria-label={t("Daftar cicilan")}>
          {rows.length > 0 && (
            <div className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm">
              <p className="text-sm font-medium text-blue-100">{t("Sisa semua cicilan")}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{rupiah(remaining)}</p>
              <p className="mt-2 text-sm text-blue-100">
                {t("{n} cicilan berjalan", { n: active.length })}
                {funds.length > 0 && <> · {t("Dana cicilan")}: <span className="font-semibold text-white">{rupiah(fundTotal)}</span></>}
              </p>
            </div>
          )}

          {rows.length > 0 && (
            <InstallmentCalculator
              asOf={asOf} today={today} result={calc} plan={plan} deposit={deposit} per={per}
              sufficiency={suff} hasFund={funds.length > 0}
            />
          )}

          {rows.length > 0 && <InstallmentPlans plans={installmentPlans(itemsNow, today)} />}

          {rows.length > 0 && (
            <Link href="/cicilan/simulasi" className="card flex min-h-14 items-center gap-3 hover:bg-blue-50/50">
              <span className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name="target" /></span>
              <span className="flex-1">
                <span className="block text-sm font-semibold">{t("Alokasi & simulasi lunas")}</span>
                <span className="block text-xs text-slate-600">{t("Bagi dana harian, mingguan, atau bulanan ke cicilan fleksibel dan lihat kapan lunas")}</span>
              </span>
              <Icon name="chevron" className="size-4 text-slate-400" />
            </Link>
          )}

          {rows.length === 0 ? (
            <EmptyState title={t("Belum ada cicilan")}>
              {t("Tambahkan cicilan lewat formulir di sebelah kanan (atau di bawah di ponsel).")}
              {funds.length === 0 && <> {t("Sebaiknya buat dulu dompet")} <Link href="/dompet#tambah" className="font-medium text-blue-800 underline">{t("dana cicilan")}</Link> {t("untuk menampung uang pembayarannya.")}</>}
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {rows.map(({ i, s }) => (
                <li key={i.id}>
                  <Link href={`/cicilan/${i.id}`} className={`card flex gap-3 hover:bg-blue-50/50 ${s.status === "lunas" ? "opacity-70" : ""}`}>
                    <ProviderBadge src={badgeSource(i, data.providers)} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate text-sm font-semibold">{i.name}</span>
                        <StatusChip status={s.status} />
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-600">
                        {i.type === "bulanan" ? t("Bulanan · {amount} · tgl {day}", { amount: rupiah(i.monthly_amount ?? 0), day: i.due_day ?? "" }) : t("Fleksibel")}
                        {s.next?.due ? ` · ${t("berikutnya {date}", { date: fmtDate(s.next.due, lang) })}` : ""}
                      </span>
                      <span className="mt-2 block"><Progress value={s.progress} label={t("Progres {name}", { name: i.name })} /></span>
                      <span className="mt-1 flex justify-between text-xs text-slate-600">
                        <span>{t("Dibayar {amount}", { amount: rupiah(s.paid) })}</span>
                        <span className="font-semibold text-slate-900">{t("Sisa {amount}", { amount: rupiah(s.remaining) })}</span>
                      </span>
                    </span>
                    <Icon name="chevron" className="mt-3 size-4 shrink-0 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="tambah" className="card scroll-mt-4 lg:sticky lg:top-6" aria-label={t("Tambah cicilan")}>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon name="plus" className="size-4" /> {t("Tambah cicilan")}</h2>
          <InstallmentForm custom={data.providers} recentKeys={recent} accounts={accounts} />
        </section>
      </div>
    </div>
  );
}
