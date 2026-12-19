import { rupiah } from "@/lib/format";
import type { DepositPlan } from "@/lib/installment-calc";
import type { GoalStatus } from "@/lib/savings";
import { getT } from "@/lib/i18n/server";

const TONE: Record<GoalStatus, string> = {
  tercapai: "bg-green-50 text-green-800",
  sesuai: "bg-blue-50 text-blue-800",
  tertinggal: "bg-amber-50 text-amber-900",
  terlewat: "bg-red-50 text-red-700",
};

export async function GoalStatusChip({ status }: { status: GoalStatus }) {
  const t = await getT();
  const label: Record<GoalStatus, string> = {
    tercapai: t("Tercapai"), sesuai: t("Sesuai jalur"), tertinggal: t("Tertinggal"), terlewat: t("Melewati tanggal target"),
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[status]}`}>{label[status]}</span>;
}

/** Tiga kotak setoran: per hari, per minggu, per bulan. Tanpa rencana (null) tidak menampilkan apa pun. */
export async function PlanTiles({ plan }: { plan: DepositPlan | null }) {
  const t = await getT();
  if (!plan || plan.perDay == null) return null;
  return (
    <ul className="grid grid-cols-3 gap-2">
      {[
        { label: t("Tiap hari"), value: plan.perDay },
        { label: t("Tiap minggu"), value: plan.perWeek! },
        { label: t("Tiap bulan"), value: plan.perMonth! },
      ].map((o) => (
        <li key={o.label} className="min-w-0 rounded-lg bg-slate-50 px-2 py-2 ring-1 ring-slate-200">
          <p className="text-xs text-slate-600">{o.label}</p>
          <p className="whitespace-nowrap text-[12px] font-semibold tabular-nums min-[400px]:text-[13px] sm:text-base">{rupiah(o.value)}</p>
        </li>
      ))}
    </ul>
  );
}
