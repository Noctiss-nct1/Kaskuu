"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { approveTransaction, ignoreTransaction } from "@/lib/actions";
import { fmtDateTime } from "@/lib/format";
import { categoryName } from "@/lib/i18n";
import type { Account, Category, Transaction } from "@/lib/types";
import { Icon } from "./icons";
import { useLang, useT } from "./lang-provider";
import { Select } from "./select";
import { Amount } from "./txn-ui";

export type ReviewItem = Pick<
  Transaction,
  "id" | "type" | "amount" | "merchant" | "note" | "occurred_at" | "account_id" | "category_id" | "confidence" | "source" | "source_last4" | "bank_key"
> & { sender: string | null; rawText: string | null };

const SWIPE = 96;

/** Kartu tinjauan (A2): Setujui / Ubah / Abaikan, plus geser di ponsel (kanan = setujui, kiri = abaikan). */
export function ReviewCard({
  item,
  accounts,
  categories,
}: {
  item: ReviewItem;
  accounts: Pick<Account, "id" | "name" | "archived">[];
  categories: Pick<Category, "id" | "name" | "icon" | "type">[];
}) {
  const t = useT();
  const lang = useLang();
  const live = accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(item.account_id ?? "");
  const [categoryId, setCategoryId] = useState(item.category_id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const [dx, setDx] = useState(0);
  const startX = useRef<number | null>(null);
  const startY = useRef(0);
  const horizontal = useRef(false);

  const cats = categories.filter((c) => c.type === item.type);

  const run = (kind: "approve" | "ignore") =>
    start(async () => {
      setError(null);
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("account_id", accountId);
      fd.set("category_id", categoryId);
      const r = kind === "approve" ? await approveTransaction(fd) : await ignoreTransaction(fd);
      if (r.error) setError(t(r.error));
      else setLeaving(true);
    });

  const approve = () => {
    if (!accountId) {
      setError(t("Pilih akun dulu sebelum menyetujui."));
      return;
    }
    run("approve");
  };

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    horizontal.current = false;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (startX.current == null) return;
    const mx = e.touches[0].clientX - startX.current;
    const my = e.touches[0].clientY - startY.current;
    if (!horizontal.current && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) horizontal.current = true;
    if (horizontal.current) setDx(Math.max(-160, Math.min(160, mx)));
  };
  const onTouchEnd = () => {
    const d = dx;
    startX.current = null;
    horizontal.current = false;
    setDx(0);
    if (d > SWIPE) approve();
    else if (d < -SWIPE) run("ignore");
  };

  const reasons: string[] = [];
  if (item.type === "masuk") reasons.push(t("Uang masuk selalu ditinjau"));
  if (!item.account_id) reasons.push(t("Akun belum dikenali"));
  if (item.confidence != null && item.confidence < 0.9) reasons.push(t("Keyakinan {pct}%", { pct: Math.round(item.confidence * 100) }));

  return (
    <li className="relative overflow-hidden rounded-xl">
      {/* Latar petunjuk geser */}
      <div className="absolute inset-0 flex items-center justify-between px-5 text-sm font-bold" aria-hidden="true">
        <span className="flex items-center gap-1 text-blue-800"><Icon name="check" /> {t("Setujui")}</span>
        <span className="flex items-center gap-1 text-slate-600">{t("Abaikan")} <Icon name="x" /></span>
      </div>
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ transform: `translateX(${dx}px)`, transition: dx === 0 ? "transform .2s" : "none", touchAction: "pan-y" }}
        className={`card relative border-amber-600/30 ${leaving ? "anim-leave" : ""} ${pending ? "opacity-60" : ""} ${dx > SWIPE ? "bg-blue-50" : dx < -SWIPE ? "bg-slate-100" : ""}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{item.merchant || item.note || t("Tanpa nama")}</p>
            <p className="text-xs text-slate-600">
              {fmtDateTime(item.occurred_at, lang)} · {item.sender ?? (item.source === "teks" ? t("Teks dibagikan") : t("Notifikasi"))}
            </p>
          </div>
          <Amount type={item.type} value={Number(item.amount)} className="text-base" />
        </div>

        {reasons.length > 0 && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-600/40 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
            <Icon name="alert" className="size-3" /> {reasons.join(" · ")}
          </p>
        )}

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`acc-${item.id}`}>{t("Akun")}</label>
            <Select
              id={`acc-${item.id}`} value={accountId} onChange={setAccountId} placeholder={t("Pilih akun…")} title={t("Akun")}
              className={!accountId ? "border-amber-600" : ""}
              options={[{ value: "", label: t("Pilih akun…") }, ...live.map((a) => ({ value: a.id, label: a.name }))]}
            />
            {!item.account_id && item.source_last4 && (
              <p className="mt-1 text-[11px] text-slate-600">{t("Kaskuu akan mengingat rekening ••{last4} untuk akun ini.", { last4: item.source_last4 })}</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor={`cat-${item.id}`}>{t("Kategori")}</label>
            <Select
              id={`cat-${item.id}`} value={categoryId} onChange={setCategoryId} title={t("Kategori")}
              options={[{ value: "", label: t("Belum dikategorikan") }, ...cats.map((c) => ({ value: c.id, label: `${c.icon} ${categoryName(t, c.name)}` }))]}
            />
          </div>
        </div>

        {item.rawText && (
          <details className="mt-3">
            <summary className="cursor-pointer select-none text-xs font-medium text-blue-800">{t("Lihat teks asli")}</summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-xs text-slate-800">{item.rawText}</pre>
          </details>
        )}

        {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" onClick={approve} disabled={pending} className="btn-primary">{t("Setujui")}</button>
          <Link href={`/transaksi/${item.id}`} className="btn-soft">{t("Ubah")}</Link>
          <button type="button" onClick={() => run("ignore")} disabled={pending} className="btn-ghost">{t("Abaikan")}</button>
        </div>
      </div>
    </li>
  );
}
