"use client";

import { useRef, useState } from "react";
import { BANK_OPTIONS, WALLET_OPTIONS } from "@/lib/banks";
import { KIND_LABEL, type AccountWithBalance } from "@/lib/types";
import { Icon } from "./icons";
import { useT } from "./lang-provider";
import { ProviderLogo, type ProviderKey } from "./provider-logo";
import { Select } from "./select";

const CHOICE =
  "flex min-h-14 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 " +
  "transition peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:ring-2 peer-checked:ring-blue-600/30 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 hover:bg-slate-50";

export function AccountFields({ a }: { a?: AccountWithBalance }) {
  const t = useT();
  const k = a?.id ?? "new";
  const [kind, setKind] = useState<string>(a?.kind ?? "bank");
  const [name, setName] = useState(a?.name ?? "");
  const [showNumber, setShowNumber] = useState(false);
  const autoName = useRef("");

  // Memilih bank/e-wallet mengisi nama dompet bila masih kosong (atau masih berisi nama otomatis sebelumnya).
  const suggestName = (label: string) => {
    if (!name || name === autoName.current) {
      autoName.current = label;
      setName(label);
    }
  };

  const isWallet = kind === "ewallet";
  const options = isWallet ? WALLET_OPTIONS : BANK_OPTIONS;
  const field = isWallet ? "wallet_key" : "bank_key";
  const current = isWallet ? (a?.wallet_key ?? "") : (a?.bank_key ?? "");

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      {a?.kind === "ewallet" && <input type="hidden" name="was_wallet" value="1" />}
      {a?.is_fund && <input type="hidden" name="was_fund" value="1" />}
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`an-${k}`}>{t("Nama dompet / rekening")}</label>
        <input
          id={`an-${k}`} name="name" required maxLength={60} value={name}
          onChange={(e) => setName(e.target.value)} placeholder={t("mis. BCA Tabungan")} className="input"
        />
      </div>
      <div>
        <label className="label" htmlFor={`ak-${k}`}>{t("Jenis")}</label>
        <Select
          id={`ak-${k}`} name="kind" value={kind} onChange={setKind} title={t("Jenis dompet")}
          options={Object.entries(KIND_LABEL).map(([key, v]) => ({ value: key, label: t(v) }))}
        />
      </div>
      <div>
        <label className="label" htmlFor={`ao-${k}`}>{t("Saldo awal (Rp)")}</label>
        <input id={`ao-${k}`} name="opening_balance" inputMode="numeric" defaultValue={a?.opening_balance ?? 0} className="input" />
      </div>

      <div className="sm:col-span-2">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50">
          <input type="checkbox" name="is_fund" value="1" defaultChecked={!!a?.is_fund} className="mt-0.5 size-5 shrink-0 accent-blue-800" />
          <span>
            <span className="block font-medium text-slate-900">{t("Dana cicilan (terpisah)")}</span>
            <span className="block text-xs text-slate-600">
              {t("Uang di dompet ini khusus untuk membayar cicilan. Tidak ikut Total saldo, tren saldo, maupun pemasukan bulanan.")}
            </span>
          </span>
        </label>
      </div>

      {kind !== "tunai" && (
        <>
          {/* key memaksa radio dibuat ulang saat berpindah antara bank dan e-wallet */}
          <fieldset key={field} className="sm:col-span-2">
            <legend className="label">{isWallet ? t("E-wallet") : t("Bank (untuk pencocokan otomatis)")}</legend>
            <div className="grid grid-cols-3 gap-2">
              {options.map((o) => (
                <label key={o.key} className="block">
                  <input
                    type="radio" name={field} value={o.key} defaultChecked={current === o.key}
                    onChange={() => suggestName(o.label)} className="peer sr-only"
                  />
                  <span className={CHOICE}>
                    <ProviderLogo provider={o.key as ProviderKey} className="h-7 max-w-full w-auto" />
                    <span className="sr-only">{o.label}</span>
                  </span>
                </label>
              ))}
              <label className="block">
                <input type="radio" name={field} value="" defaultChecked={current === ""} className="peer sr-only" />
                <span className={CHOICE}>{isWallet ? t("E-wallet lain") : t("Bank lain")}</span>
              </label>
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <label className="label" htmlFor={`an2-${k}`}>{isWallet ? t("Nomor HP terdaftar") : t("Nomor rekening")}</label>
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
                placeholder={a?.last4 ? t("Kosongkan bila tidak diubah") : isWallet ? t("mis. 081234567890") : t("mis. 1234567890")}
                className="input pr-12"
              />
              <button
                type="button"
                onClick={() => setShowNumber((v) => !v)}
                aria-label={showNumber ? t("Sembunyikan nomor yang diketik") : t("Tampilkan nomor yang diketik")}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-600 hover:text-slate-900"
              >
                <Icon name={showNumber ? "eyeOff" : "eye"} className="size-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {a?.last4 ? <>{t("Tersimpan:")} <span className="font-semibold tabular-nums">•••• •••• {a.last4}</span>. </> : null}
              {t("Nomor lengkap disimpan terenkripsi dan tidak pernah ditampilkan lagi; hanya 4 digit akhir yang terlihat.")}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
