"use client";

import { useState } from "react";
import { saveSavingsGoal, type ActionState } from "@/lib/actions";
import type { SavingsGoal } from "@/lib/savings";
import { ActionForm, SubmitButton } from "./action-form";
import { useT } from "./lang-provider";
import { MoneyInput } from "./money-input";

/** Formulir target tabungan: buat baru, atau ubah bila `goal` diberikan. `minDate` = besok (tanggal target paling awal). */
export function SavingsGoalForm({ goal, minDate }: { goal?: SavingsGoal; minDate: string }) {
  const t = useT();
  const [round, setRound] = useState(0);
  const submit = async (prev: ActionState, fd: FormData) => {
    const r = await saveSavingsGoal(prev, fd);
    if (r.ok && !goal) setRound((n) => n + 1); // kosongkan formulir setelah membuat target baru
    return r;
  };
  return (
    <ActionForm action={submit} className="space-y-3">
      <div key={round} className="space-y-3">
        {goal && <input type="hidden" name="id" value={goal.id} />}
        <div>
          <label htmlFor={`sg-name-${goal?.id ?? "new"}`} className="label">{t("Nama target")}</label>
          <input
            id={`sg-name-${goal?.id ?? "new"}`} name="name" required maxLength={60} defaultValue={goal?.name} className="input"
            placeholder={t("mis. Laptop, Liburan, Dana darurat")}
          />
        </div>
        <MoneyInput id={`sg-target-${goal?.id ?? "new"}`} name="target_amount" label={t("Jumlah target (Rp)")} required defaultValue={goal?.target_amount} />
        <div>
          <label htmlFor={`sg-date-${goal?.id ?? "new"}`} className="label">{t("Tanggal target tercapai")}</label>
          <input
            id={`sg-date-${goal?.id ?? "new"}`} name="target_date" type="date" required defaultValue={goal?.target_date}
            min={goal ? undefined : minDate} className="input"
          />
        </div>
        <MoneyInput id={`sg-start-${goal?.id ?? "new"}`} name="start_amount" label={t("Sudah terkumpul sebelumnya (opsional)")} defaultValue={goal?.start_amount || null} />
        <div>
          <label htmlFor={`sg-note-${goal?.id ?? "new"}`} className="label">{t("Catatan (opsional)")}</label>
          <input id={`sg-note-${goal?.id ?? "new"}`} name="note" maxLength={300} defaultValue={goal?.note ?? ""} className="input" />
        </div>
      </div>
      <SubmitButton className="btn-primary btn-sm" pendingText="Menyimpan…">{goal ? t("Simpan perubahan") : t("Buat target")}</SubmitButton>
    </ActionForm>
  );
}
