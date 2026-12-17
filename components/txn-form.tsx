"use client";

import { useActionState, useEffect, useState } from "react";
import { saveTransaction, type ActionState } from "@/lib/actions";
import { rupiah, toLocalInput } from "@/lib/format";
import { categoryName } from "@/lib/i18n";
import type { ReceiptResult } from "@/lib/receipt";
import type { Account, Category, TxnType } from "@/lib/types";
import { SubmitButton } from "./action-form";
import { ReceiptScan } from "./receipt-scan";
import { Icon } from "./icons";
import { TimeField } from "./time-field";
import { useT } from "./lang-provider";

export interface TxnFormInitial {
  id?: string;
  type: TxnType;
  amount: number;
  account_id: string | null;
  category_id: string | null;
  occurred_at: string;
  merchant: string | null;
  note: string | null;
}

const LAST_ACCOUNT_KEY = "kaskuu:last-account";
const MAX_DIGITS = 12;

/**
 * Form catat transaksi (F3): tipe → jumlah (keypad besar) → kategori → akun → simpan.
 * Bisa dipakai di bottom sheet (tambah cepat) dan halaman ubah.
 */
export function TxnForm({
  accounts,
  categories,
  initial,
  scanEnabled = false,
  onDone,
}: {
  accounts: Pick<Account, "id" | "name" | "archived">[];
  categories: Pick<Category, "id" | "name" | "icon" | "type">[];
  initial?: TxnFormInitial;
  scanEnabled?: boolean;
  onDone?: () => void;
}) {
  const t = useT();
  const live = accounts.filter((a) => !a.archived || a.id === initial?.account_id);
  const [type, setType] = useState<TxnType>(initial?.type ?? "keluar");
  const [digits, setDigits] = useState(initial ? String(initial.amount) : "");
  const [accountId, setAccountId] = useState(initial?.account_id ?? live[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? "");
  const [when, setWhen] = useState(() => toLocalInput(initial?.occurred_at ?? new Date()));
  // Transaksi baru memakai waktu otomatis saat disimpan; mengubah transaksi lama menampilkan waktunya.
  const [customTime, setCustomTime] = useState(!!initial?.id);
  const [merchant, setMerchant] = useState(initial?.merchant ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [detailsOpen, setDetailsOpen] = useState(!!initial?.id);
  const [scanned, setScanned] = useState(false);
  const [state, formAction] = useActionState(saveTransaction, {} as ActionState);

  // Ingat akun terakhir yang dipakai supaya mencatat cukup 3 ketukan.
  useEffect(() => {
    if (initial?.account_id) return;
    const last = localStorage.getItem(LAST_ACCOUNT_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan localStorage setelah hidrasi
    if (last && live.some((a) => a.id === last)) setAccountId(last);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state.ok) {
      if (accountId) localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
      onDone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const press = (k: string) =>
    setDigits((d) => {
      if (k === "del") return d.slice(0, -1);
      const next = (d + k).replace(/^0+/, "");
      return next.length > MAX_DIGITS ? d : next;
    });

  // Papan ketik fisik: angka & Backspace saat fokus tidak sedang di kolom isian.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cats = categories.filter((c) => c.type === type);

  // Hasil pindai struk mengisi form; pengguna tetap memeriksa dan menekan Simpan sendiri.
  const applyReceipt = (r: ReceiptResult) => {
    setType(r.kind);
    if (r.amount) setDigits(String(r.amount).slice(0, MAX_DIGITS));
    if (r.merchant) setMerchant(r.merchant);
    if (r.note) setNote(r.note);
    if (r.date) {
      setWhen(`${r.date}T${r.time || "12:00"}`);
      setCustomTime(true);
    }
    const cat = r.category ? categories.find((c) => c.type === r.kind && c.name === r.category) : undefined;
    setCategoryId(cat?.id ?? "");
    setDetailsOpen(true);
    setScanned(true);
  };
  const amount = digits ? Number(digits) : 0;

  return (
    <form action={formAction} className="space-y-4">
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="amount" value={digits} />
      <input type="hidden" name="account_id" value={accountId} />
      <input type="hidden" name="category_id" value={categoryId} />

      {!initial?.id && scanEnabled && (
        <>
          <ReceiptScan categories={categories.map((c) => ({ name: c.name, type: c.type }))} onResult={applyReceipt} />
          {scanned && (
            <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-800">
              {t("Terisi dari struk. Periksa dulu jumlah, kategori, dan dompetnya sebelum menyimpan.")}
            </p>
          )}
        </>
      )}

      <div role="radiogroup" aria-label={t("Jenis transaksi")} className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["keluar", "masuk"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={type === k}
            onClick={() => {
              setType(k);
              setCategoryId("");
            }}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition ${
              type === k ? "bg-white text-blue-800 shadow-sm" : "text-slate-600"
            }`}
          >
            <Icon name={k === "masuk" ? "down" : "up"} className="size-4" />
            {k === "masuk" ? t("Pemasukan") : t("Pengeluaran")}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-blue-50 px-4 py-3 text-center" aria-live="polite">
        <p className="text-xs font-medium text-slate-600">{t("Jumlah")}</p>
        <p className={`text-3xl font-bold tabular-nums ${amount ? "text-slate-900" : "text-slate-400"}`}>
          {rupiah(amount)}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("Keypad angka")}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === "del" ? t("Hapus angka terakhir") : k}
            className="grid h-14 place-items-center rounded-xl border border-slate-200 bg-white text-xl font-semibold text-slate-900 active:bg-blue-50"
          >
            {k === "del" ? <Icon name="backspace" className="size-6" /> : k}
          </button>
        ))}
      </div>

      <fieldset>
        <legend className="label">{t("Kategori")}</legend>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={categoryId === c.id}
              onClick={() => setCategoryId(categoryId === c.id ? "" : c.id)}
              className={`chip ${categoryId === c.id ? "chip-active" : ""}`}
            >
              <span aria-hidden="true">{c.icon}</span> {categoryName(t, c.name)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">{t("Akun")}</legend>
        {live.length === 0 ? (
          <p className="text-sm text-amber-800">
            {t("Belum ada dompet. Buat dulu di menu Dompet (mis. rekening BCA, e-wallet, atau Tunai).")}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {live.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={accountId === a.id}
                onClick={() => setAccountId(a.id)}
                className={`chip ${accountId === a.id ? "chip-active" : ""}`}
              >
                {a.name}
              </button>
            ))}
          </div>
        )}
      </fieldset>

      <details open={detailsOpen} onToggle={(e) => setDetailsOpen(e.currentTarget.open)} className="rounded-xl border border-slate-200 px-3 py-2">
        <summary className="min-h-9 cursor-pointer select-none py-1 text-sm font-medium text-slate-700">
          {t("Tanggal, merchant, catatan")}
        </summary>
        <div className="space-y-3 pb-2 pt-2">
          <TimeField
            id="occurred_at" value={when} onChange={setWhen} custom={customTime}
            onCustomChange={(c) => {
              if (!c) setWhen(toLocalInput(new Date()));
              setCustomTime(c);
            }}
          />
          <div>
            <label htmlFor="merchant" className="label">{t("Merchant / pihak lain")}</label>
            <input
              id="merchant" name="merchant" maxLength={120} value={merchant}
              onChange={(e) => setMerchant(e.target.value)} className="input" placeholder={t("mis. Indomaret")}
            />
          </div>
          <div>
            <label htmlFor="note" className="label">{t("Catatan")}</label>
            <input
              id="note" name="note" maxLength={300} value={note}
              onChange={(e) => setNote(e.target.value)} className="input"
            />
          </div>
        </div>
      </details>

      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {t(state.error)}
        </p>
      )}

      <SubmitButton className="btn-primary w-full">{initial?.id ? t("Simpan perubahan") : t("Simpan")}</SubmitButton>
    </form>
  );
}
