"use client";

import { useState } from "react";
import { saveAllocation } from "@/lib/actions";
import { rupiah } from "@/lib/format";
import { REDISTRIBUTE_LABEL, splitEvenly, splitProportional, type Redistribute } from "@/lib/installment-plan";
import type { Period } from "@/lib/installment-calc";
import { ActionForm, SubmitButton } from "./action-form";
import { useT } from "./lang-provider";
import { ProviderBadge, type BadgeSource } from "./provider-badge";
import { Select } from "./select";

export interface AllocItem {
  id: string;
  name: string;
  remaining: number;
  allocation: number;
  /** Cicilan bulanan punya jadwal tetap; fleksibel bebas dibayar kapan saja. */
  monthly: boolean;
  /** Setoran minimal per periode agar tagihan terdekat terkumpul tepat waktu; 0 bila tanpa jatuh tempo. */
  need: number;
  src: BadgeSource;
}

const digitsOf = (s: string) => s.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
const show = (d: string) => (d ? Number(d).toLocaleString("id-ID") : "");

/** Dana yang disisihkan per periode dan pembagiannya ke tiap cicilan fleksibel. Menampilkan sisa yang belum dialokasikan secara langsung. */
export function AllocationForm({
  period: p0, total: t0, redistribute: r0, items, hasFlex,
}: {
  period: Period;
  total: number;
  redistribute: Redistribute;
  items: AllocItem[];
  /** Pengalihan alokasi hanya berlaku untuk cicilan fleksibel. */
  hasFlex: boolean;
}) {
  const t = useT();
  const [period, setPeriod] = useState<string>(p0);
  const [redistribute, setRedistribute] = useState<string>(r0);
  const [total, setTotal] = useState(t0 ? String(t0) : "");
  const [alloc, setAlloc] = useState<Record<string, string>>(() => Object.fromEntries(items.map((i) => [i.id, i.allocation ? String(i.allocation) : ""])));

  const sum = Object.values(alloc).reduce((s, v) => s + (v ? Number(v) : 0), 0);
  const totalN = total ? Number(total) : 0;
  const free = totalN - sum;

  function splitRata() { applySplit(splitEvenly); }
  function splitSisa() { applySplit(splitProportional); }
  // Sebesar kebutuhan tiap cicilan; bila dana kurang, bagiannya dikecilkan sebanding (splitProportional membatasi di kebutuhan).
  function splitSetoran() {
    const parts = splitProportional(totalN, items.map((i) => i.need));
    setAlloc(Object.fromEntries(items.map((i, k) => [i.id, parts[k] ? String(parts[k]) : ""])));
  }
  const sumNeed = items.reduce((s, i) => s + i.need, 0);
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
        <button type="button" onClick={splitSisa} disabled={totalN <= 0 || items.length === 0} className="btn-ghost btn-sm">
          {t("Bagi sesuai sisa")}
        </button>
        <button type="button" onClick={splitSetoran} disabled={totalN <= 0 || sumNeed <= 0} className="btn-ghost btn-sm">
          {t("Bagi sesuai setoran")}
        </button>
        <span className="text-xs text-slate-600">{t("Bagi rata: sama besar. Bagi sesuai sisa: cicilan yang sisanya lebih besar mendapat bagian lebih besar. Bagi sesuai setoran: sebesar kebutuhan tiap cicilan agar tagihannya terkumpul tepat waktu. Angkanya masih bisa diubah.")}</span>
      </div>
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
