import Link from "next/link";
import { Icon } from "@/components/icons";
import { Progress } from "@/components/installment-ui";
import { SavingsGoalForm } from "@/components/savings-goal-form";
import { GoalStatusChip, PlanTiles } from "@/components/savings-ui";
import { EmptyState } from "@/components/txn-ui";
import { getSavings, movedByGoal } from "@/lib/data";
import { dayKey, fmtDate, rupiah } from "@/lib/format";
import { depositDate } from "@/lib/installment-calc";
import { getLang, getT } from "@/lib/i18n/server";
import { goalProgress } from "@/lib/savings";

export async function generateMetadata() {
  return { title: (await getT())("Tabungan") };
}

export default async function Tabungan() {
  const t = await getT();
  const lang = await getLang();
  const data = await getSavings();
  const today = dayKey(new Date());

  if (!data.ready) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">{t("Tabungan")}</h1>
        <section className="card border-amber-600/40 bg-amber-50">
          <h2 className="font-semibold text-amber-900">{t("Database perlu diperbarui")}</h2>
          <p className="mt-1 text-sm text-slate-700">{t("Fitur Tabungan butuh tabel baru. Jalankan SQL Tahap 6 (berkas supabase/tabungan.sql) di Supabase (SQL Editor), lalu muat ulang halaman ini.")}</p>
        </section>
      </div>
    );
  }

  const moved = movedByGoal(data.moves);
  const rows = data.goals
    .map((g) => ({ g, p: goalProgress(g, moved.get(g.id) ?? 0, today) }))
    .sort((a, b) => Number(a.p.achieved) - Number(b.p.achieved) || a.g.target_date.localeCompare(b.g.target_date));
  const totalSaved = rows.reduce((s, r) => s + r.p.saved, 0);
  const active = rows.filter((r) => !r.p.achieved);
  const minDate = depositDate(today, "hari", 2);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold">{t("Tabungan")}</h1>
        <p className="text-sm text-slate-600">{t("Buat target menabung dan lihat berapa yang perlu disetor tiap hari, minggu, atau bulan.")}</p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section className="space-y-3" aria-label={t("Daftar target")}>
          {rows.length > 0 && (
            <div className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm">
              <p className="text-sm font-medium text-blue-100">{t("Total tabungan")}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{rupiah(totalSaved)}</p>
              <p className="mt-2 text-sm text-blue-100">{t("{n} target berjalan", { n: active.length })}</p>
            </div>
          )}

          {rows.length === 0 ? (
            <EmptyState title={t("Belum ada target tabungan")}>
              {t("Buat target lewat formulir di sebelah kanan (atau di bawah di ponsel), lalu catat setoran tiap kali menabung.")}
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {rows.map(({ g, p }) => (
                <li key={g.id} className={`card space-y-3 ${p.achieved ? "opacity-80" : ""}`}>
                  <Link href={`/tabungan/${g.id}`} className="block space-y-2 hover:opacity-90">
                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name="piggy" className="size-5" /></span>
                        <span className="truncate text-sm font-semibold">{g.name}</span>
                      </span>
                      <GoalStatusChip status={p.status} />
                    </span>
                    <Progress value={p.pct / 100} label={g.name} />
                    <span className="flex flex-wrap justify-between gap-x-3 text-xs text-slate-600">
                      <span><span className="font-semibold text-slate-900 tabular-nums">{rupiah(p.saved)}</span> / {rupiah(g.target_amount)} · {p.pct}%</span>
                      <span>{p.achieved ? t("Target tercapai") : p.daysLeft < 0 ? t("Lewat {n} hari", { n: -p.daysLeft }) : t("{n} hari lagi · {date}", { n: p.daysLeft, date: fmtDate(g.target_date, lang) })}</span>
                    </span>
                  </Link>
                  {!p.achieved && p.plan && p.plan.perDay != null && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-slate-600">{t("Supaya tercapai pada {date}, sisihkan:", { date: fmtDate(g.target_date, lang) })}</p>
                      <PlanTiles plan={p.plan} />
                    </div>
                  )}
                  {!p.achieved && p.plan && p.plan.perDay == null && (
                    <p className="text-xs text-red-700">{t("Tanggal target sudah tiba; masih kurang {amount}.", { amount: rupiah(p.remaining) })}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-label={t("Tambah target")}>
          <h2 className="mb-3 text-sm font-semibold">{t("Tambah target")}</h2>
          <SavingsGoalForm minDate={minDate} />
        </section>
      </div>
    </div>
  );
}
