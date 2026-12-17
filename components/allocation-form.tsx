"use client";

import { useState } from "react";
import { saveAllocation } from "@/lib/actions";
import { rupiah } from "@/lib/format";
import { REDISTRIBUTE_LABEL, type Redistribute } from "@/lib/installment-plan";
import type { Period } from "@/lib/installment-calc";
import { ActionForm, SubmitButton } from "./action-form";
import { ProviderBadge, type BadgeSource } from "./provider-badge";
import { Select } from "./select";

export interface AllocItem {
  id: string;
  name: string;
  remaining: number;
  allocation: number;
  src: BadgeSource;
}

const digitsOf = (s: string) => s.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
const show = (d: string) => (d ? Number(d).toLocaleString("id-ID") : "");

/** Dana yang disisihkan per periode dan pembagiannya ke tiap cicilan fleksibel. Menampilkan sisa yang belum dialokasikan secara langsung. */
export function AllocationForm({
  period: p0, total: t0, redistribute: r0, items,
}: {
  period: Period;
  total: number;
  redistribute: Redistribute;
  items: AllocItem[];
}) {
  const [period, setPeriod] = useState<string>(p0);
  const [redistribute, setRedistribute] = useState<string>(r0);
  const [total, setTotal] = useState(t0 ? String(t0) : "");
  const [alloc, setAlloc] = useState<Record<string, string>>(() => Object.fromEntries(items.map((i) => [i.id, i.allocation ? String(i.allocation) : ""])));

  const sum = Object.values(alloc).reduce((s, v) => s + (v ? Number(v) : 0), 0);
  const totalN = total ? Number(total) : 0;
  const free = totalN - sum;

  return (
    <ActionForm action={saveAllocation} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="al-period" className="label">Menyisihkan setiap</label>
          <Select
            id="al-period" name="period" value={period} onChange={setPeriod} title="Periode"
            options={[{ value: "hari", label: "Hari" }, { value: "minggu", label: "Minggu (7 hari)" }, { value: "bulan", label: "Bulan" }]}
          />
        </div>
        <div>
          <label htmlFor="al-total" className="label">Dana yang disisihkan (Rp)</label>
          <input type="hidden" name="total" value={total} />
          <input id="al-total" inputMode="numeric" autoComplete="off" placeholder="0" className="input" value={show(total)} onChange={(e) => setTotal(digitsOf(e.target.value))} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="al-redis" className="label">Alihkan alokasi yang bebas</label>
          <Select
            id="al-redis" name="redistribute" value={redistribute} onChange={setRedistribute} title="Alihkan alokasi yang bebas"
            options={(Object.keys(REDISTRIBUTE_LABEL) as Redistribute[]).map((k) => ({ value: k, label: REDISTRIBUTE_LABEL[k] }))}
          />
          <p className="mt-1 text-xs text-slate-600">
            Bila menyala, dana yang belum dialokasikan dan yang dilepas cicilan yang sudah lunas dipakai untuk mempercepat cicilan lain.
          </p>
        </div>
      </div>

      <ul className="space-y-2" aria-label="Alokasi per cicilan">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
            <ProviderBadge src={i.src} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{i.name}</span>
              <span className="block text-xs text-slate-600">Sisa {rupiah(i.remaining)}</span>
            </span>
            <span className="w-32 shrink-0">
              <input type="hidden" name={`alloc_${i.id}`} value={alloc[i.id] ?? ""} />
              <input
                inputMode="numeric" autoComplete="off" placeholder="0" aria-label={`Alokasi ${i.name} per ${period}`} className="input min-h-10 text-right"
                value={show(alloc[i.id] ?? "")} onChange={(e) => setAlloc((a) => ({ ...a, [i.id]: digitsOf(e.target.value) }))}
              />
            </span>
          </li>
        ))}
      </ul>

      <p className={`text-sm font-medium ${free < 0 ? "text-red-700" : "text-slate-700"}`} role="status">
        Dialokasikan {rupiah(sum)} dari {rupiah(totalN)} ·{" "}
        {free < 0 ? `kelebihan ${rupiah(-free)} (kurangi alokasi)` : `belum dialokasikan ${rupiah(free)}`}
      </p>

      <SubmitButton className="btn-primary btn-sm">Simpan alokasi</SubmitButton>
    </ActionForm>
  );
}
