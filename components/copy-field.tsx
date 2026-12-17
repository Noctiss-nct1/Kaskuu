"use client";

import { useState } from "react";
import { useT } from "@/components/lang-provider";

/** Kolom baca-saja dengan tombol Salin (untuk alamat endpoint rahasia). */
export function CopyField({ value, label }: { value: string; label: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={`cf-${label}`}>{label}</label>
      <div className="flex gap-2">
        <input id={`cf-${label}`} readOnly value={value} onFocus={(e) => e.currentTarget.select()} className="input font-mono text-xs" />
        <button
          type="button"
          className="btn-soft shrink-0"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* browser menolak: pengguna bisa menyalin manual dari kolom */
            }
          }}
        >
          {copied ? t("Tersalin ✓") : t("Salin")}
        </button>
      </div>
    </div>
  );
}
