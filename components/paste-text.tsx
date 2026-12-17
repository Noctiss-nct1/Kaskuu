"use client";

import { useActionState } from "react";
import Link from "next/link";
import { submitSharedText, type ActionState } from "@/lib/actions";
import { SubmitButton } from "./action-form";
import { useT } from "./lang-provider";

const TONE: Record<string, string> = {
  tercatat: "border-blue-200 bg-blue-50 text-blue-900",
  perlu_ditinjau: "border-amber-600/40 bg-amber-50 text-amber-900",
  duplikat: "border-slate-200 bg-slate-50 text-slate-800",
  tidak_terbaca: "border-slate-200 bg-slate-50 text-slate-800",
  diabaikan: "border-slate-200 bg-slate-50 text-slate-800",
};

/** Tempel / bagikan teks notifikasi atau SMS bank → diproses parser yang sama dengan email. */
export function PasteText({ initialText = "" }: { initialText?: string }) {
  const [state, action] = useActionState(submitSharedText, {} as ActionState);
  const t = useT();

  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="text" className="label">{t("Teks notifikasi, SMS, atau isi email bank")}</label>
        <textarea
          id="text" name="text" rows={6} required defaultValue={initialText}
          placeholder={t("Tempel di sini, mis. “Pembayaran QRIS ke Kopi Kenangan Rp 28.000 berhasil…”")}
          className="input min-h-32 py-2"
        />
      </div>
      <SubmitButton className="btn-primary w-full" pendingText="Memproses…">{t("Proses teks")}</SubmitButton>

      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{t(state.error)}</p>}
      {state.ok && state.message && (
        <div role="status" className={`rounded-xl border px-3 py-2 text-sm ${TONE[state.status ?? ""] ?? TONE.diabaikan}`}>
          <p className="font-semibold">{t(state.message)}</p>
          {state.status === "perlu_ditinjau" && (
            <Link href="/tinjau" className="mt-1 inline-block font-semibold underline">{t("Buka antrean tinjauan")}</Link>
          )}
          {state.status === "tidak_terbaca" && (
            <Link href="/tinjau?tab=tidak-terbaca" className="mt-1 inline-block font-semibold underline">{t("Lihat di “Tidak terbaca”")}</Link>
          )}
        </div>
      )}
    </form>
  );
}
