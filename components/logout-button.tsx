"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { signOut } from "@/lib/actions";
import { SubmitButton } from "./action-form";
import { Icon } from "./icons";
import { useT } from "./lang-provider";

/** Tombol Keluar dengan pop-up konfirmasi buatan sendiri. `variant="wide"` = tombol lebar untuk halaman Pengaturan. */
export function LogoutButton({ variant = "round" }: { variant?: "round" | "wide" }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancel.current?.focus();
    const trigger = opener.current;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", esc);
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={opener} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t("Keluar")}
        className={
          variant === "round"
            ? "inline-flex size-11 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 md:w-auto md:px-4"
            : "btn-ghost w-full"
        }
      >
        <Icon name="logout" className="size-5" />
        <span className={variant === "round" ? "hidden md:inline" : ""}>{t("Keluar")}</span>
      </button>

      {open && typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-desc" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
              <span className="mb-3 grid size-12 place-items-center rounded-full bg-blue-50 text-blue-800"><Icon name="logout" className="size-6" /></span>
              <h2 id="logout-title" className="text-lg font-bold">{t("Keluar dari Kaskuu?")}</h2>
              <p id="logout-desc" className="mt-1 text-sm text-slate-600">{t("Kamu perlu masuk lagi untuk membuka datamu. Data yang tersimpan tidak hilang.")}</p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button ref={cancel} type="button" onClick={() => setOpen(false)} className="btn-ghost">{t("Batal")}</button>
                <form action={signOut} className="contents">
                  <SubmitButton className="btn-primary" pendingText={t("Keluar…")}>{t("Ya, keluar")}</SubmitButton>
                </form>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
