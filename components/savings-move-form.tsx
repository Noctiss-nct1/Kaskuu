"use client";

import { useState } from "react";
import { saveSavingsMove, type ActionState } from "@/lib/actions";
import { rupiah, toLocalInput } from "@/lib/format";
import type { AccountWithBalance } from "@/lib/types";
import { ActionForm, SubmitButton } from "./action-form";
import { useT } from "./lang-provider";
import { Select } from "./select";

/** Setor ke target (uang keluar dari dompet) atau tarik (uang kembali ke dompet). */
export function SavingsMoveForm({ goalId, accounts, suggested, inWallets }: {
  goalId: string;
  accounts: AccountWithBalance[];
  /** Setoran yang disarankan (per hari/minggu/bulan terkecil) sebagai isian awal; 0 = kosong. */
  suggested: number;
  /** Total yang sudah disetor lewat dompet (batas penarikan). */
  inWallets: number;
}) {
  const t = useT();
  const live = accounts.filter((a) => !a.archived);
  const [mode, setMode] = useState<"setor" | "tarik">("setor");
  const [digits, setDigits] = useState(suggested > 0 ? String(suggested) : "");
  const [account, setAccount] = useState(live.find((a) => !a.is_fund)?.id ?? live[0]?.id ?? "");
  const [when] = useState(() => toLocalInput(new Date()));
  const wallet = live.find((a) => a.id === account);
  const amount = digits ? Number(digits) : 0;

  const submit = async (prev: ActionState, fd: FormData) => {
    const r = await saveSavingsMove(prev, fd);
    if (r.ok) setDigits("");
    return r;
  };

  if (live.length === 0) return <p className="text-sm text-slate-600">{t("Buat dompet dulu untuk mulai menabung.")}</p>;

  return (
    <ActionForm action={submit} className="space-y-3">
      <input type="hidden" name="goal_id" value={goalId} />
      <input type="hidden" name="mode" value={mode} />
      <div role="radiogroup" aria-label={t("Jenis")} className="grid grid-cols-2 gap-1.5">
        {([["setor", t("Setor")], ["tarik", t("Tarik")]] as const).map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`chip justify-center ${mode === m ? "chip-active" : ""}`}>
            {label}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="sm-amount" className="label">{t("Jumlah (Rp)")}</label>
        <input type="hidden" name="amount" value={digits} />
        <input
          id="sm-amount" inputMode="numeric" autoComplete="off" required className="input" placeholder="0"
          value={digits ? Number(digits).toLocaleString("id-ID") : ""}
          onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13))}
        />
        {mode === "tarik" && <p className="mt-1 text-xs text-slate-600">{t("Bisa ditarik sampai {amount} (total setoran lewat dompet).", { amount: rupiah(inWallets) })}</p>}
      </div>
      <div>
        <label htmlFor="sm-acc" className="label">{mode === "setor" ? t("Dari dompet") : t("Ke dompet")}</label>
        <Select
          id="sm-acc" name="account_id" value={account} onChange={setAccount} title={mode === "setor" ? t("Dari dompet") : t("Ke dompet")}
          options={live.map((a) => ({ value: a.id, label: a.name, hint: rupiah(a.balance) }))}
        />
        {mode === "setor" && wallet && amount > wallet.balance && (
          <p className="mt-1 text-xs text-amber-800">{t("Melebihi saldo {name} ({balance}); saldonya akan minus.", { name: wallet.name, balance: rupiah(wallet.balance) })}</p>
        )}
        <p className="mt-1 text-xs text-slate-600">
          {mode === "setor" ? t("Saldo dompet berkurang. Tidak dihitung sebagai pengeluaran di laporan.") : t("Saldo dompet bertambah. Tidak dihitung sebagai pemasukan di laporan.")}
        </p>
      </div>
      <div>
        <label htmlFor="sm-when" className="label">{t("Waktu (WITA)")}</label>
        <input id="sm-when" name="occurred_at" type="datetime-local" defaultValue={when} required className="input" />
      </div>
      <div>
        <label htmlFor="sm-note" className="label">{t("Catatan (opsional)")}</label>
        <input id="sm-note" name="note" maxLength={300} className="input" />
      </div>
      <SubmitButton className="btn-primary btn-sm" pendingText="Mencatat…">{mode === "setor" ? t("Catat setoran") : t("Catat penarikan")}</SubmitButton>
    </ActionForm>
  );
}
