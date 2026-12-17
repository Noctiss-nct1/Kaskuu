import Link from "next/link";
import { Icon } from "@/components/icons";
import { Tx } from "./tx";
import { Select } from "./select";
import type { DepositPlan, Period, Shortfall, SufficiencyResult } from "@/lib/installment-calc";
import { fmtDate, monthLabel, rupiah } from "@/lib/format";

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

const PER_LABEL: Record<Period, string> = { hari: "hari", minggu: "minggu", bulan: "bulan" };

/** Kalkulator kurang/lebih: formulir GET (tanggal, rencana setoran) dan hasilnya. */
export function InstallmentCalculator({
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
  const past = asOf < today;
  return (
    <section className="card space-y-4" aria-label="Kalkulator kurang atau lebih">
      <div>
        <h2 className="text-sm font-semibold">Kalkulator kurang / lebih</h2>
        <p className="text-xs text-slate-600">Cek apakah dana cicilan cukup untuk semua tagihan sampai tanggal tertentu.</p>
      </div>

      <form action="/cicilan" className="grid gap-3 sm:grid-cols-[1fr_auto]" aria-label="Pilih tanggal">
        <div>
          <label htmlFor="calc-date" className="label">Hitung sampai tanggal</label>
          <input id="calc-date" name="sampai" type="date" defaultValue={asOf} required className="input" />
        </div>
        <details className="sm:col-span-2" open={deposit > 0}>
          <summary className="min-h-10 cursor-pointer select-none py-2 text-sm font-medium text-slate-700">Rencana setoran (opsional)</summary>
          <div className="grid gap-3 pb-1 sm:grid-cols-2">
            <div>
              <label htmlFor="calc-dep" className="label">Setor (Rp)</label>
              <input id="calc-dep" name="setor" inputMode="numeric" defaultValue={deposit || ""} placeholder="mis. 50000" className="input" />
            </div>
            <div>
              <label htmlFor="calc-per" className="label">Setiap</label>
              <Select
                id="calc-per" name="per" defaultValue={per} title="Setiap"
                options={[{ value: "hari", label: "Hari" }, { value: "minggu", label: "Minggu (7 hari)" }, { value: "bulan", label: "Bulan" }]}
              />
            </div>
          </div>
        </details>
        <button className="btn-primary btn-sm self-end sm:col-span-2 sm:w-fit">Hitung</button>
      </form>

      <div className="space-y-3 border-t border-slate-100 pt-4" aria-live="polite">
        <p className="text-xs font-medium text-slate-600">
          Per {fmtDate(asOf)}{asOf === today ? " (hari ini)" : past ? " (sudah lewat)" : ""}
        </p>
        <VerdictBadge verdict={result.verdict} amount={result.amount} />
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div><dt className="text-xs text-slate-600">Kewajiban</dt><dd className="font-semibold tabular-nums">{rupiah(result.obligation)}</dd></div>
          <div><dt className="text-xs text-slate-600">Dana cicilan</dt><dd className="font-semibold tabular-nums">{rupiah(result.fund)}</dd></div>
          <div><dt className="text-xs text-slate-600">Selisih</dt><dd className={`font-semibold tabular-nums ${result.diff < 0 ? "text-red-600" : "text-green-700"}`}>{result.diff < 0 ? "−" : result.diff > 0 ? "+" : ""}{rupiah(result.amount)}</dd></div>
        </dl>
        {!hasFund && (
          <p className="text-xs text-amber-800">
            Belum ada dompet dana cicilan, jadi dana dianggap Rp 0. <Link href="/dompet#tambah" className="font-medium underline">Buat dompetnya</Link> lalu isi lewat transfer.
          </p>
        )}
        {past && <p className="text-xs text-slate-600">Untuk tanggal yang sudah lewat, dana dihitung dari saldo dompet pada akhir hari itu.</p>}

        {result.lines.length === 0 ? (
          <p className="text-sm text-slate-600">Tidak ada tagihan yang jatuh tempo sampai tanggal ini.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Per bulan</h3>
              <ul className="divide-y divide-slate-100 text-sm">
                {result.byMonth.map((m) => (
                  <li key={m.month} className="flex justify-between py-1.5">
                    <span>{m.month === "tanpa" ? "Tanpa jatuh tempo" : monthLabel(m.month)}</span>
                    <span className="font-semibold tabular-nums">{rupiah(m.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">Per cicilan</h3>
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
            <p className="font-semibold">Supaya cukup pada {fmtDate(asOf)}</p>
            {plan.perDay == null ? (
              <p className="mt-1">Tanggalnya sudah tiba, jadi kekurangan <span className="font-semibold">{rupiah(plan.now)}</span> perlu ditutup sekarang.</p>
            ) : (
              <>
                <p className="mt-0.5 text-xs text-slate-600">Pilih salah satu cara setor:</p>
                <ul className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2">
                  {[
                    { label: "Tiap hari", value: plan.perDay },
                    { label: "Tiap minggu", value: plan.perWeek! },
                    { label: "Tiap bulan", value: plan.perMonth! },
                  ].map((o) => (
                    <li key={o.label} className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                      <p className="text-xs text-slate-600">{o.label}</p>
                      <p className="font-semibold tabular-nums">{rupiah(o.value)}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-1 text-xs text-slate-600">Setoran pertama dilakukan hari ini lalu berulang; dibulatkan ke atas.</p>
          </div>
        )}

        {sufficiency && (
          <div className="rounded-xl bg-blue-50 p-3 text-sm">
            <p className="font-semibold">Dengan setor {rupiah(deposit)} tiap {PER_LABEL[per]}</p>
            {sufficiency.none ? (
              <p className="mt-1">Tidak ada kewajiban yang tersisa.</p>
            ) : sufficiency.already ? (
              <p className="mt-1">Dana sudah cukup untuk semua tagihan, hari ini sampai tagihan terakhir.</p>
            ) : sufficiency.date ? (
              <p className="mt-1">Dana diperkirakan cukup mulai <span className="font-semibold">{fmtDate(sufficiency.date)}</span> dan seterusnya.</p>
            ) : (
              <p className="mt-1">Dana belum akan cukup. Isi jumlah setoran lebih dari 0.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
