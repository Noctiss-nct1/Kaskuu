import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { Progress } from "@/components/installment-ui";
import { SavingsGoalForm } from "@/components/savings-goal-form";
import { SavingsMoveForm } from "@/components/savings-move-form";
import { GoalStatusChip, PlanTiles } from "@/components/savings-ui";
import { deleteSavingsGoal, deleteSavingsMove } from "@/lib/actions";
import { getAccounts, getSavings, movedByGoal } from "@/lib/data";
import { dayKey, fmtDate, fmtDateTime, rupiah } from "@/lib/format";
import { depositDate } from "@/lib/installment-calc";
import { getLang, getT } from "@/lib/i18n/server";
import { goalProgress } from "@/lib/savings";

export async function generateMetadata() {
  return { title: (await getT())("Tabungan") };
}

export default async function TabunganDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const lang = await getLang();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [data, accounts] = await Promise.all([getSavings(), getAccounts()]);
  const goal = data.goals.find((g) => g.id === id);
  if (!data.ready || !goal) notFound();

  const today = dayKey(new Date());
  const moves = data.moves.filter((m) => m.goal_id === id);
  const inWallets = movedByGoal(moves).get(id) ?? 0;
  const p = goalProgress(goal, inWallets, today);

  return (
    <div className="max-w-3xl space-y-4">
      <header className="space-y-1">
        <Link href="/tabungan" className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-blue-600">
          <Icon name="chevron" className="size-4 rotate-180" /> {t("Tabungan")}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-xl font-bold">{goal.name}</h1>
          <GoalStatusChip status={p.status} />
        </div>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="card space-y-3" aria-label={t("Ringkasan")}>
            <div>
              <p className="text-xs text-slate-600">{t("Terkumpul")}</p>
              <p className="text-3xl font-bold tabular-nums">{rupiah(p.saved)}</p>
              <p className="text-sm text-slate-600">{t("dari target {amount}", { amount: rupiah(goal.target_amount) })} · {p.pct}%</p>
            </div>
            <Progress value={p.pct / 100} label={goal.name} />
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-600">{t("Sisa yang kurang")}</dt><dd className="font-semibold tabular-nums">{rupiah(p.remaining)}</dd></div>
              <div>
                <dt className="text-xs text-slate-600">{t("Tanggal target")}</dt>
                <dd className="font-semibold">
                  {fmtDate(goal.target_date, lang)}
                  <span className="block text-xs font-normal text-slate-600">
                    {p.achieved ? t("Target tercapai") : p.daysLeft < 0 ? t("Lewat {n} hari", { n: -p.daysLeft }) : t("{n} hari lagi", { n: p.daysLeft })}
                  </span>
                </dd>
              </div>
              {goal.start_amount > 0 && (
                <div><dt className="text-xs text-slate-600">{t("Sudah terkumpul sebelumnya")}</dt><dd className="font-semibold tabular-nums">{rupiah(goal.start_amount)}</dd></div>
              )}
              {!p.achieved && p.expected > 0 && (
                <div><dt className="text-xs text-slate-600">{t("Seharusnya sudah terkumpul hari ini")}</dt><dd className="font-semibold tabular-nums">{rupiah(p.expected)}</dd></div>
              )}
            </dl>
            {goal.note && <p className="text-sm text-slate-700">{goal.note}</p>}
          </section>

          {!p.achieved && (
            <section className="card space-y-3" aria-label={t("Setoran yang dibutuhkan")}>
              <h2 className="text-sm font-semibold">{t("Setoran yang dibutuhkan")}</h2>
              {p.plan && p.plan.perDay != null ? (
                <>
                  <p className="text-xs text-slate-600">{t("Supaya tercapai pada {date}, sisihkan salah satu:", { date: fmtDate(goal.target_date, lang) })}</p>
                  <PlanTiles plan={p.plan} />
                  <p className="text-xs text-slate-600">{t("Setoran pertama dilakukan hari ini lalu berulang; dibulatkan ke atas.")}</p>
                </>
              ) : (
                <p className="text-sm text-red-700">{t("Tanggal target sudah tiba; masih kurang {amount}.", { amount: rupiah(p.remaining) })}</p>
              )}
            </section>
          )}

          <section className="card" aria-label={t("Riwayat setoran")}>
            <h2 className="mb-2 text-sm font-semibold">{t("Riwayat setoran")}</h2>
            {moves.length === 0 ? (
              <p className="text-sm text-slate-600">{t("Belum ada setoran. Catat setoran pertamamu lewat formulir.")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {moves.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-semibold tabular-nums ${m.type === "keluar" ? "text-green-700" : "text-amber-800"}`}>
                        {m.type === "keluar" ? "+" : "−"}{rupiah(m.amount)}
                      </span>
                      <span className="block truncate text-xs text-slate-600">
                        {m.type === "keluar" ? t("Setor") : t("Tarik")} · {fmtDateTime(m.occurred_at, lang)}{m.account_name ? ` · ${m.account_name}` : ""}{m.note ? ` · ${m.note}` : ""}
                      </span>
                    </span>
                    <form action={deleteSavingsMove}>
                      <input type="hidden" name="id" value={m.id} />
                      <SubmitButton className="btn-ghost btn-sm" pendingText="…">
                        <Icon name="trash" className="size-4" /><span className="sr-only">{t("Hapus")}</span>
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="card" aria-label={t("Catat setoran")}>
            <h2 className="mb-3 text-sm font-semibold">{t("Catat setoran atau penarikan")}</h2>
            <SavingsMoveForm goalId={goal.id} accounts={accounts} suggested={p.plan?.perDay ?? 0} inWallets={Math.max(0, inWallets)} />
          </section>

          <section className="card" aria-label={t("Ubah target")}>
            <h2 className="mb-3 text-sm font-semibold">{t("Ubah target")}</h2>
            <SavingsGoalForm goal={goal} minDate={depositDate(today, "hari", 2)} />
          </section>

          <form action={deleteSavingsGoal} className="card">
            <input type="hidden" name="id" value={goal.id} />
            <SubmitButton className="btn-danger w-full" pendingText="Menghapus…">
              <Icon name="trash" className="size-4" /> {t("Hapus target")}
            </SubmitButton>
            <p className="mt-2 text-center text-xs text-slate-600">{t("Semua setoran dan penarikan target ini ikut dihapus, jadi saldo dompet kembali seperti sebelum menabung.")}</p>
          </form>
        </div>
      </div>
    </div>
  );
}
