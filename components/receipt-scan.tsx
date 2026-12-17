"use client";

import { useRef, useState } from "react";
import type { ReceiptResult } from "@/lib/receipt";
import type { TxnType } from "@/lib/types";
import { Icon } from "./icons";
import { useT } from "./lang-provider";

const MAX_SIDE = 1600;

/** Mengecilkan foto di perangkat (hemat kuota dan di bawah batas ukuran unggahan server). */
async function downscale(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.82),
  );
}

export function ReceiptScan({
  categories,
  onResult,
}: {
  categories: { name: string; type: TxnType }[];
  onResult: (r: ReceiptResult) => void;
}) {
  const t = useT();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handle(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const blob = await downscale(file);
      const body = new FormData();
      body.set("image", blob, "struk.jpg");
      body.set("categories", JSON.stringify(categories));
      const res = await fetch("/api/scan-struk", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as { result?: ReceiptResult; error?: string } | null;
      if (!res.ok || !json?.result) {
        setError(json?.error ? t(json.error) : res.redirected ? t("Sesi berakhir. Muat ulang halaman lalu masuk lagi.") : t("Gagal membaca struk. Coba lagi."));
        return;
      }
      onResult(json.result);
    } catch {
      setError(t("Foto tidak bisa diproses. Coba foto ulang atau pilih foto lain."));
    } finally {
      setBusy(false);
      if (camera.current) camera.current.value = "";
      if (gallery.current) gallery.current.value = "";
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => camera.current?.click()} className="btn-primary btn-sm">
          <Icon name="camera" className="size-4" /> {busy ? t("Membaca struk…") : t("Pindai struk")}
        </button>
        <button type="button" disabled={busy} onClick={() => gallery.current?.click()} className="btn-ghost btn-sm">
          {t("Pilih dari galeri")}
        </button>
        <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => handle(e.target.files?.[0])} />
        <input ref={gallery} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => handle(e.target.files?.[0])} />
      </div>
      <p className="mt-2 text-xs text-slate-600" aria-live="polite">
        {t("Foto struk dibaca AI lalu mengisi form otomatis. Foto tidak disimpan. Periksa hasilnya sebelum menyimpan.")}
      </p>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
