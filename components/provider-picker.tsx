"use client";

import { useMemo, useRef, useState } from "react";
import { filterProviders, PROVIDERS, sortByRecent } from "@/lib/providers";
import type { CustomProvider } from "@/lib/types";
import { Icon } from "./icons";
import { useT } from "./lang-provider";
import { ProviderBadge } from "./provider-badge";

/** Kecilkan gambar logo ke maksimal 128 px lalu ubah jadi data URL kecil. */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 128 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

/**
 * Pilih penyedia cicilan: kolom cari + daftar berlogo (yang terakhir dipakai di atas), atau buat sendiri ("Lainnya").
 * Mengirim isian tersembunyi: provider ("b:kunci" | "c:id" | "new"), new_name, new_color, new_logo.
 */
export function ProviderPicker({
  custom, recentKeys, initial, onPick,
}: {
  custom: CustomProvider[];
  /** Kunci penyedia yang terakhir dipakai, paling baru lebih dulu ("b:kunci" atau "c:id"). */
  recentKeys: string[];
  initial: string;
  /** Dipanggil saat penyedia dipilih, supaya nama cicilan bisa terisi otomatis. */
  onPick: (defaultName: string) => void;
}) {
  const t = useT();
  const [value, setValue] = useState(initial);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#193877");
  const [newLogo, setNewLogo] = useState("");
  const [logoError, setLogoError] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const options = useMemo(() => {
    const all = [
      ...PROVIDERS.map((p) => ({ key: `b:${p.key}`, label: p.label, defaultName: p.defaultName, providerKey: p.key as string | null, custom: null as CustomProvider | null })),
      ...custom.map((c) => ({ key: `c:${c.id}`, label: c.name, defaultName: c.name, providerKey: null, custom: c })),
    ];
    return filterProviders(sortByRecent(all, recentKeys), q);
  }, [custom, recentKeys, q]);

  const chosen = useMemo(() => {
    if (value === "new") return null;
    return [
      ...PROVIDERS.map((p) => ({ key: `b:${p.key}`, label: p.label, providerKey: p.key as string | null, custom: null as CustomProvider | null })),
      ...custom.map((c) => ({ key: `c:${c.id}`, label: c.name, providerKey: null, custom: c })),
    ].find((o) => o.key === value) ?? null;
  }, [value, custom]);

  const pick = (key: string, label: string, defaultName: string) => {
    setValue(key);
    setOpen(false);
    setQ("");
    onPick(defaultName || label);
  };

  return (
    <div className="relative">
      <input type="hidden" name="provider" value={value} />
      {value === "new" && (
        <>
          <input type="hidden" name="new_name" value={newName} />
          <input type="hidden" name="new_color" value={newColor} />
          <input type="hidden" name="new_logo" value={newLogo} />
        </>
      )}

      <button
        type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox"
        className="input flex min-h-12 items-center gap-3 text-left"
      >
        {value === "new" ? (
          <>
            <ProviderBadge size={32} src={{ providerKey: null, custom: { id: "", name: newName, color: newColor, logo_data: newLogo || null }, fallbackName: newName || "?" }} />
            <span className="flex-1 truncate">{newName || t("Penyedia buatan sendiri")}</span>
          </>
        ) : chosen ? (
          <>
            <ProviderBadge size={32} src={{ providerKey: chosen.providerKey, custom: chosen.custom, fallbackName: chosen.label }} />
            <span className="flex-1 truncate">{chosen.label}</span>
          </>
        ) : (
          <span className="flex-1 text-slate-500">{t("Pilih penyedia cicilan")}</span>
        )}
        <Icon name="chevron" className={`size-4 shrink-0 transition ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>

      {open && (
        <div className="absolute inset-x-0 z-20 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <div className="relative mb-2">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Cari penyedia…")}
              aria-label={t("Cari penyedia")} className="input min-h-10 pl-9"
            />
          </div>
          <ul role="listbox" aria-label={t("Penyedia cicilan")} className="max-h-64 space-y-0.5 overflow-auto">
            {options.map((o) => (
              <li key={o.key} role="option" aria-selected={value === o.key}>
                <button
                  type="button" onClick={() => pick(o.key, o.label, o.defaultName)}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-blue-50 ${value === o.key ? "bg-blue-50 font-semibold" : ""}`}
                >
                  <ProviderBadge size={32} src={{ providerKey: o.providerKey, custom: o.custom, fallbackName: o.label }} />
                  <span className="flex-1 truncate">{o.label}</span>
                </button>
              </li>
            ))}
            {options.length === 0 && <li className="px-2 py-3 text-sm text-slate-600">{t("Tidak ada yang cocok. Pakai “Lainnya” di bawah.")}</li>}
            <li role="option" aria-selected={value === "new"}>
              <button
                type="button" onClick={() => { setValue("new"); setOpen(false); setQ(""); }}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm font-medium text-blue-800 hover:bg-blue-50"
              >
                <span className="grid size-8 place-items-center rounded-xl bg-blue-50"><Icon name="plus" className="size-4" /></span>
                {t("Lainnya (buat sendiri)")}
              </button>
            </li>
          </ul>
        </div>
      )}

      {value === "new" && (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div>
            <label className="label" htmlFor="np-name">{t("Nama penyedia")}</label>
            <input
              id="np-name" value={newName} maxLength={40} className="input" placeholder={t("mis. Koperasi Karyawan")}
              onChange={(e) => { setNewName(e.target.value); onPick(e.target.value); }}
            />
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="label" htmlFor="np-color">{t("Warna")}</label>
              <input id="np-color" type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="label">{t("Logo (opsional)")}</span>
              <input
                ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="np-logo"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const data = await shrink(f);
                    if (data.length > 60_000) setLogoError(t("Gambar terlalu rumit. Pakai gambar yang lebih sederhana."));
                    else { setNewLogo(data); setLogoError(""); }
                  } catch {
                    setLogoError(t("Gambar tidak bisa dibaca."));
                  }
                }}
              />
              <div className="flex items-center gap-2">
                <label htmlFor="np-logo" className="btn-ghost btn-sm cursor-pointer">{newLogo ? t("Ganti logo") : t("Unggah logo")}</label>
                {newLogo && <button type="button" onClick={() => { setNewLogo(""); if (file.current) file.current.value = ""; }} className="btn-ghost btn-sm">{t("Hapus")}</button>}
              </div>
              {logoError && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{logoError}</p>}
            </div>
          </div>
          <p className="text-xs text-slate-600">{t("Tanpa logo, penyedia tampil sebagai avatar huruf berwarna. Logo dikecilkan otomatis.")}</p>
        </div>
      )}
    </div>
  );
}
