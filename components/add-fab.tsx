"use client";

import { useEffect, useState } from "react";
import type { Account, Category } from "@/lib/types";
import { Icon } from "./icons";
import { useT } from "./lang-provider";
import { TxnForm } from "./txn-form";

const CLOSE_MS = 200;

/** Tombol melayang biru (Tambah cepat) → bottom sheet berisi form dengan keypad besar. */
export function AddFab({
  accounts,
  categories,
  scanEnabled = false,
}: {
  accounts: Pick<Account, "id" | "name" | "archived">[];
  categories: Pick<Category, "id" | "name" | "icon" | "type">[];
  /** Tombol Pindai struk hanya muncul bila kunci API pembaca struk sudah dipasang di server. */
  scanEnabled?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  const close = () => {
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, CLOSE_MS);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("Tambah transaksi")}
        className="anim-pop fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 transition duration-200 hover:scale-110 hover:bg-blue-800 hover:shadow-xl active:scale-90 md:bottom-6 md:right-6"
      >
        <Icon name="plus" className={`size-7 transition-transform duration-300 ${open ? "rotate-45" : ""}`} />
      </button>

      {open && (
        <div
          className={`fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 md:items-center ${closing ? "sheet-overlay-out" : "sheet-overlay-in"}`}
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("Tambah transaksi")}
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:rounded-3xl ${closing ? "sheet-out" : "sheet-in"}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{t("Catat transaksi")}</h2>
              <button
                type="button"
                onClick={close}
                aria-label={t("Tutup")}
                className="grid size-10 place-items-center rounded-full text-slate-600 transition hover:rotate-90 hover:bg-slate-100"
              >
                <Icon name="x" />
              </button>
            </div>
            <TxnForm accounts={accounts} categories={categories} scanEnabled={scanEnabled} onDone={close} />
          </div>
        </div>
      )}
    </>
  );
}
