"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icons";
import { useT } from "./lang-provider";

export interface SelectOption {
  value: string;
  label: string;
  /** Keterangan kecil di bawah nama (mis. saldo). */
  hint?: string;
}

interface Props {
  id?: string;
  name?: string;
  options: SelectOption[];
  /** Nilai terkontrol. Tanpa ini, komponen menyimpan pilihannya sendiri mulai dari `defaultValue`. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Judul lembar pilihan di ponsel. */
  title?: string;
  className?: string;
  /** Beri kolom cari bila pilihan lebih banyak dari ini. */
  searchAbove?: number;
}

type Pos = { left: number; width: number; top?: number; bottom?: number; maxH: number };

/**
 * Pengganti <select> bawaan browser. Mengirim nilainya lewat isian bernama (ikut dikirim bersama formulir),
 * mendukung keyboard (panah, Enter, Esc, ketik huruf), dan tampil sebagai lembar dari bawah di layar sempit.
 */
export function Select({
  id, name, options, value, defaultValue = "", onChange, placeholder, required, disabled, title, className = "", searchAbove = 8,
}: Props) {
  const tr = useT();
  const ph = placeholder ?? tr("Pilih…");
  const auto = useId();
  const uid = id ?? auto;
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = options.find((o) => o.value === current);
  const searchable = options.length > searchAbove;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [options, q]);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    setQ("");
    if (refocus) btn.current?.focus();
  }, []);

  const openMenu = () => {
    const i = options.findIndex((o) => o.value === current);
    setActive(i >= 0 ? i : 0);
    setQ("");
    setOpen(true);
  };

  const choose = (v: string) => {
    setInner(v);
    onChange?.(v);
    close(true);
  };

  // Hitung posisi saat dibuka: lembar bawah di layar sempit, kalau tidak dropdown di bawah (atau di atas bila sempit).
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const place = () => {
      const r = btn.current!.getBoundingClientRect();
      const narrow = window.innerWidth < 640;
      setSheet(narrow);
      if (narrow) return setPos(null);
      const below = window.innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const up = below < 240 && above > below;
      setPos({ left: r.left, width: r.width, top: up ? undefined : r.bottom + 4, bottom: up ? window.innerHeight - r.top + 4 : undefined, maxH: Math.max(160, Math.min(340, up ? above : below)) });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);

  // Saat dibuka: sorot pilihan saat ini dan pindahkan fokus; tutup bila klik di luar atau halaman digulir.
  useEffect(() => {
    if (!open) return;
    (searchable ? search.current : pop.current)?.focus();
    const away = (e: Event) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btn.current?.contains(t) || (t as Element).closest?.("[data-select-sheet]")) return;
      close();
    };
    const scroll = (e: Event) => {
      if (sheet || pop.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("touchstart", away, { passive: true });
    window.addEventListener("scroll", scroll, true);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("touchstart", away);
      window.removeEventListener("scroll", scroll, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${uid}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, uid]);

  // Di layar sempit, cegah halaman di belakang ikut bergulir.
  useEffect(() => {
    if (!open || !sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open, sheet]);

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      if (!disabled) openMenu();
    }
  };

  const onPopKey = (e: React.KeyboardEvent) => {
    const n = shown.length;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") close();
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(n - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(Math.max(0, n - 1)); }
    else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      if (shown[active]) choose(shown[active].value);
    } else if (!searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // ketik huruf untuk melompat ke pilihan yang berawalan huruf itu
      const now = Date.now();
      const t = typed.current;
      t.text = now - t.at > 700 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
      t.at = now;
      const i = shown.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (i >= 0) setActive(i);
    }
  };

  const list = (
    <ul role="listbox" id={`${uid}-list`} aria-label={title ?? ph} className="overflow-auto" style={!sheet && pos ? { maxHeight: pos.maxH - (searchable ? 56 : 0) } : { maxHeight: "50vh" }}>
      {shown.map((o, i) => (
        <li
          key={o.value || `__${i}`} id={`${uid}-opt-${i}`} role="option" aria-selected={o.value === current}
          onMouseEnter={() => setActive(i)} onClick={() => choose(o.value)}
          className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ${i === active ? "bg-blue-50" : ""} ${o.value === current ? "font-semibold text-blue-800" : "text-slate-900"}`}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate">{o.label}</span>
            {o.hint && <span className="block truncate text-xs font-normal text-slate-600">{o.hint}</span>}
          </span>
          {o.value === current && <Icon name="check" className="size-4 shrink-0" />}
        </li>
      ))}
      {shown.length === 0 && <li className="px-3 py-4 text-sm text-slate-600">{tr("Tidak ada yang cocok.")}</li>}
    </ul>
  );

  const body = (
    <div ref={pop} tabIndex={-1} onKeyDown={onPopKey} className="outline-none">
      {searchable && (
        <div className="relative mb-1 p-1">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={search} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} placeholder={tr("Cari…")} aria-label={tr("Cari pilihan")}
            aria-controls={`${uid}-list`} aria-activedescendant={shown.length ? `${uid}-opt-${active}` : undefined}
            className="input min-h-10 pl-9"
          />
        </div>
      )}
      {list}
    </div>
  );

  return (
    <>
      <div className="relative">
        {/* Isian ini yang ikut terkirim dan yang diperiksa browser untuk 'wajib diisi'. */}
        <input
          name={name} value={current} required={required} tabIndex={-1} aria-hidden="true"
          onChange={() => {}} onFocus={() => btn.current?.focus()}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
        <button
          ref={btn} id={uid} type="button" disabled={disabled}
          role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${uid}-list`}
          onClick={() => (open ? close() : openMenu())} onKeyDown={onTriggerKey}
          className={`input flex items-center justify-between gap-2 text-left disabled:opacity-60 ${className}`}
        >
          <span className={`min-w-0 flex-1 truncate ${selected ? "" : "text-slate-500"}`}>{selected?.label ?? ph}</span>
          <Icon name="chevron" className={`size-4 shrink-0 text-slate-500 transition ${open ? "-rotate-90" : "rotate-90"}`} />
        </button>
      </div>

      {open && typeof document !== "undefined" &&
        createPortal(
          sheet ? (
            <div className="fixed inset-0 z-[100] flex items-end bg-slate-900/40" role="presentation">
              <div data-select-sheet="" className="w-full rounded-t-2xl bg-white p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl" role="dialog" aria-modal="true" aria-label={title ?? ph}>
                <div className="mx-auto mb-1 mt-1 h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" />
                <p className="px-3 pb-1 pt-1 text-sm font-semibold">{title ?? ph}</p>
                {body}
              </div>
            </div>
          ) : (
            pos && (
              <div
                data-select-pop=""
                className="fixed z-[100] rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
                style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
              >
                {body}
              </div>
            )
          ),
          document.body,
        )}
    </>
  );
}
