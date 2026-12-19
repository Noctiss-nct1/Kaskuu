import Link from "next/link";
import { Icon } from "@/components/icons";
import { Tx } from "./tx";
import { Select } from "./select";
import type { DepositPlan, Period, Shortfall, SufficiencyResult } from "@/lib/installment-calc";
import { fmtDate, monthLabel, rupiah } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";

const VERDICT = {
  kurang: { tone: "border-red-600/30 bg-red-50 text-red-700", icon: "alert" as const },
  lebih: { tone: "border-green-600/30 bg-green-50 text-green-800", icon: "check" as const },
  pas: { tone: "border-blue-600/30 bg-blue-50 text-blue-800", icon: "check" as const },
};

export function VerdictBadge({ verdict, amount, className = "text-2xl" }: { verdict: Shortfall["verdict"]; amount: number; className?: string }) {
  const v = VERDICT[verdict];
  return (
    <span className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 font-bold tabular-nums ${v.tone} ${className}`}>
      <Icon name={v.icon} className="size-5" />
      {verdict === "pas" ? <Tx>Pas</Tx> : <>{verdict === "kurang" ? <Tx>Kurang</Tx> : <Tx>Lebih</Tx>} {rupiah(amount)}</>}
    </span>
  );
}

/** Kalkulator kurang/lebih: formulir GET (tanggal, rencana setoran) dan hasilnya. */
export async function InstallmentCalculator({
  asOf, today, result, plan, deposit, per, sufficiency, hasFund,
}: {
  asOf: string;
  today: string;
  result: Shortfall;
  plan: DepositPlan | null;
  deposit: number;
  per: Period;
  sufficiency: SufficiencyResult | null;
  hasFund: boolean;
}) {
  const t = await getT();
  const lang = await getLang();
  const perLabel: Record<Period, string> = { hari: t("hari"), minggu: t("minggu"), bulan: t("bulan") };
  const past = asOf < today;
  return (
    <section className="card space-y-4" aria-label={t("Kalkulator kurang atau lebih")}>
      <div>
        <h2 className="text-sm font-semibold">{t("Kalkulator kurang / lebih")}</h2>
        <p className="text-xs text-slate-600">{t("Cek apakah dana cicilan cukup untuk semua tagihan sampai tanggal tertentu.")}</p>
      </div>

      <form action="/cicilan" className="grid gap-3 sm:grid-cols-[1fr_auto]" aria-label={t("Pilih tanggal")}>
        <div>
          <label htmlFor="calc-date" className="label">{t("Hitung sampai tanggal")}</label>
          <input id="calc-date" name="sampai" type="date" defaultValue={asOf} required className="input" />
        </div>
        <details className="sm:col-span-2" open={deposit > 0}>
          <summary className="min-h-10 cursor-pointer select-none py-2 text-sm font-medium text-slate-700">{t("Rencana setoran (opsional)")}</summary>
          <div className="grid gap-3 pb-1 sm:grid-cols-2">
            <div>
              <label htmlFor="calc-dep" className="label">{t("Setor (Rp)")}</label>
              <input id="calc-dep" name="setor" inputMode="numeric" defaultValue={deposit || ""} placeholder={t("mis. 50000")} className="input" />
            </div>
            <div>
              <label htmlFor="calc-per" className="label">{t("Setiap")}</label>
              <Select
                id="calc-per" name="per" defaultValue={per} title={t("Setiap")}
                options={[{ value: "hari", label: t("Hari") }, { value: "minggu", label: t("Minggu (7 hari)") }, { value: "bulan", label: t("Bulan") }]}
              />
            </div>
          </div>
        </details>
        <button className="btn-primary btn-sm self-end sm:col-span-2 sm:w-fit">{t("Hitung")}</button>
      </form>

      <div className="space-y-3 border-t border-slate-100 pt-4" aria-live="polite">
        <p className="text-xs font-medium text-slate-600">
          {t("Per {date}", { date: fmtDate(asOf, lang) })}{asOf === today ? ` ${t("(hari ini)")}` : past ? ` ${t("(sudah lewat)")}` : ""}
        </p>
        <VerdictBadge verdict={result.verdict} amount={result.amount} />
        <dl className="grid grid-cols-3 gap-2 text-[13px] sm:gap-3 sm:text-sm">
          <div className="min-w-0"><dt className="text-xs text-slate-600">{t("Kewajiban")}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{rupiah(result.obligation)}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-slate-600">{t("Dana cicilan")}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{rupiah(result.fund)}</dd></div>
          <div><dt className="text-xs text-slate-600">{t("Selisih")}</dt><dd className={`font-semibold tabular-nums ${result.diff < 0 ? "text-red-600" : "text-green-700"}`}>{result.diff < 0 ? "−" : result.diff > 0 ? "+" : ""}{rupiah(result.amount)}</dd></div>
        </dl>
        {!hasFund && (
          <p className="text-xs text-amber-800">
            {t("Belum ada dompet dana cicilan, jadi dana dianggap Rp 0.")} <Link href="/dompet#tambah" className="font-medium underline">{t("Buat dompetnya")}</Link> {t("lalu isi lewat transfer.")}
          </p>
        )}
        {past && <p className="text-xs text-slate-600">{t("Untuk tanggal yang sudah lewat, dana dihitung dari saldo dompet pada akhir hari itu.")}</p>}

        {result.lines.length === 0 ? (
          <p className="text-sm text-slate-600">{t("Tidak ada tagihan yang jatuh tempo sampai tanggal ini.")}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{t("Per bulan")}</h3>
              <ul className="divide-y divide-slate-100 text-sm">
                {result.byMonth.map((m) => (
                  <li key={m.month} className="flex justify-between py-1.5">
                    <span>{m.month === "tanpa" ? t("Tanpa jatuh tempo") : monthLabel(m.month, false, lang)}</span>
                    <span className="font-semibold tabular-nums">{rupiah(m.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{t("Per cicilan")}</h3>
              <ul className="divide-y divide-slate-100 text-sm">
                {result.byInstallment.map((c) => (
                  <li key={c.id} className="flex justify-between gap-2 py-1.5">
                    <Link href={`/cicilan/${c.id}`} className="min-w-0 truncate text-blue-800 hover:underline">{c.name}</Link>
                    <span className="font-semibold tabular-nums">{rupiah(c.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {plan && (
          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <p className="font-semibold">{t("Supaya cukup pada {date}", { date: fmtDate(asOf, lang) })}</p>
            {plan.perDay == null ? (
              <p className="mt-1">{t("Tanggalnya sudah tiba, jadi kekurangan {amount} perlu ditutup sekarang.", { amount: rupiah(plan.now) })}</p>
            ) : (
              <>
                <p className="mt-0.5 text-xs text-slate-600">{t("Pilih salah satu cara setor:")}</p>
                <ul className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2">
                  {[
                    { label: t("Tiap hari"), value: plan.perDay },
                    { label: t("Tiap minggu"), value: plan.perWeek! },
                    { label: t("Tiap bulan"), value: plan.perMonth! },
                  ].map((o) => (
                    <li key={o.label} className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                      <p className="text-xs text-slate-600">{o.label}</p>
                      <p className="font-semibold tabular-nums">{rupiah(o.value)}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-1 text-xs text-slate-600">{t("Setoran pertama dilakukan hari ini lalu berulang; dibulatkan ke atas.")}</p>
          </div>
        )}

        {sufficiency && (
          <div className="rounded-xl bg-blue-50 p-3 text-sm">
            <p className="font-semibold">{t("Dengan setor {amount} tiap {per}", { amount: rupiah(deposit), per: perLabel[per] })}</p>
            {sufficiency.none ? (
              <p className="mt-1">{t("Tidak ada kewajiban yang tersisa.")}</p>
            ) : sufficiency.already ? (
              <p className="mt-1">{t("Dana sudah cukup untuk semua tagihan, hari ini sampai tagihan terakhir.")}</p>
            ) : sufficiency.date ? (
              <p className="mt-1">{t("Dana diperkirakan cukup mulai")} <span className="font-semibold">{fmtDate(sufficiency.date, lang)}</span> {t("dan seterusnya.")}</p>
            ) : (
              <p className="mt-1">{t("Dana belum akan cukup. Isi jumlah setoran lebih dari 0.")}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
