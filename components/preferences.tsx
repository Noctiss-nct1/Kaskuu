"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";
import { Icon, type IconName } from "./icons";
import { useLang, useT } from "./lang-provider";

type Theme = "terang" | "gelap" | "sistem";
const KEY = "kaskuu-tampilan";
const EVENT = "kaskuu-tampilan-berubah";

const THEMES: { value: Theme; icon: IconName }[] = [
  { value: "terang", icon: "sun" },
  { value: "gelap", icon: "moon" },
  { value: "sistem", icon: "monitor" },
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

const optionClass = (on: boolean) =>
  `relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
    on
      ? "border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-600/30"
      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
  }`;

/** Kartu Preferensi di Pengaturan: tampilan (terang/gelap) dan bahasa. */
export function Preferences() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const themeLabel: Record<Theme, string> = { terang: t("Terang"), gelap: t("Gelap"), sistem: t("Ikut HP") };
  const theme = useSyncExternalStore<Theme | "ssr">(subscribe, read, () => "ssr");

  // Saat memilih "Ikut HP", tema harus ikut berubah bila pengaturan gelap/terang HP diganti.
  useEffect(() => {
    if (theme !== "sistem") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("sistem");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);

  function choose(next: Theme) {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* penyimpanan dinonaktifkan: pilihan tetap berlaku sampai halaman ditutup */
    }
    apply(next);
    window.dispatchEvent(new Event(EVENT));
  }

  /** Simpan bahasa di cookie (dibaca server) lalu muat ulang halaman agar semua teks berganti. */
  function chooseLang(next: Lang) {
    if (next === lang) return;
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-medium text-slate-600" id="pref-tampilan">{t("Tampilan")}</p>
        <div role="radiogroup" aria-labelledby="pref-tampilan" className="grid grid-cols-3 gap-2">
          {THEMES.map((o) => (
            <button
              key={o.value} type="button" role="radio" aria-checked={theme === o.value}
              onClick={() => choose(o.value)} className={optionClass(theme === o.value)}
            >
              <Icon name={o.icon} className="size-5" />
              {themeLabel[o.value]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-600">{t("Pilihan ini berlaku di perangkat yang sedang kamu pakai.")}</p>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-slate-600" id="pref-bahasa">{t("Bahasa")}</p>
        <div role="radiogroup" aria-labelledby="pref-bahasa" className="grid grid-cols-2 gap-2">
          <button type="button" role="radio" aria-checked={lang === "id"} onClick={() => chooseLang("id")} className={optionClass(lang === "id")}>
            <Icon name="globe" className="size-5" />
            Bahasa Indonesia
          </button>
          <button type="button" role="radio" aria-checked={lang === "en"} onClick={() => chooseLang("en")} className={optionClass(lang === "en")}>
            <Icon name="globe" className="size-5" />
            English
          </button>
        </div>
      </div>
    </div>
  );
}
