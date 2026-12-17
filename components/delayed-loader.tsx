"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/components/lang-provider";

// Aturan pemuatan:
//   Menu yang BELUM pernah dibuka → kerangka (skeleton) langsung tampil
//   Menu yang SUDAH pernah dibuka → tanpa skeleton (biasanya langsung muncul dari cache browser)
//   ≥ 3 detik masih memuat        → spinner berputar
export const SPINNER_AFTER_MS = 3000;

// Daftar halaman yang sudah pernah tampil penuh di tab ini (hilang saat halaman dimuat ulang penuh).
const visited = new Set<string>();

/** Dipasang di template.tsx: menandai halaman saat ini sudah pernah dibuka. */
export function MarkVisited() {
  const path = usePathname();
  useEffect(() => {
    visited.add(path);
  }, [path]);
  return null;
}

type Variant = "home" | "list" | "report" | "form";

function variantFor(path: string): Variant {
  if (path === "/") return "home";
  if (path.startsWith("/laporan")) return "report";
  if (/^\/transaksi\/.+/.test(path) || path.startsWith("/pengaturan") || path.startsWith("/sumber") || path.startsWith("/dompet") || path.startsWith("/anggaran") || path.startsWith("/lainnya") || path.startsWith("/share")) return "form";
  return "list";
}

const Sk = ({ className = "" }: { className?: string }) => <div className={`skeleton ${className}`} />;

function Row() {
  return (
    <div className="flex items-center gap-3 px-2 py-3">
      <Sk className="size-10 !rounded-full" />
      <div className="flex-1 space-y-2">
        <Sk className="h-3.5 w-2/3" />
        <Sk className="h-3 w-1/3" />
      </div>
      <Sk className="h-4 w-20" />
    </div>
  );
}

function Skeleton({ variant }: { variant: Variant }) {
  const t = useT();
  return (
    <div role="status" aria-busy="true" aria-label={t("Memuat halaman")} className="anim-fade space-y-4">
      <span className="sr-only">{t("Memuat…")}</span>
      <div className="space-y-2">
        <Sk className="h-3 w-24" />
        <Sk className="h-6 w-40" />
      </div>

      {variant === "home" && (
        <>
          <Sk className="h-32 !rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Sk className="h-20 !rounded-xl" />
            <Sk className="h-20 !rounded-xl" />
          </div>
          <Sk className="h-44 !rounded-xl" />
          <div className="card !p-1">{[0, 1, 2].map((i) => <Row key={i} />)}</div>
        </>
      )}

      {variant === "list" && (
        <>
          <Sk className="h-11 !rounded-xl" />
          <div className="flex gap-2">
            <Sk className="h-9 w-16 !rounded-full" />
            <Sk className="h-9 w-24 !rounded-full" />
            <Sk className="h-9 w-24 !rounded-full" />
          </div>
          <div className="card !p-1">{[0, 1, 2, 3, 4, 5].map((i) => <Row key={i} />)}</div>
        </>
      )}

      {variant === "report" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Sk className="h-16 !rounded-xl" />
            <Sk className="h-16 !rounded-xl" />
          </div>
          <div className="card flex items-center gap-4">
            <Sk className="size-36 !rounded-full" />
            <div className="flex-1 space-y-3">
              {[0, 1, 2, 3].map((i) => <Sk key={i} className="h-4" />)}
            </div>
          </div>
          <Sk className="h-44 !rounded-xl" />
        </>
      )}

      {variant === "form" && (
        <>
          <div className="card space-y-4">
            <Sk className="h-11 !rounded-xl" />
            <Sk className="h-11 !rounded-xl" />
            <Sk className="h-11 !rounded-xl" />
            <Sk className="h-11 w-1/3 !rounded-xl" />
          </div>
          <div className="card space-y-3">
            <Sk className="h-4 w-1/3" />
            <Sk className="h-4" />
            <Sk className="h-4 w-4/5" />
          </div>
        </>
      )}
    </div>
  );
}

function Spinner() {
  const t = useT();
  return (
    <div role="status" aria-live="polite" className="anim-fade grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3">
        <span className="size-11 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600">{t("Memuat… hampir selesai")}</p>
      </div>
    </div>
  );
}

/** Dipasang di loading.tsx. Skeleton hanya untuk menu yang belum pernah dibuka; spinner bila terlalu lama. */
export function DelayedLoader() {
  const path = usePathname();
  const [phase, setPhase] = useState<"skeleton" | "quiet" | "spinner">(() => (visited.has(path) ? "quiet" : "skeleton"));

  useEffect(() => {
    const t = setTimeout(() => setPhase("spinner"), SPINNER_AFTER_MS);
    return () => clearTimeout(t);
  }, []);

  if (phase === "spinner") return <Spinner />;
  if (phase === "skeleton") return <Skeleton variant={variantFor(path)} />;
  return <div className="min-h-[60vh]" aria-busy="true" />;
}
