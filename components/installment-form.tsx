"use client";

import { useRef, useState } from "react";
import { saveInstallment } from "@/lib/actions";
import { dayKey } from "@/lib/format";
import type { AccountWithBalance, CustomProvider, Installment } from "@/lib/types";
import { ActionForm, SubmitButton } from "./action-form";
import { useT } from "./lang-provider";
import { MoneyInput } from "./money-input";
import { ProviderPicker } from "./provider-picker";
import { Select } from "./select";

/** Formulir tambah/ubah cicilan. Bulanan: nominal tetap + tanggal jatuh tempo + tenor. Fleksibel: total sisa utang, bayar kapan saja. */
export function InstallmentForm({
  i, custom, recentKeys, accounts,
}: {
  i?: Installment;
  custom: CustomProvider[];
  recentKeys: string[];
  accounts: AccountWithBalance[];
}) {
  const t = useT();
  const k = i?.id ?? "new";
  const live = accounts.filter((a) => !a.archived);
  const [type, setType] = useState<"bulanan" | "fleksibel">(i?.type ?? "bulanan");
  const [name, setName] = useState(i?.name ?? "");
  const autoName = useRef(i ? "" : "\0");
  const [today] = useState(() => dayKey(new Date()));

  const initialProvider = i ? (i.provider_key ? `b:${i.provider_key}` : i.provider_id ? `c:${i.provider_id}` : "") : "";
  // Nama terisi otomatis dari penyedia selama belum diubah pengguna.
  const suggest = (n: string) => {
    if (!name || name === autoName.current || autoName.current === "\0") {
      autoName.current = n;
      setName(n);
    }
  };
  const defaultAccount = i?.account_id ?? live.find((a) => a.is_fund)?.id ?? "";

  return (
    <ActionForm action={saveInstallment} className="space-y-3">
      {i && <input type="hidden" name="id" value={i.id} />}
      <input type="hidden" name="type" value={type} />

      <div>
        <span className="label">{t("Penyedia")}</span>
        <ProviderPicker custom={custom} recentKeys={recentKeys} initial={initialProvider} onPick={suggest} />
      </div>

      <div>
        <label className="label" htmlFor={`in-${k}`}>{t("Nama cicilan")}</label>
        <input
          id={`in-${k}`} name="name" required maxLength={60} value={name} onChange={(e) => { setName(e.target.value); autoName.current = ""; }}
          placeholder={t("mis. ShopeePay - Kulkas")} className="input"
        />
        <p className="mt-1 text-xs text-slate-600">{t("Terisi dari penyedia, boleh diubah supaya mudah dikenali.")}</p>
      </div>

      <fieldset>
        <legend className="label">{t("Jenis cicilan")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["bulanan", t("Bulanan"), t("Nominal tetap tiap bulan")], ["fleksibel", t("Fleksibel"), t("Bayar kapan saja")]] as const).map(([v, title, d]) => (
            <label key={v} className="block">
              <input type="radio" name={`type-${k}`} checked={type === v} onChange={() => setType(v)} className="peer sr-only" />
              <span className="flex min-h-14 cursor-pointer flex-col justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:ring-2 peer-checked:ring-blue-600/30 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600">
                {title}
                <span className="text-xs font-normal text-slate-600">{d}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {type === "bulanan" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <MoneyInput id={`ma-${k}`} name="monthly_amount" label={t("Nominal per bulan (Rp)")} defaultValue={i?.monthly_amount} required />
          </div>
          <div>
            <label className="label" htmlFor={`dd-${k}`}>{t("Tanggal jatuh tempo (1–31)")}</label>
            <input id={`dd-${k}`} name="due_day" type="number" min={1} max={31} required defaultValue={i?.due_day ?? ""} className="input" placeholder="25" />
            <p className="mt-1 text-xs text-slate-600">{t("Bila bulannya lebih pendek, dipakai hari terakhir bulan itu.")}</p>
          </div>
          <div>
            <label className="label" htmlFor={`tn-${k}`}>{t("Tenor (bulan)")}</label>
            <input id={`tn-${k}`} name="tenor" type="number" min={1} max={360} required defaultValue={i?.tenor ?? ""} className="input" placeholder="12" />
          </div>
          <div>
            <label className="label" htmlFor={`sd-${k}`}>{t("Tanggal mulai")}</label>
            <input id={`sd-${k}`} name="start_date" type="date" required defaultValue={i?.start_date ?? today} className="input" />
          </div>
          <MoneyInput id={`lf-${k}`} name="late_fee" label={t("Denda keterlambatan (opsional)")} defaultValue={i?.late_fee || null} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <MoneyInput id={`td-${k}`} name="total_debt" label={t("Sisa utang (Rp)")} defaultValue={i?.total_debt} required />
          </div>
          <div>
            <label className="label" htmlFor={`bo-${k}`}>{t("Mulai pinjam (opsional)")}</label>
            <input id={`bo-${k}`} name="borrowed_on" type="date" defaultValue={i?.borrowed_on ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor={`do-${k}`}>{t("Jatuh tempo / target lunas (opsional)")}</label>
            <input id={`do-${k}`} name="due_on" type="date" defaultValue={i?.due_on ?? ""} className="input" />
          </div>
          <p className="text-xs text-slate-600 sm:col-span-2">
            {t("Tanpa jatuh tempo, kewajibanmu dianggap sebesar sisa utang. Dengan jatuh tempo, statusnya berubah menjadi Terlambat bila lewat tanggal itu dan belum lunas.")}
          </p>
        </div>
      )}

      <div>
        <label className="label" htmlFor={`ac-${k}`}>{t("Dompet pembayar")}</label>
        <Select
          id={`ac-${k}`} name="account_id" defaultValue={defaultAccount} title={t("Dompet pembayar")}
          options={[{ value: "", label: t("Pilih saat membayar") }, ...live.map((a) => ({ value: a.id, label: `${a.name}${a.is_fund ? ` (${t("dana cicilan")})` : ""}` }))]}
        />
      </div>

      <div>
        <label className="label" htmlFor={`nt-${k}`}>{t("Catatan (opsional)")}</label>
        <input id={`nt-${k}`} name="note" maxLength={300} defaultValue={i?.note ?? ""} className="input" placeholder={t("mis. kulkas 2 pintu, no. kontrak …")} />
      </div>

      <SubmitButton className="btn-primary btn-sm">{i ? t("Simpan perubahan") : t("Simpan cicilan")}</SubmitButton>
    </ActionForm>
  );
}
