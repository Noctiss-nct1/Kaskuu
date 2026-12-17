"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon, type IconName } from "./icons";

type Theme = "terang" | "gelap" | "sistem";
const KEY = "kaskuu-tampilan";
const EVENT = "kaskuu-tampilan-berubah";

const THEMES: { value: Theme; label: string; icon: IconName }[] = [
  { value: "terang", label: "Terang", icon: "sun" },
  { value: "gelap", label: "Gelap", icon: "moon" },
  { value: "sistem", label: "Ikut HP", icon: "monitor" },
];

function read(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    return v === "terang" || v === "gelap" ? v : "sistem";
  } catch {
    return "sistem";
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Terapkan pilihan ke <html>. "Ikut HP" mengikuti pengaturan gelap/terang perangkat, termasuk saat berubah. */
function apply(t: Theme) {
  const dark = t === "gelap" || (t === "sistem" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

const optionClass = (on: boolean, off = false) =>
  `relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
    off
      ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500"
      : on
        ? "border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-600/30"
        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
  }`;

/** Kartu Preferensi di Pengaturan: tampilan (terang/gelap) dan bahasa. */
export function Preferences() {
  const theme = useSyncExternalStore<Theme | "ssr">(subscribe, read, () => "ssr");

  // Saat memilih "Ikut HP", tema harus ikut berubah bila pengaturan gelap/terang HP diganti.
  useEffect(() => {
    if (theme !== "sistem") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("sistem");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);

  function choose(t: Theme) {
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* penyimpanan dinonaktifkan: pilihan tetap berlaku sampai halaman ditutup */
    }
    apply(t);
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-medium text-slate-600" id="pref-tampilan">Tampilan</p>
        <div role="radiogroup" aria-labelledby="pref-tampilan" className="grid grid-cols-3 gap-2">
          {THEMES.map((t) => (
            <button
              key={t.value} type="button" role="radio" aria-checked={theme === t.value}
              onClick={() => choose(t.value)} className={optionClass(theme === t.value)}
            >
              <Icon name={t.icon} className="size-5" />
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-600">Pilihan ini berlaku di perangkat yang sedang kamu pakai.</p>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-slate-600" id="pref-bahasa">Bahasa</p>
        <div role="radiogroup" aria-labelledby="pref-bahasa" className="grid grid-cols-2 gap-2">
          <button type="button" role="radio" aria-checked="true" className={optionClass(true)}>
            <Icon name="globe" className="size-5" />
            Bahasa Indonesia
          </button>
          <button type="button" role="radio" aria-checked="false" aria-disabled="true" disabled className={optionClass(false, true)}>
            <Icon name="globe" className="size-5" />
            English
            <span className="absolute right-2 top-2 rounded-full bg-slate-200 px-1.5 text-[10px] font-bold leading-4 text-slate-600">Segera</span>
          </button>
        </div>
      </div>
    </div>
  );
}
