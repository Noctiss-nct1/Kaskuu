import Link from "next/link";
import { fmtDate, rupiah } from "@/lib/format";
import type { InstallmentPlan } from "@/lib/installment-calc";
import { getLang, getT } from "@/lib/i18n/server";

/**
 * Setoran yang dibutuhkan per cicilan: untuk tiap cicilan yang belum lunas, berapa per hari / minggu / bulan agar
 * tagihan berikutnya terkumpul tepat waktu. `single` = dipakai di halaman rincian satu cicilan (tanpa judul dan tautan).
 */
export async function InstallmentPlans({ plans, single = false }: { plans: InstallmentPlan[]; single?: boolean }) {
  const t = await getT();
  const lang = await getLang();
  if (plans.length === 0) return null;
  return (
    <section className="card space-y-3" aria-label={t("Setoran per cicilan")}>
      <div>
        <h2 className="text-sm font-semibold">{single ? t("Setoran yang dibutuhkan") : t("Setoran per cicilan")}</h2>
        <p className="text-xs text-slate-600">
          {t("Berapa yang perlu disetor tiap hari, minggu, atau bulan agar tagihan berikutnya terkumpul tepat waktu. Dihitung untuk tiap cicilan saja, tanpa mengurangi dana cicilan yang sudah ada.")}
        </p>
      </div>
      <ul className="divide-y divide-slate-100">
        {plans.map((p) => (
          <li key={p.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3">
              {single ? (
                <span className="text-sm font-semibold">{p.name}</span>
              ) : (
                <Link href={`/cicilan/${p.id}`} className="min-w-0 truncate text-sm font-semibold text-blue-800 hover:underline">{p.name}</Link>
              )}
              <span className="shrink-0 text-sm font-semibold tabular-nums">{rupiah(p.amount)}</span>
            </div>
            <p className="text-xs text-slate-600">
              {p.due == null
                ? t("Sisa utang tanpa tanggal jatuh tempo, jadi belum bisa dibagi per periode.")
                : p.overdue
                  ? t("Sudah jatuh tempo sejak {date}: perlu dibayar sekarang.", { date: fmtDate(p.due, lang) })
                  : t("Tagihan berikutnya jatuh tempo {date}", { date: fmtDate(p.due, lang) })}
            </p>
            {p.plan && p.plan.perDay != null && (
              <ul className="grid grid-cols-3 gap-2">
                {[
                  { label: t("Tiap hari"), value: p.plan.perDay },
                  { label: t("Tiap minggu"), value: p.plan.perWeek! },
                  { label: t("Tiap bulan"), value: p.plan.perMonth! },
                ].map((o) => (
                  <li key={o.label} className="min-w-0 rounded-lg bg-slate-50 px-2 py-2 ring-1 ring-slate-200">
                    <p className="text-xs text-slate-600">{o.label}</p>
                    <p className="whitespace-nowrap text-[12px] font-semibold tabular-nums min-[400px]:text-[13px] sm:text-base">{rupiah(o.value)}</p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
