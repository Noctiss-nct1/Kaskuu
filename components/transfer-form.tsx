"use client";

import { useState } from "react";
import { saveTransfer, type ActionState } from "@/lib/actions";
import { rupiah, toLocalInput } from "@/lib/format";
import type { AccountWithBalance } from "@/lib/types";
import { ActionForm, SubmitButton } from "./action-form";
import { useT } from "./lang-provider";
import { Select } from "./select";
import { TimeField } from "./time-field";

const MAX_DIGITS = 13;

/** Pindahkan uang antar dompet (mis. mengisi dana cicilan). Bukan pemasukan atau pengeluaran. */
export function TransferForm({ accounts }: { accounts: AccountWithBalance[] }) {
  const t = useT();
  const live = accounts.filter((a) => !a.archived);
  const fund = live.find((a) => a.is_fund);
  const first = live.find((a) => !a.is_fund) ?? live[0];
  const [from, setFrom] = useState(first?.id ?? "");
  const [to, setTo] = useState(fund && fund.id !== first?.id ? fund.id : (live.find((a) => a.id !== first?.id)?.id ?? ""));
  const [digits, setDigits] = useState("");
  const [when, setWhen] = useState(() => toLocalInput(new Date()));
  const [customTime, setCustomTime] = useState(false);
  const src = live.find((a) => a.id === from);
  // Tujuan tidak boleh sama dengan asal; bila terlanjur sama setelah asal diganti, pilih dompet lain.
  const toId = to !== from && live.some((a) => a.id === to) ? to : (live.find((a) => a.id !== from)?.id ?? "");
  const submit = async (prev: ActionState, fd: FormData) => {
    const r = await saveTransfer(prev, fd);
    if (r.ok) setDigits("");
    return r;
  };

  if (live.length < 2) {
    return <p className="text-sm text-slate-600">{t("Tambahkan minimal dua dompet untuk memindahkan uang di antaranya.")}</p>;
  }

  return (
    <ActionForm action={submit} className="space-y-3">
      <input type="hidden" name="amount" value={digits} />
      <div>
        <label htmlFor="tf-from" className="label">{t("Dari dompet")}</label>
        <Select
          id="tf-from" name="from_id" value={from} onChange={setFrom} title={t("Dari dompet")}
          options={live.map((a) => ({ value: a.id, label: a.name, hint: rupiah(a.balance) }))}
        />
      </div>
      <div>
        <label htmlFor="tf-to" className="label">{t("Ke dompet")}</label>
        <Select
          id="tf-to" name="to_id" value={toId} onChange={setTo} title={t("Ke dompet")}
          options={live.filter((a) => a.id !== from).map((a) => ({ value: a.id, label: `${a.name}${a.is_fund ? ` (${t("dana cicilan")})` : ""}` }))}
        />
      </div>
      <div>
        <label htmlFor="tf-amount" className="label">{t("Jumlah (Rp)")}</label>
        <input
          id="tf-amount" inputMode="numeric" autoComplete="off" placeholder="0" className="input" required
          value={digits ? Number(digits).toLocaleString("id-ID") : ""}
          onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, MAX_DIGITS))}
        />
        {src && digits && Number(digits) > src.balance && (
          <p className="mt-1 text-xs text-amber-800">{t("Melebihi saldo {name} saat ini ({balance}); saldonya akan minus.", { name: src.name, balance: rupiah(src.balance) })}</p>
        )}
      </div>
      <TimeField
        id="tf-when" value={when} onChange={setWhen} custom={customTime}
        onCustomChange={(c) => {
          if (!c) setWhen(toLocalInput(new Date()));
          setCustomTime(c);
        }}
      />
      <div>
        <label htmlFor="tf-note" className="label">{t("Catatan (opsional)")}</label>
        <input id="tf-note" name="note" maxLength={300} className="input" placeholder={t("mis. isi dana cicilan Desember")} />
      </div>
      <SubmitButton className="btn-primary btn-sm" pendingText="Memindahkan…">{t("Pindahkan uang")}</SubmitButton>
      <p className="text-xs text-slate-600">
        {t("Transfer hanya memindahkan saldo. Tidak dihitung sebagai pemasukan atau pengeluaran.")}
      </p>
    </ActionForm>
  );
}
