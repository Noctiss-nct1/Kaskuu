"use client";

import { useState } from "react";
import { saveAllocation } from "@/lib/actions";
import { rupiah } from "@/lib/format";
import { REDISTRIBUTE_LABEL, splitEvenly, splitProportional, type Redistribute } from "@/lib/installment-plan";
import { depositsBy, effectiveDue, neededPerPeriod, type Period } from "@/lib/installment-calc";
import { fmtDate } from "@/lib/format";
import { ActionForm, SubmitButton } from "./action-form";
import { useLang, useT } from "./lang-provider";
import { ProviderBadge, type BadgeSource } from "./provider-badge";
import { Select } from "./select";

export interface AllocItem {
  id: string;
  name: string;
  remaining: number;
  allocation: number;
  /** Cicilan bulanan punya jadwal tetap; fleksibel bebas dibayar kapan saja. */
  monthly: boolean;
  /** Tagihan yang dituju (terdekat / tunggakan); null bila tidak ada yang harus dikumpulkan. */
  bill: { amount: number; due: string | null; overdue: boolean } | null;
  src: BadgeSource;
}

const digitsOf = (s: string) => s.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
const show = (d: string) => (d ? Number(d).toLocaleString("id-ID") : "");

/** Dana yang disisihkan per periode dan pembagiannya ke tiap cicilan fleksibel. Menampilkan sisa yang belum dialokasikan secara langsung. */
export function AllocationForm({
  period: p0, total: t0, redistribute: r0, items, hasFlex, pool: pool0, start: start0, poolReady, end: end0, endReady, today,
}: {
  period: Period;
  total: number;
  redistribute: Redistribute;
  items: AllocItem[];
  /** Pengalihan alokasi hanya berlaku untuk cicilan fleksibel. */
  hasFlex: boolean;
  /** Dana yang dimiliki dan tanggal mulai menyisihkan (kartu "Dana yang sudah disisihkan"). */
  pool: number;
  start: string | null;
  poolReady: boolean;
  /** Tanggal selesai menyisihkan (opsional); endReady false bila SQL-nya belum dijalankan. */
  end: string | null;
  endReady: boolean;
  today: string;
}) {
  const t = useT();
  const lang = useLang();
  const [period, setPeriod] = useState<string>(p0);
  const [redistribute, setRedistribute] = useState<string>(r0);
  const [total, setTotal] = useState(t0 ? String(t0) : "");
  const [pool, setPool] = useState(pool0 ? String(pool0) : "");
  const [poolStart, setPoolStart] = useState(start0 ?? today);
  const [poolEnd, setPoolEnd] = useState(end0 ?? "");
  const [alloc, setAlloc] = useState<Record<string, string>>(() => Object.fromEntries(items.map((i) => [i.id, i.allocation ? String(i.allocation) : ""])));

  const sum = Object.values(alloc).reduce((s, v) => s + (v ? Number(v) : 0), 0);
  const totalN = total ? Number(total) : 0;
  const free = totalN - sum;

  // Kebutuhan dihitung dari periode dan tanggal mulai yang sedang diisi, jadi langsung berubah saat keduanya diubah.
  const from = poolStart || today;
  const endBad = !!poolEnd && poolEnd < from;
  const endUse = poolEnd && !endBad ? poolEnd : null;
  const needs = items.map((i) => (i.bill ? neededPerPeriod({ ...i.bill, due: i.bill.overdue ? i.bill.due : effectiveDue(i.bill.due, endUse) }, period as Period, from) : 0));
  const sumNeed = needs.reduce((s, n) => s + n, 0);

  // Dana yang dimiliki dibagi jumlah periode sampai tanggal selesai (atau jatuh tempo terakhir bila tanggal selesai kosong).
  const poolN = pool ? Number(pool) : 0;
  const lastDue = items.reduce<string | null>((m, i, k) => {
    if (!i.bill || needs[k] <= 0 || i.bill.overdue || !i.bill.due) return m;
    const d = effectiveDue(i.bill.due, endUse)!;
    return !m || d > m ? d : m;
  }, null);
  const horizon = endUse ?? lastDue;
  const periods = horizon && horizon >= from ? depositsBy(from, horizon, period as Period) : 0;
  const poolBudget = poolN > 0 && periods > 0 ? Math.floor(poolN / periods) : 0;

  function splitRata() { applySplit(splitEvenly); }
  // Sebesar kebutuhan tiap cicilan; bila dana kurang, bagiannya dikecilkan sebanding (splitProportional membatasi di kebutuhan).
  function splitSetoran() {
    // Anggaran per periode: dana yang dimiliki ÷ jumlah periode; bila tidak ada, isian "Dana yang disisihkan"; bila kosong, total kebutuhan.
    const budget = poolBudget > 0 ? poolBudget : totalN > 0 ? totalN : sumNeed;
    setTotal(String(budget));
    const parts = splitProportional(budget, needs);
    setAlloc(Object.fromEntries(items.map((i, k) => [i.id, parts[k] ? String(parts[k]) : ""])));
  }

  function applySplit(fn: (total: number, caps: number[]) => number[]) {
    const parts = fn(totalN, items.map((i) => i.remaining));
    setAlloc(Object.fromEntries(items.map((i, k) => [i.id, parts[k] ? String(parts[k]) : ""])));
  }

  return (
    <ActionForm action={saveAllocation} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="al-period" className="label">{t("Menyisihkan setiap")}</label>
          <Select
            id="al-period" name="period" value={period} onChange={setPeriod} title={t("Periode")}
            options={[{ value: "hari", label: t("Hari") }, { value: "minggu", label: t("Minggu (7 hari)") }, { value: "bulan", label: t("Bulan") }]}
          />
        </div>
        <div>
          <label htmlFor="al-total" className="label">{t("Dana yang disisihkan (Rp)")}</label>
          <input type="hidden" name="total" value={total} />
          <input id="al-total" inputMode="numeric" autoComplete="off" placeholder="0" className="input" value={show(total)} onChange={(e) => setTotal(digitsOf(e.target.value))} />
        </div>
        {poolReady ? (
          <>
            <div>
              <label htmlFor="al-pool" className="label">{t("Dana yang dimiliki (Rp)")}</label>
              <input type="hidden" name="pool" value={pool} />
              <input id="al-pool" inputMode="numeric" autoComplete="off" placeholder="0" className="input" value={show(pool)} onChange={(e) => setPool(digitsOf(e.target.value))} />
            </div>
            <div>
              <label htmlFor="al-pool-start" className="label">{t("Mulai menyisihkan tanggal")}</label>
              <input id="al-pool-start" name="pool_start" type="date" className="input" value={poolStart} onChange={(e) => setPoolStart(e.target.value)} />
            </div>
            {endReady ? (
              <div className="sm:col-span-2">
                <label htmlFor="al-pool-end" className="label">{t("Selesai menyisihkan tanggal (opsional)")}</label>
                <input id="al-pool-end" name="pool_end" type="date" className="input" min={from} value={poolEnd} onChange={(e) => setPoolEnd(e.target.value)} />
                {endBad && <p className="mt-1 text-xs text-red-700">{t("Tanggal selesai tidak boleh sebelum tanggal mulai.")}</p>}
                {endUse && (
                  <p className="mt-1 text-xs text-slate-600">
                    {t("Menyisihkan {from} sampai {to} ({n} {unit}). Semua cicilan harus terkumpul paling lambat pada tanggal itu.", { from: fmtDate(from, lang), to: fmtDate(endUse, lang), n: depositsBy(from, endUse, period as Period), unit: t(period) })}
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 sm:col-span-2">{t("Kolom tanggal selesai butuh SQL Tanggal selesai. Jalankan dulu di Supabase.")}</p>
            )}
            <p className="-mt-1 text-xs text-slate-600 sm:col-span-2">
              {t("Tanggal mulai dipakai untuk menghitung kebutuhan tiap cicilan (tanggal mulai dan jatuh tempo sama-sama dihitung). Bila dana diisi, dana itu disisihkan otomatis tiap periode sesuai alokasi di bawah dan hasilnya tampil di kartu Dana yang sudah disisihkan.")}
            </p>
          </>
        ) : (
          <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 sm:col-span-2">{t("Kolom dana yang dimiliki butuh SQL Dana disisihkan. Jalankan dulu di Supabase.")}</p>
        )}
        {hasFlex ? (
          <div className="sm:col-span-2">
            <label htmlFor="al-redis" className="label">{t("Alihkan alokasi yang bebas")}</label>
            <Select
              id="al-redis" name="redistribute" value={redistribute} onChange={setRedistribute} title={t("Alihkan alokasi yang bebas")}
              options={(Object.keys(REDISTRIBUTE_LABEL) as Redistribute[]).map((k) => ({ value: k, label: t(REDISTRIBUTE_LABEL[k]) }))}
            />
            <p className="mt-1 text-xs text-slate-600">
              {t("Bila menyala, dana yang belum dialokasikan dan yang dilepas cicilan yang sudah lunas dipakai untuk mempercepat cicilan lain.")}
            </p>
          </div>
        ) : (
          <input type="hidden" name="redistribute" value={redistribute} />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={splitRata} disabled={totalN <= 0 || items.length === 0} className="btn-ghost btn-sm">
          {t("Bagi rata")}
        </button>
        <button type="button" onClick={splitSetoran} disabled={sumNeed <= 0} className="btn-ghost btn-sm">
          {t("Bagi sesuai setoran")}
        </button>
        <span className="text-xs text-slate-600">{t("Bagi rata: sama besar. Bagi sesuai setoran: sebesar kebutuhan tiap cicilan agar tagihannya terkumpul tepat waktu; bila dana yang dimiliki diisi, anggaran per periode = dana ÷ jumlah periode. Angkanya masih bisa diubah.")}</span>
      </div>
      {poolBudget > 0 && sumNeed > 0 && (
        <p className="text-xs text-slate-600">
          {t("Dana {pool} ÷ {n} {unit} = {budget} per {period}.", { pool: rupiah(poolN), n: periods, unit: t(period), budget: rupiah(poolBudget), period: t(period) })}
        </p>
      )}
      {sumNeed > 0 && (
        <p className="text-xs text-slate-600">
          {t("Kebutuhan semua cicilan: {amount} per {period}.", { amount: rupiah(sumNeed), period: t(period) })}{" "}
          {totalN > 0 && totalN < sumNeed ? <span className="font-medium text-red-700">{t("Dana kurang {amount} dari kebutuhan.", { amount: rupiah(sumNeed - totalN) })}</span> : null}
        </p>
      )}

      <ul className="space-y-2" aria-label={t("Alokasi per cicilan")}>
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
            <ProviderBadge src={i.src} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{i.name}</span>
              <span className="block text-xs text-slate-600">{i.monthly ? `${t("Bulanan")} · ` : ""}{t("Sisa {amount}", { amount: rupiah(i.remaining) })}</span>
            </span>
            <span className="w-32 shrink-0">
              <input type="hidden" name={`alloc_${i.id}`} value={alloc[i.id] ?? ""} />
              <input
                inputMode="numeric" autoComplete="off" placeholder="0" aria-label={t("Alokasi {name} per {period}", { name: i.name, period: t(period) })} className="input min-h-10 text-right"
                value={show(alloc[i.id] ?? "")} onChange={(e) => setAlloc((a) => ({ ...a, [i.id]: digitsOf(e.target.value) }))}
              />
            </span>
          </li>
        ))}
      </ul>

      <p className={`text-sm font-medium ${free < 0 ? "text-red-700" : "text-slate-700"}`} role="status">
        {t("Dialokasikan {a} dari {b}", { a: rupiah(sum), b: rupiah(totalN) })} ·{" "}
        {free < 0 ? t("kelebihan {amount} (kurangi alokasi)", { amount: rupiah(-free) }) : t("belum dialokasikan {amount}", { amount: rupiah(free) })}
      </p>

      <SubmitButton className="btn-primary btn-sm">{t("Simpan alokasi")}</SubmitButton>
    </ActionForm>
  );
}
