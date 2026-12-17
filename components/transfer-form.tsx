"use client";

import { useState } from "react";
import { saveTransfer, type ActionState } from "@/lib/actions";
import { rupiah, toLocalInput } from "@/lib/format";
import type { AccountWithBalance } from "@/lib/types";
import { ActionForm, SubmitButton } from "./action-form";

const MAX_DIGITS = 13;

/** Pindahkan uang antar dompet (mis. mengisi dana cicilan). Bukan pemasukan atau pengeluaran. */
export function TransferForm({ accounts }: { accounts: AccountWithBalance[] }) {
  const live = accounts.filter((a) => !a.archived);
  const fund = live.find((a) => a.is_fund);
  const first = live.find((a) => !a.is_fund) ?? live[0];
  const [from, setFrom] = useState(first?.id ?? "");
  const [to, setTo] = useState(fund && fund.id !== first?.id ? fund.id : (live.find((a) => a.id !== first?.id)?.id ?? ""));
  const [digits, setDigits] = useState("");
  const [when] = useState(() => toLocalInput(new Date()));
  const src = live.find((a) => a.id === from);
  // Tujuan tidak boleh sama dengan asal; bila terlanjur sama setelah asal diganti, pilih dompet lain.
  const toId = to !== from && live.some((a) => a.id === to) ? to : (live.find((a) => a.id !== from)?.id ?? "");
  const submit = async (prev: ActionState, fd: FormData) => {
    const r = await saveTransfer(prev, fd);
    if (r.ok) setDigits("");
    return r;
  };

  if (live.length < 2) {
    return <p className="text-sm text-slate-600">Tambahkan minimal dua dompet untuk memindahkan uang di antaranya.</p>;
  }

  return (
    <ActionForm action={submit} className="space-y-3">
      <input type="hidden" name="amount" value={digits} />
      <div>
        <label htmlFor="tf-from" className="label">Dari dompet</label>
        <select id="tf-from" name="from_id" value={from} onChange={(e) => setFrom(e.target.value)} className="input">
          {live.map((a) => <option key={a.id} value={a.id}>{a.name} · {rupiah(a.balance)}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="tf-to" className="label">Ke dompet</label>
        <select id="tf-to" name="to_id" value={toId} onChange={(e) => setTo(e.target.value)} className="input">
          {live.filter((a) => a.id !== from).map((a) => <option key={a.id} value={a.id}>{a.name}{a.is_fund ? " (dana cicilan)" : ""}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="tf-amount" className="label">Jumlah (Rp)</label>
        <input
          id="tf-amount" inputMode="numeric" autoComplete="off" placeholder="0" className="input" required
          value={digits ? Number(digits).toLocaleString("id-ID") : ""}
          onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, MAX_DIGITS))}
        />
        {src && digits && Number(digits) > src.balance && (
          <p className="mt-1 text-xs text-amber-800">Melebihi saldo {src.name} saat ini ({rupiah(src.balance)}); saldonya akan minus.</p>
        )}
      </div>
      <div>
        <label htmlFor="tf-when" className="label">Tanggal &amp; waktu (WITA)</label>
        <input id="tf-when" name="occurred_at" type="datetime-local" defaultValue={when} required className="input" />
      </div>
      <div>
        <label htmlFor="tf-note" className="label">Catatan (opsional)</label>
        <input id="tf-note" name="note" maxLength={300} className="input" placeholder="mis. isi dana cicilan Desember" />
      </div>
      <SubmitButton className="btn-primary btn-sm" pendingText="Memindahkan…">Pindahkan uang</SubmitButton>
      <p className="text-xs text-slate-600">
        Transfer hanya memindahkan saldo. Tidak dihitung sebagai pemasukan atau pengeluaran.
      </p>
    </ActionForm>
  );
}
