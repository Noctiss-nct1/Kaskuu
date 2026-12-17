"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { useT } from "./lang-provider";
import { Select, type SelectOption } from "./select";

interface Props {
  q: string;
  tipe: string;
  akun: string;
  kat: string;
  dari: string;
  sampai: string;
  accountOptions: SelectOption[];
  categoryOptions: SelectOption[];
}

/**
 * Kolom cari dengan tombol Filter di sampingnya. Panel filter (akun, kategori, tanggal) selalu ada di formulir
 * (hanya disembunyikan saat tertutup), jadi nilai filter yang aktif tetap ikut terkirim saat mencari lewat Enter.
 */
export function TxnFilter({ q, tipe, akun, kat, dari, sampai, accountOptions, categoryOptions }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const active = [akun, kat, dari, sampai].filter(Boolean).length;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      const el = e.target as Element;
      // Daftar pilihan dropdown buatan sendiri dirender di luar formulir (portal); klik di sana bukan "klik di luar".
      if (box.current?.contains(el) || el.closest?.("[data-select-sheet],[data-select-pop]")) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <form ref={box} action="/transaksi" className="relative z-20">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input
            name="q" defaultValue={q} type="search" placeholder={t("Cari transaksi")}
            aria-label={t("Cari transaksi")} className="input pl-10"
          />
        </div>
        <button
          type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="panel-filter"
          className={`btn-ghost relative shrink-0 gap-1.5 !px-3 ${active ? "!border-blue-600 !text-blue-800" : ""}`}
        >
          <Icon name="filter" className="size-4" />
          <span className="text-sm font-semibold">{t("Filter")}</span>
          {active > 0 && (
            <span className="grid min-w-5 place-items-center rounded-full bg-blue-800 px-1 text-[11px] font-bold leading-5 text-white" aria-label={t("{n} filter aktif", { n: active })}>
              {active}
            </span>
          )}
        </button>
      </div>

      <div
        id="panel-filter" hidden={!open} role="group" aria-label={t("Filter transaksi")}
        className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:inset-x-auto sm:right-0 sm:w-[28rem]"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="akun" className="label">{t("Akun")}</label>
            <Select id="akun" name="akun" defaultValue={akun} title={t("Akun")} options={accountOptions} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="kategori" className="label">{t("Kategori")}</label>
            <Select id="kategori" name="kategori" defaultValue={kat} title={t("Kategori")} options={categoryOptions} />
          </div>
          <div>
            <label htmlFor="dari" className="label">{t("Dari tanggal")}</label>
            <input id="dari" name="dari" type="date" defaultValue={dari} className="input" />
          </div>
          <div>
            <label htmlFor="sampai" className="label">{t("Sampai tanggal")}</label>
            <input id="sampai" name="sampai" type="date" defaultValue={sampai} className="input" />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {active > 0 ? (
            <Link href={tipe ? `/transaksi?tipe=${tipe}` : "/transaksi"} className="text-sm font-semibold text-blue-700 hover:underline">{t("Hapus filter")}</Link>
          ) : <span />}
          <button className="btn-primary btn-sm">{t("Terapkan")}</button>
        </div>
      </div>
      {tipe && <input type="hidden" name="tipe" value={tipe} />}
    </form>
  );
}
