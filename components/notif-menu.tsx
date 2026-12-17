"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Notif, NotifLevel } from "@/lib/notifications";
import { Icon } from "./icons";
import { useT } from "./lang-provider";

const DOT: Record<NotifLevel, string> = {
  danger: "bg-red-600",
  warn: "bg-amber-600",
  info: "bg-blue-600",
};
/** Jumlah baris di panel lonceng; sisanya ada di halaman Notifikasi. */
const PREVIEW = 5;

/** Tombol lonceng dengan daftar notifikasi. Ditutup dengan klik di luar atau tombol Esc. */
export function NotifMenu({ items, loading = false }: { items: Notif[]; loading?: boolean }) {
  const t = useT();
  const LEVEL_WORD: Record<NotifLevel, string> = { danger: t("Penting"), warn: t("Perhatian"), info: t("Info") };
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const urgent = items.some((i) => i.level === "danger");

  return (
    <div ref={box} className="relative">
      <button
        type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
        aria-label={loading ? t("Notifikasi") : items.length ? t("Notifikasi, {n} baru", { n: items.length }) : t("Notifikasi, tidak ada yang baru")}
        className="relative grid size-11 place-items-center rounded-full border border-slate-200 bg-white text-blue-800 shadow-sm transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <Icon name="bell" className="size-5" />
        {items.length > 0 && (
          <span className={`absolute -right-1 -top-1 min-w-5 rounded-full px-1 text-center text-[11px] font-bold leading-5 text-white ${urgent ? "bg-red-600" : "bg-amber-600"}`} aria-hidden="true">
            {items.length > 9 ? "9+" : items.length}
          </span>
        )}
      </button>

      {open && (
        <div role="region" aria-label={t("Notifikasi")} className="fixed inset-x-3 top-[4.75rem] z-30 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[22rem]">
          <p className="px-2 pb-1 pt-1.5 text-sm font-semibold">{t("Notifikasi")}</p>
          {items.length === 0 ? (
            <p className="px-2 py-5 text-center text-sm text-slate-600">{t("Tidak ada yang perlu diperhatikan sekarang.")}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.slice(0, PREVIEW).map((n) => (
                <li key={n.id}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 rounded-xl px-2 py-2.5 hover:bg-blue-50">
                    <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[n.level]}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900"><span className="sr-only">{LEVEL_WORD[n.level]}: </span>{n.title}</span>
                      <span className="block text-xs text-slate-600">{n.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {items.length > 0 && (
            <div className="mt-1 border-t border-slate-100 pt-1">
              <Link href="/notifikasi" onClick={() => setOpen(false)} className="block rounded-xl px-2 py-2.5 text-center text-sm font-semibold text-blue-700 hover:bg-blue-50">
                {t("Lihat semua")}{items.length > PREVIEW ? ` (${items.length})` : ""}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
