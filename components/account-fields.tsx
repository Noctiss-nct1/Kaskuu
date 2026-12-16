"use client";

import { useState } from "react";
import { BANK_OPTIONS } from "@/lib/banks";
import { KIND_LABEL, type AccountWithBalance } from "@/lib/types";
import { BankLogo } from "./bank-logo";
import { Icon } from "./icons";

export function AccountFields({ a }: { a?: AccountWithBalance }) {
  const k = a?.id ?? "new";
  const [kind, setKind] = useState<string>(a?.kind ?? "bank");
  const [showNumber, setShowNumber] = useState(false);
  const bank = a?.bank_key ?? "";

  const bankChoice =
    "flex min-h-14 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 " +
    "transition peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:ring-2 peer-checked:ring-blue-600/30 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 hover:bg-slate-50";

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`an-${k}`}>Nama dompet / rekening</label>
        <input id={`an-${k}`} name="name" required maxLength={60} defaultValue={a?.name} placeholder="mis. BCA Tabungan" className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`ak-${k}`}>Jenis</label>
        <select id={`ak-${k}`} name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className="input">
          {Object.entries(KIND_LABEL).map(([key, v]) => <option key={key} value={key}>{v}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`ao-${k}`}>Saldo awal (Rp)</label>
        <input id={`ao-${k}`} name="opening_balance" inputMode="numeric" defaultValue={a?.opening_balance ?? 0} className="input" />
      </div>

      {kind === "bank" && (
        <>
          <fieldset className="sm:col-span-2">
            <legend className="label">Bank (untuk pencocokan otomatis)</legend>
            <div className="grid grid-cols-3 gap-2">
              {BANK_OPTIONS.map((b) => (
                <label key={b.key} className="block">
                  <input type="radio" name="bank_key" value={b.key} defaultChecked={bank === b.key} className="peer sr-only" />
                  <span className={bankChoice}><BankLogo bank={b.key} /><span className="sr-only">{b.label}</span></span>
                </label>
              ))}
              <label className="block">
                <input type="radio" name="bank_key" value="" defaultChecked={bank === ""} className="peer sr-only" />
                <span className={bankChoice}>Lainnya</span>
              </label>
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <label className="label" htmlFor={`an2-${k}`}>Nomor rekening</label>
            <div className="relative">
              <input
                id={`an2-${k}`}
                name="account_number"
                type={showNumber ? "text" : "password"}
                inputMode="numeric"
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore
                maxLength={24}
                placeholder={a?.last4 ? "Kosongkan bila tidak diubah" : "mis. 1234567890"}
                className="input pr-12"
              />
              <button
                type="button"
                onClick={() => setShowNumber((v) => !v)}
                aria-label={showNumber ? "Sembunyikan nomor yang diketik" : "Tampilkan nomor yang diketik"}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-600 hover:text-slate-900"
              >
                <Icon name={showNumber ? "eyeOff" : "eye"} className="size-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {a?.last4
                ? <>Tersimpan: <span className="font-semibold tabular-nums">•••• •••• {a.last4}</span>. </>
                : null}
              Nomor lengkap disimpan terenkripsi dan tidak pernah ditampilkan lagi; hanya 4 digit akhir yang terlihat.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
