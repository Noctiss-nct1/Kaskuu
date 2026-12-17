"use client";

import { useState } from "react";
import { payInstallment, type ActionState } from "@/lib/actions";
import { fmtDate, rupiah, toLocalInput } from "@/lib/format";
import type { AccountWithBalance } from "@/lib/types";
import { ActionForm, SubmitButton } from "./action-form";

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

  const MODES: [Mode, string][] = [["dana", "Dari dompet"], ["tautkan", "Tautkan transaksi"], ["catat", "Catat saja"]];

  return (
    <ActionForm action={submit} className="space-y-3">
      <input type="hidden" name="installment_id" value={installmentId} />
      <input type="hidden" name="mode" value={mode} />

      <div role="radiogroup" aria-label="Cara pembayaran" className="grid grid-cols-3 gap-1.5">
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
          <label htmlFor="pay-amount" className="label">Jumlah dibayar (Rp)</label>
          <input type="hidden" name="amount" value={digits} />
          <input
            id="pay-amount" inputMode="numeric" autoComplete="off" required className="input" placeholder="0"
            value={digits ? Number(digits).toLocaleString("id-ID") : ""}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13))}
          />
          <p className="mt-1 text-xs text-slate-600">Boleh sebagian. Sisa cicilan saat ini {rupiah(remaining)}.</p>
        </div>
      )}

      {mode === "dana" && (
        <div>
          <label htmlFor="pay-acc" className="label">Bayar dari dompet</label>
          <select id="pay-acc" name="account_id" value={account} onChange={(e) => setAccount(e.target.value)} className="input">
            {live.map((a) => <option key={a.id} value={a.id}>{a.name}{a.is_fund ? " (dana cicilan)" : ""} · {rupiah(a.balance)}</option>)}
          </select>
          {wallet && amount > wallet.balance && (
            <p className="mt-1 text-xs text-amber-800">Melebihi saldo {wallet.name} ({rupiah(wallet.balance)}); saldonya akan minus. Isi dulu lewat transfer bila perlu.</p>
          )}
          <p className="mt-1 text-xs text-slate-600">Dicatat sebagai pengeluaran kategori “Cicilan” dan mengurangi saldo dompet.</p>
        </div>
      )}

      {mode === "tautkan" && (
        <div>
          <label htmlFor="pay-txn" className="label">Transaksi pengeluaran yang sudah ada</label>
          {linkable.length === 0 ? (
            <p className="text-sm text-slate-600">Tidak ada pengeluaran terbaru yang belum ditautkan.</p>
          ) : (
            <select id="pay-txn" name="txn_id" required className="input" defaultValue="">
              <option value="" disabled>Pilih transaksi…</option>
              {linkable.map((t) => <option key={t.id} value={t.id}>{fmtDate(t.occurred_at)} · {t.label} · {rupiah(t.amount)}</option>)}
            </select>
          )}
          <p className="mt-1 text-xs text-slate-600">Jumlah dan tanggal mengikuti transaksi itu. Tidak membuat pengeluaran baru.</p>
        </div>
      )}

      {mode !== "tautkan" && (
        <div>
          <label htmlFor="pay-when" className="label">Waktu bayar (WITA)</label>
          <input id="pay-when" name="paid_at" type="datetime-local" defaultValue={when} required className="input" />
        </div>
      )}

      <div>
        <label htmlFor="pay-note" className="label">Catatan (opsional)</label>
        <input id="pay-note" name="note" maxLength={300} className="input" />
      </div>

      <SubmitButton className="btn-primary btn-sm" pendingText="Mencatat…">Catat pembayaran</SubmitButton>
    </ActionForm>
  );
}
