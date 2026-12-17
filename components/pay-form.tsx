"use client";

import { useState } from "react";
import { payInstallment, type ActionState } from "@/lib/actions";
import { fmtDate, rupiah, toLocalInput } from "@/lib/format";
import type { AccountWithBalance } from "@/lib/types";
import { ActionForm, SubmitButton } from "./action-form";
import { useLang, useT } from "./lang-provider";
import { Select } from "./select";

export interface LinkableTxn {
  id: string;
  amount: number;
  occurred_at: string;
  label: string;
}

type Mode = "dana" | "tautkan" | "catat";

/** Bayar cicilan: dari dompet (membuat pengeluaran), tautkan transaksi yang sudah ada, atau catat saja. Boleh sebagian. */
export function PayForm({
  installmentId, suggested, remaining, accounts, defaultAccountId, linkable,
}: {
  installmentId: string;
  /** Jumlah yang disarankan (tagihan berikutnya, atau sisa utang). */
  suggested: number;
  remaining: number;
  accounts: AccountWithBalance[];
  defaultAccountId: string;
  linkable: LinkableTxn[];
}) {
  const t = useT();
  const lang = useLang();
  const live = accounts.filter((a) => !a.archived);
  const [mode, setMode] = useState<Mode>("dana");
  const [digits, setDigits] = useState(String(Math.min(suggested, remaining)));
  const [account, setAccount] = useState(defaultAccountId || live[0]?.id || "");
  const [when] = useState(() => toLocalInput(new Date()));
  const wallet = live.find((a) => a.id === account);
  const amount = digits ? Number(digits) : 0;

  const submit = async (prev: ActionState, fd: FormData) => {
    const r = await payInstallment(prev, fd);
    if (r.ok) setDigits(String(Math.min(suggested, remaining)));
    return r;
  };

  const MODES: [Mode, string][] = [["dana", t("Dari dompet")], ["tautkan", t("Tautkan transaksi")], ["catat", t("Catat saja")]];

  return (
    <ActionForm action={submit} className="space-y-3">
      <input type="hidden" name="installment_id" value={installmentId} />
      <input type="hidden" name="mode" value={mode} />

      <div role="radiogroup" aria-label={t("Cara pembayaran")} className="grid grid-cols-3 gap-1.5">
        {MODES.map(([m, label]) => (
          <button
            key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
            className={`chip justify-center text-center ${mode === m ? "chip-active" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode !== "tautkan" && (
        <div>
          <label htmlFor="pay-amount" className="label">{t("Jumlah dibayar (Rp)")}</label>
          <input type="hidden" name="amount" value={digits} />
          <input
            id="pay-amount" inputMode="numeric" autoComplete="off" required className="input" placeholder="0"
            value={digits ? Number(digits).toLocaleString("id-ID") : ""}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13))}
          />
          <p className="mt-1 text-xs text-slate-600">{t("Boleh sebagian. Sisa cicilan saat ini {amount}.", { amount: rupiah(remaining) })}</p>
        </div>
      )}

      {mode === "dana" && (
        <div>
          <label htmlFor="pay-acc" className="label">{t("Bayar dari dompet")}</label>
          <Select
            id="pay-acc" name="account_id" value={account} onChange={setAccount} title={t("Bayar dari dompet")}
            options={live.map((a) => ({ value: a.id, label: `${a.name}${a.is_fund ? ` (${t("dana cicilan")})` : ""}`, hint: rupiah(a.balance) }))}
          />
          {wallet && amount > wallet.balance && (
            <p className="mt-1 text-xs text-amber-800">{t("Melebihi saldo {name} ({balance}); saldonya akan minus. Isi dulu lewat transfer bila perlu.", { name: wallet.name, balance: rupiah(wallet.balance) })}</p>
          )}
          <p className="mt-1 text-xs text-slate-600">{t("Dicatat sebagai pengeluaran kategori “Cicilan” dan mengurangi saldo dompet.")}</p>
        </div>
      )}

      {mode === "tautkan" && (
        <div>
          <label htmlFor="pay-txn" className="label">{t("Transaksi pengeluaran yang sudah ada")}</label>
          {linkable.length === 0 ? (
            <p className="text-sm text-slate-600">{t("Tidak ada pengeluaran terbaru yang belum ditautkan.")}</p>
          ) : (
            <Select
              id="pay-txn" name="txn_id" required placeholder={t("Pilih transaksi…")} title={t("Transaksi pengeluaran")}
              options={linkable.map((x) => ({ value: x.id, label: `${x.label} · ${rupiah(x.amount)}`, hint: fmtDate(x.occurred_at, lang) }))}
            />
          )}
          <p className="mt-1 text-xs text-slate-600">{t("Jumlah dan tanggal mengikuti transaksi itu. Tidak membuat pengeluaran baru.")}</p>
        </div>
      )}

      {mode !== "tautkan" && (
        <div>
          <label htmlFor="pay-when" className="label">{t("Waktu bayar (WITA)")}</label>
          <input id="pay-when" name="paid_at" type="datetime-local" defaultValue={when} required className="input" />
        </div>
      )}

      <div>
        <label htmlFor="pay-note" className="label">{t("Catatan (opsional)")}</label>
        <input id="pay-note" name="note" maxLength={300} className="input" />
      </div>

      <SubmitButton className="btn-primary btn-sm" pendingText="Mencatat…">{t("Catat pembayaran")}</SubmitButton>
    </ActionForm>
  );
}
