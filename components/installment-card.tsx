import Link from "next/link";
import { fmtDate, rupiah } from "@/lib/format";
import type { Line, Shortfall } from "@/lib/installment-calc";
import { VerdictBadge } from "./installment-calculator";
import { Icon } from "./icons";

/** Ringkasan Cicilan di Beranda. Dana cicilan terpisah dari Total saldo. */
export function InstallmentCard({
  nearest, monthRemaining, today, endOfMonthResult, fundTotal, hasFund,
}: {
  nearest: Line | null;
  monthRemaining: number;
  today: Shortfall;
  endOfMonthResult: Shortfall;
  fundTotal: number;
  hasFund: boolean;
}) {
  return (
    <section className="card space-y-3" aria-label="Cicilan">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Icon name="card" className="size-4 text-blue-800" /> Cicilan</h2>
        <Link href="/cicilan" className="text-sm font-medium text-blue-600">Kelola</Link>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-slate-600">Tagihan terdekat</dt>
          <dd className="font-semibold">
            {nearest ? (
              <Link href={`/cicilan/${nearest.id}`} className="hover:underline">
                {nearest.name}
                <span className="block text-xs font-normal text-slate-600">{fmtDate(nearest.due!)} · {rupiah(nearest.amount)}</span>
              </Link>
            ) : "Tidak ada"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-600">Sisa tagihan bulan ini</dt>
          <dd className="font-semibold tabular-nums">{rupiah(monthRemaining)}</dd>
        </div>
      </dl>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">Per hari ini</span>
          <VerdictBadge verdict={today.verdict} amount={today.amount} className="text-sm" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">Sampai akhir bulan</span>
          <VerdictBadge verdict={endOfMonthResult.verdict} amount={endOfMonthResult.amount} className="text-sm" />
        </div>
        <p className="text-xs text-slate-600">
          {hasFund
            ? <>Dana cicilan: <span className="font-semibold text-slate-900">{rupiah(fundTotal)}</span> (terpisah dari Total saldo)</>
            : <>Belum ada dompet dana cicilan. <Link href="/dompet#tambah" className="font-medium text-blue-800 underline">Buat dompetnya</Link></>}
        </p>
      </div>
    </section>
  );
}
