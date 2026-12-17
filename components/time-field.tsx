"use client";

import { useT } from "./lang-provider";

/**
 * Waktu transaksi. Secara bawaan "otomatis": tidak ada isian yang dikirim dan server memakai waktu saat
 * transaksi disimpan. Pengguna bisa memilih "Ubah waktu" bila perlu mencatat transaksi yang sudah lewat.
 */
export function TimeField({
  id, value, onChange, custom, onCustomChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  custom: boolean;
  /** Dipanggil saat pengguna beralih antara otomatis dan manual. */
  onCustomChange: (custom: boolean) => void;
}) {
  const t = useT();
  if (!custom) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-600">{t("Waktu")}</p>
          <p className="text-sm font-semibold text-slate-900">{t("Otomatis, saat disimpan (WITA)")}</p>
        </div>
        <button type="button" onClick={() => onCustomChange(true)} className="btn-ghost btn-sm shrink-0">{t("Ubah waktu")}</button>
      </div>
    );
  }
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3">
        <label htmlFor={id} className="label !mb-0">{t("Tanggal & waktu (WITA)")}</label>
        <button type="button" onClick={() => onCustomChange(false)} className="text-xs font-semibold text-blue-700 hover:underline">{t("Pakai otomatis")}</button>
      </div>
      <input id={id} name="occurred_at" type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} required className="input" />
    </div>
  );
}
